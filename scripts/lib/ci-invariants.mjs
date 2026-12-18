/**
 * Pure, deterministic US-site CI invariants (no network).
 * Consumed by verify-dist-seo.mjs and test-ci-invariants.mjs.
 */
export const ASSOC_SENTENCE = 'As an Amazon Associate I earn from qualifying purchases.';
export const US_ORIGIN = 'https://uspickleballcourt.com';
export const GA4_ID = 'G-WE9TTJLH00';
export const US_AFFILIATE_TAG = 'uspickleball-20';
export const CA_AFFILIATE_TAG = 'thepickleb050-20';

/** Stub / verification pages that are not full Layout pages. */
export function isStubPage(filePath) {
	const base = String(filePath).split(/[/\\]/).pop() ?? '';
	return /^google[a-z0-9]+\.html$/i.test(base) || base === 'avantlink-verify.html';
}

export function decodeHtmlAttr(value) {
	return String(value)
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>');
}

export function extractHrefAttrs(html) {
	return [...String(html).matchAll(/\bhref\s*=\s*"([^"]*)"/gi)].map((m) => decodeHtmlAttr(m[1]));
}

/**
 * a) US-only / zero Canada leakage (HTML string checks).
 * amazon.ca is inspected on href/URL strings only (never fetched).
 */
export function checkUsOnlyLeakage(html, rel = 'page') {
	const failures = [];
	const text = String(html);

	if (/thepickleballcourt\.ca/i.test(text)) {
		failures.push(`${rel}: contains thepickleballcourt.ca`);
	}
	// Catch CA marketplace URLs in hrefs / JSON-LD / meta — not prose like "Amazon.ca's catalog".
	for (const match of text.matchAll(/https?:\/\/[^"'<\s]*amazon\.ca[^"'<\s]*/gi)) {
		failures.push(`${rel}: amazon.ca URL leak → ${match[0]}`);
	}
	if (text.includes(CA_AFFILIATE_TAG) || text.includes(`tag=${CA_AFFILIATE_TAG}`)) {
		failures.push(`${rel}: contains CA affiliate tag ${CA_AFFILIATE_TAG}`);
	}
	if (/hreflang\s*=\s*["']en-CA["']/i.test(text)) {
		failures.push(`${rel}: contains hreflang en-CA`);
	}

	const gaIds = [...text.matchAll(/\bG-[A-Z0-9]{6,}\b/g)].map((m) => m[0]);
	const uniqueGa = [...new Set(gaIds)];
	if (!uniqueGa.includes(GA4_ID)) {
		failures.push(`${rel}: missing GA4 ID ${GA4_ID}`);
	}
	for (const id of uniqueGa) {
		if (id !== GA4_ID) failures.push(`${rel}: unexpected GA4 ID ${id}`);
	}

	const canonical = text.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
	if (canonical && !canonical.startsWith(US_ORIGIN)) {
		failures.push(`${rel}: canonical is not the US host → ${canonical}`);
	}

	return failures;
}

/**
 * Sitemap / route path Canada leakage.
 * Legacy noindexed news/ca-* HTML may exist; sitemap must never list them,
 * and non-news indexable paths must not be /ca-*.
 */
export function checkSitemapAndRoutesUsOnly({ sitemapXml = '', htmlRelPaths = [] } = {}) {
	const failures = [];
	const sitemap = String(sitemapXml);

	if (sitemap) {
		if (/thepickleballcourt\.ca/i.test(sitemap)) {
			failures.push('sitemap: contains thepickleballcourt.ca');
		}
		if (/amazon\.ca/i.test(sitemap)) {
			failures.push('sitemap: contains amazon.ca');
		}
		const caLocs = [...sitemap.matchAll(/<loc>([^<]*\/(?:news\/)?ca-[^<]*)<\/loc>/gi)].map((m) => m[1]);
		if (caLocs.length) {
			failures.push(`sitemap: contains ${caLocs.length} /ca- URL(s): ${caLocs.slice(0, 3).join(', ')}`);
		}
		for (const loc of [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])) {
			if (!loc.startsWith(US_ORIGIN)) {
				failures.push(`sitemap: non-US loc → ${loc}`);
			}
		}
	}

	for (const rel of htmlRelPaths) {
		const normalized = String(rel).split(/[/\\]/).join('/');
		// Allow legacy noindexed news/ca-* archives only.
		if (/^ca-/.test(normalized) || /(?:^|\/)ca-[^/]+\.html$/i.test(normalized)) {
			if (!normalized.startsWith('news/ca-')) {
				failures.push(`${normalized}: unexpected /ca- route outside news/`);
			}
		}
	}

	return failures;
}

/**
 * b) Every amazon.com href carries tag=uspickleball-20 (string check only).
 */
export function checkAmazonUsAffiliateTags(html, rel = 'page') {
	const failures = [];
	for (const href of extractHrefAttrs(html)) {
		if (!/amazon\.com/i.test(href)) continue;
		if (!href.includes(`tag=${US_AFFILIATE_TAG}`)) {
			failures.push(`${rel}: amazon.com href missing tag=${US_AFFILIATE_TAG} → ${href}`);
		}
		if (href.includes(`tag=${CA_AFFILIATE_TAG}`)) {
			failures.push(`${rel}: amazon.com href has CA tag → ${href}`);
		}
	}
	return failures;
}

/**
 * c) Associates disclosure in footer only (not article body).
 */
export function checkAssociatesDisclosure(html, rel = 'page', { requireFooter = true } = {}) {
	const failures = [];
	const text = String(html);
	const footer = text.match(/<footer\b[\s\S]*?<\/footer>/i)?.[0] ?? '';
	const withoutFooter = text.replace(/<footer\b[\s\S]*?<\/footer>/i, '');

	if (requireFooter && !footer.includes(ASSOC_SENTENCE)) {
		failures.push(`${rel}: Associates sentence missing from footer`);
	}
	if (withoutFooter.includes(ASSOC_SENTENCE)) {
		failures.push(`${rel}: Associates sentence appears outside footer`);
	}
	return failures;
}

function collectTypedNodes(node, typeName, found = []) {
	if (!node || typeof node !== 'object') return found;
	if (Array.isArray(node)) {
		for (const item of node) collectTypedNodes(item, typeName, found);
		return found;
	}
	if (node['@graph']) collectTypedNodes(node['@graph'], typeName, found);
	const type = node['@type'];
	const types = Array.isArray(type) ? type : type ? [type] : [];
	if (types.includes(typeName)) found.push(node);
	return found;
}

function hasTypeOrGraph(node) {
	if (!node || typeof node !== 'object' || Array.isArray(node)) return false;
	if (node['@graph'] && Array.isArray(node['@graph']) && node['@graph'].length) return true;
	const type = node['@type'];
	if (typeof type === 'string' && type.trim()) return true;
	if (Array.isArray(type) && type.some((t) => typeof t === 'string' && t.trim())) return true;
	return false;
}

function isUsUrl(value) {
	if (typeof value !== 'string' || !value.trim()) return false;
	try {
		const url = new URL(value);
		return url.origin === US_ORIGIN || value.startsWith(US_ORIGIN);
	} catch {
		return false;
	}
}

/**
 * URL on a schema.org ListItem. Hubs emit a string `url`. Product catalogs
 * nest a Thing on `item` (`item.url`). Review-note lists have neither.
 * Returns null when the entry has no URL string to check.
 */
function listItemUrl(entry) {
	if (!entry || typeof entry !== 'object') return null;
	if (typeof entry.url === 'string') return entry.url;
	const item = entry.item;
	if (typeof item === 'string') return item;
	if (item && typeof item === 'object' && !Array.isArray(item) && typeof item.url === 'string') {
		return item.url;
	}
	return null;
}

function walkUrls(node, visit) {
	if (!node || typeof node !== 'object') return;
	if (Array.isArray(node)) {
		for (const item of node) walkUrls(item, visit);
		return;
	}
	for (const [key, value] of Object.entries(node)) {
		if (typeof value === 'string' && /^https?:\/\//i.test(value)) visit(key, value);
		else if (value && typeof value === 'object') walkUrls(value, visit);
	}
}

/**
 * d) JSON-LD validity + ItemList / BreadcrumbList / FAQPage structural checks.
 */
export function checkJsonLdBlocks(html, rel = 'page') {
	const failures = [];
	const blocks = [...String(html).matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];

	for (const [index, match] of blocks.entries()) {
		const raw = match[1];
		let data;
		try {
			data = JSON.parse(raw);
		} catch (error) {
			failures.push(`${rel}: JSON-LD[${index}] parse error → ${error.message}`);
			continue;
		}

		const roots = Array.isArray(data) ? data : [data];
		for (const [rootIndex, root] of roots.entries()) {
			if (!root || typeof root !== 'object') {
				failures.push(`${rel}: JSON-LD[${index}].${rootIndex} is not an object`);
				continue;
			}
			const ctx = root['@context'];
			const ctxOk =
				ctx === 'https://schema.org' ||
				ctx === 'http://schema.org' ||
				(typeof ctx === 'object' && ctx != null && JSON.stringify(ctx).includes('schema.org'));
			if (!ctxOk) {
				failures.push(
					`${rel}: JSON-LD[${index}] missing/invalid @context → ${ctx == null ? 'none' : JSON.stringify(ctx)}`,
				);
			}
			if (!hasTypeOrGraph(root)) {
				failures.push(`${rel}: JSON-LD[${index}] missing @type or @graph`);
			}

			walkUrls(root, (_key, value) => {
				if (/thepickleballcourt\.ca|amazon\.ca/i.test(value)) {
					failures.push(`${rel}: JSON-LD contains CA URL → ${value}`);
				}
			});

			for (const list of collectTypedNodes(root, 'ItemList')) {
				const elements = Array.isArray(list.itemListElement) ? list.itemListElement : [];
				if (typeof list.numberOfItems === 'number' && list.numberOfItems !== elements.length) {
					failures.push(
						`${rel}: ItemList numberOfItems=${list.numberOfItems} !== itemListElement.length=${elements.length}`,
					);
				}
				elements.forEach((el, i) => {
					const pos = el?.position;
					if (pos !== i + 1) {
						failures.push(`${rel}: ItemList position at index ${i} is ${pos}, expected ${i + 1}`);
					}
					const url = listItemUrl(el);
					if (url != null && !isUsUrl(url)) {
						failures.push(`${rel}: ItemList URL is not US → ${url}`);
					}
				});
			}

			for (const list of collectTypedNodes(root, 'BreadcrumbList')) {
				const elements = Array.isArray(list.itemListElement) ? list.itemListElement : [];
				if (typeof list.numberOfItems === 'number' && list.numberOfItems !== elements.length) {
					failures.push(
						`${rel}: BreadcrumbList numberOfItems=${list.numberOfItems} !== length=${elements.length}`,
					);
				}
				elements.forEach((el, i) => {
					const pos = el?.position;
					if (pos !== i + 1) {
						failures.push(`${rel}: BreadcrumbList position at index ${i} is ${pos}, expected ${i + 1}`);
					}
					const url = el?.item ?? el?.url;
					if (url != null && !isUsUrl(String(url))) {
						failures.push(`${rel}: BreadcrumbList URL is not US → ${url}`);
					}
				});
			}

			for (const faq of collectTypedNodes(root, 'FAQPage')) {
				const entities = Array.isArray(faq.mainEntity) ? faq.mainEntity : [];
				if (!entities.length) {
					failures.push(`${rel}: FAQPage mainEntity is empty`);
					continue;
				}
				entities.forEach((q, i) => {
					const name = typeof q?.name === 'string' ? q.name.trim() : '';
					const answer = q?.acceptedAnswer;
					const answerText =
						typeof answer === 'string'
							? answer.trim()
							: typeof answer?.text === 'string'
								? answer.text.trim()
								: '';
					if (!name) failures.push(`${rel}: FAQPage question[${i}] missing text`);
					if (!answerText) failures.push(`${rel}: FAQPage answer[${i}] missing text`);
				});
			}
		}
	}

	return failures;
}

/**
 * e) Title + meta description + placeholder tokens.
 * Allows documented honesty markers `{{ TODO: confirm }}` / `[TODO: confirm]`.
 */
export function checkTitleAndMeta(html, rel = 'page') {
	const failures = [];
	const text = String(html);
	const title = text.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() ?? '';
	if (!title) failures.push(`${rel}: missing or empty <title>`);

	const metas = text.match(/<meta\b[^>]*>/gi) ?? [];
	let description = '';
	for (const tag of metas) {
		if (!/\bname\s*=\s*["']description["']/i.test(tag)) continue;
		description = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1]?.trim() ?? '';
		break;
	}
	if (!description) failures.push(`${rel}: missing or empty meta description`);
	return failures;
}

export function checkPlaceholderTokens(html, rel = 'page') {
	const failures = [];
	// Strip documented confirm markers so they do not trip the generic TODO rule.
	const scrubbed = String(html)
		.replace(/\{\{\s*TODO:\s*confirm\s*\}\}/gi, '')
		.replace(/\[\s*TODO:\s*confirm\s*\]/gi, '');

	if (/lorem\s+ipsum/i.test(scrubbed)) {
		failures.push(`${rel}: contains lorem ipsum placeholder`);
	}
	if (/\bFIXME\b/.test(scrubbed)) {
		failures.push(`${rel}: contains FIXME placeholder`);
	}
	if (/\bTODO\b/.test(scrubbed)) {
		failures.push(`${rel}: contains TODO placeholder (use {{ TODO: confirm }} only when intentional)`);
	}
	return failures;
}

/**
 * Extract product ID references from MDX/Astro/source text.
 */
export function extractProductIdRefs(source) {
	const ids = new Set();
	const text = String(source);

	for (const match of text.matchAll(/\bproductId\s*=\s*["']([^"']+)["']/g)) {
		ids.add(match[1]);
	}
	for (const match of text.matchAll(/\bproductIds\s*=\s*\{\[([^\]]*)\]\}/g)) {
		for (const id of match[1].matchAll(/["']([^"']+)["']/g)) ids.add(id[1]);
	}
	for (const match of text.matchAll(/^\s*relatedProducts:\s*\r?\n((?:\s*-\s*.+\r?\n?)+)/gm)) {
		for (const id of match[1].matchAll(/^\s*-\s*["']?([^"'\s#]+)/gm)) ids.add(id[1]);
	}
	for (const match of text.matchAll(/^\s*productIds:\s*\r?\n((?:\s*-\s*.+\r?\n?)+)/gm)) {
		for (const id of match[1].matchAll(/^\s*-\s*["']?([^"'\s#]+)/gm)) ids.add(id[1]);
	}
	return [...ids];
}

export function checkCatalogProductRefs({ gearIds, sources }) {
	const failures = [];
	const known = new Set(gearIds);
	for (const { path: filePath, text } of sources) {
		for (const id of extractProductIdRefs(text)) {
			if (!known.has(id)) {
				failures.push(`${filePath}: unknown product id "${id}" (not in gear.json)`);
			}
		}
	}
	return failures;
}
