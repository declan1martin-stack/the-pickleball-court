/**
 * Positive + negative unit tests for CI invariants (no network, no dist required).
 * Run: node scripts/test-ci-invariants.mjs
 */
import {
	ASSOC_SENTENCE,
	GA4_ID,
	US_AFFILIATE_TAG,
	US_ORIGIN,
	checkAmazonUsAffiliateTags,
	checkAssociatesDisclosure,
	checkCatalogProductRefs,
	checkJsonLdBlocks,
	checkPlaceholderTokens,
	checkSitemapAndRoutesUsOnly,
	checkTitleAndMeta,
	checkUsOnlyLeakage,
	extractProductIdRefs,
} from './lib/ci-invariants.mjs';

let passed = 0;
let failed = 0;

function assert(name, condition, detail = '') {
	if (condition) {
		passed += 1;
		console.log(`  ok  ${name}`);
	} else {
		failed += 1;
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
	}
}

function assertHas(name, failures, needle) {
	const hit = failures.some((f) => String(f).includes(needle));
	assert(name, hit, hit ? '' : `expected failure containing "${needle}", got: ${JSON.stringify(failures)}`);
}

function assertEmpty(name, failures) {
	assert(name, failures.length === 0, failures.join(' | '));
}

console.log('CI invariant unit tests\n');

// --- a) US-only leakage ---
{
	console.log('a) US-only / Canada leakage');
	const good = `<html><head><link rel="canonical" href="${US_ORIGIN}/gear"><script>gtag('config','${GA4_ID}');</script></head><body>ok</body></html>`;
	assertEmpty('clean US page', checkUsOnlyLeakage(good, 'good.html'));

	assertHas(
		'catches CA host',
		checkUsOnlyLeakage(good.replace(US_ORIGIN, 'https://thepickleballcourt.ca'), 'x.html'),
		'thepickleballcourt.ca',
	);
	assertHas(
		'catches amazon.ca href',
		checkUsOnlyLeakage(`${good}<a href="https://www.amazon.ca/dp/X?tag=thepickleb050-20">`, 'x.html'),
		'amazon.ca',
	);
	assertEmpty(
		'allows Amazon.ca prose without href',
		checkUsOnlyLeakage(`${good}<p>Amazon.ca’s catalog is thinner.</p>`, 'prose.html'),
	);
	assertHas(
		'catches CA tag',
		checkUsOnlyLeakage(`${good} tag=thepickleb050-20 `, 'x.html'),
		'CA affiliate tag',
	);
	assertHas(
		'catches wrong GA4',
		checkUsOnlyLeakage(good.replace(GA4_ID, 'G-WRONGID0000') + ` ${GA4_ID}`, 'x.html'),
		'unexpected GA4',
	);

	const sitemapFail = checkSitemapAndRoutesUsOnly({
		sitemapXml: `<?xml version="1.0"?><urlset><url><loc>https://thepickleballcourt.ca/news/ca-foo</loc></url></urlset>`,
		htmlRelPaths: ['guides/ca-secret.html'],
	});
	assertHas('sitemap CA host', sitemapFail, 'thepickleballcourt.ca');
	assertHas('sitemap /ca- loc', sitemapFail, '/ca-');
	assertHas('non-news /ca- route', sitemapFail, 'unexpected /ca- route');

	assertEmpty(
		'legacy news/ca- html path allowed',
		checkSitemapAndRoutesUsOnly({
			sitemapXml: `<?xml version="1.0"?><urlset><url><loc>${US_ORIGIN}/gear</loc></url></urlset>`,
			htmlRelPaths: ['news/ca-roundup.html', 'gear/shoes.html'],
		}),
	);
}

// --- b) Amazon affiliate tags ---
{
	console.log('b) Amazon US affiliate tags');
	const good = `<a href="https://www.amazon.com/dp/B00?tag=${US_AFFILIATE_TAG}">Buy</a>`;
	assertEmpty('tagged amazon.com', checkAmazonUsAffiliateTags(good, 'p.html'));

	const encoded = `<a href="https://www.amazon.com/s?k=paddle&amp;tag=${US_AFFILIATE_TAG}">Buy</a>`;
	assertEmpty('tagged amazon.com with &amp;', checkAmazonUsAffiliateTags(encoded, 'p.html'));

	assertHas(
		'untagged amazon.com',
		checkAmazonUsAffiliateTags('<a href="https://www.amazon.com/dp/B00">x</a>', 'p.html'),
		'missing tag',
	);
	assertHas(
		'wrong tag',
		checkAmazonUsAffiliateTags('<a href="https://www.amazon.com/dp/B00?tag=thepickleb050-20">x</a>', 'p.html'),
		'missing tag',
	);
}

// --- c) Associates disclosure ---
{
	console.log('c) Associates disclosure hygiene');
	const good = `<main>Guide body</main><footer><p>${ASSOC_SENTENCE}</p></footer>`;
	assertEmpty('footer-only disclosure', checkAssociatesDisclosure(good, 'guide.html'));

	assertHas(
		'missing footer disclosure',
		checkAssociatesDisclosure('<main>x</main><footer>nope</footer>', 'guide.html'),
		'missing from footer',
	);
	assertHas(
		'duplicated in body',
		checkAssociatesDisclosure(
			`<main><p>${ASSOC_SENTENCE}</p></main><footer><p>${ASSOC_SENTENCE}</p></footer>`,
			'guide.html',
		),
		'outside footer',
	);
}

// --- d) JSON-LD ---
{
	console.log('d) JSON-LD / schema');
	const goodLd = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'ItemList',
				numberOfItems: 2,
				itemListElement: [
					{ '@type': 'ListItem', position: 1, name: 'A', url: `${US_ORIGIN}/gear/paddles` },
					{ '@type': 'ListItem', position: 2, name: 'B', url: `${US_ORIGIN}/gear/shoes` },
				],
			},
			{
				'@type': 'BreadcrumbList',
				itemListElement: [
					{ '@type': 'ListItem', position: 1, name: 'Home', item: US_ORIGIN },
					{ '@type': 'ListItem', position: 2, name: 'Gear', item: `${US_ORIGIN}/gear` },
				],
			},
			{
				'@type': 'FAQPage',
				mainEntity: [
					{
						'@type': 'Question',
						name: 'What shoes?',
						acceptedAnswer: { '@type': 'Answer', text: 'Court shoes.' },
					},
				],
			},
		],
	};
	const goodHtml = `<script type="application/ld+json">${JSON.stringify(goodLd)}</script>`;
	assertEmpty('valid graph', checkJsonLdBlocks(goodHtml, 'ok.html'));

	assertHas(
		'parse error',
		checkJsonLdBlocks('<script type="application/ld+json">{bad</script>', 'bad.html'),
		'parse error',
	);
	assertHas(
		'missing @context',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify({ '@type': 'WebPage', url: `${US_ORIGIN}/` })}</script>`,
			'ctx.html',
		),
		'@context',
	);
	assertHas(
		'bad position',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify({
				'@context': 'https://schema.org',
				'@type': 'ItemList',
				numberOfItems: 1,
				itemListElement: [{ '@type': 'ListItem', position: 2, url: `${US_ORIGIN}/x` }],
			})}</script>`,
			'pos.html',
		),
		'position',
	);
	assertHas(
		'numberOfItems mismatch',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify({
				'@context': 'https://schema.org',
				'@type': 'ItemList',
				numberOfItems: 9,
				itemListElement: [{ '@type': 'ListItem', position: 1, url: `${US_ORIGIN}/x` }],
			})}</script>`,
			'n.html',
		),
		'numberOfItems',
	);
	assertHas(
		'CA URL in JSON-LD',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify({
				'@context': 'https://schema.org',
				'@type': 'WebPage',
				url: 'https://thepickleballcourt.ca/',
			})}</script>`,
			'ca.html',
		),
		'CA URL',
	);
	assertHas(
		'empty FAQ',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify({
				'@context': 'https://schema.org',
				'@type': 'FAQPage',
				mainEntity: [],
			})}</script>`,
			'faq.html',
		),
		'mainEntity is empty',
	);
	assertHas(
		'FAQ missing answer text',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify({
				'@context': 'https://schema.org',
				'@type': 'FAQPage',
				mainEntity: [{ '@type': 'Question', name: 'Q?', acceptedAnswer: { '@type': 'Answer', text: '' } }],
			})}</script>`,
			'faq2.html',
		),
		'answer[0] missing text',
	);

	const productList = (itemUrl) => ({
		'@context': 'https://schema.org',
		'@type': 'ItemList',
		numberOfItems: 1,
		itemListElement: [
			{
				'@type': 'ListItem',
				position: 1,
				item: {
					'@type': 'Product',
					name: 'Paddle',
					url: itemUrl,
					brand: { '@type': 'Brand', name: 'Selkirk' },
				},
			},
		],
	});
	assertEmpty(
		'ItemList product object with US url',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify(productList(`${US_ORIGIN}/gear/paddles`))}</script>`,
			'product-us.html',
		),
	);
	assertHas(
		'ItemList product object with .ca url',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify(productList('https://thepickleballcourt.ca/gear/paddles'))}</script>`,
			'product-ca.html',
		),
		'ItemList URL is not US → https://thepickleballcourt.ca/gear/paddles',
	);
	assertHas(
		'ItemList product object with wrong domain',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify(productList('https://example.com/gear/paddles'))}</script>`,
			'product-other.html',
		),
		'ItemList URL is not US → https://example.com/gear/paddles',
	);
	assertEmpty(
		'ItemList notes without urls',
		checkJsonLdBlocks(
			`<script type="application/ld+json">${JSON.stringify({
				'@context': 'https://schema.org',
				'@type': 'ItemList',
				itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Stable sweet spot' }],
			})}</script>`,
			'notes.html',
		),
	);
}

// --- e) Catalog + meta + placeholders ---
{
	console.log('e) Catalog & content integrity');
	assertEmpty(
		'title+description present',
		checkTitleAndMeta('<title>Hello</title><meta name="description" content="A useful page about shoes.">', 't.html'),
	);
	assertHas('missing title', checkTitleAndMeta('<meta name="description" content="x">', 't.html'), 'title');
	assertHas('missing description', checkTitleAndMeta('<title>Hello</title>', 't.html'), 'meta description');

	assertEmpty('allows {{ TODO: confirm }}', checkPlaceholderTokens('Spec {{ TODO: confirm }} noted.', 'p.html'));
	assertEmpty('allows [TODO: confirm]', checkPlaceholderTokens('Spec [TODO: confirm] noted.', 'p.html'));
	assertHas('FIXME', checkPlaceholderTokens('FIXME remove this', 'p.html'), 'FIXME');
	assertHas('lorem ipsum', checkPlaceholderTokens('lorem ipsum dolor', 'p.html'), 'lorem ipsum');
	assertHas('bare TODO', checkPlaceholderTokens('TODO finish later', 'p.html'), 'TODO placeholder');

	const ids = extractProductIdRefs(`
relatedProducts:
  - paddle-real
  - shoe-real
<ProductSpotlight productId="paddle-real" />
<ComparisonTable productIds={["paddle-real","net-missing"]} />
`);
	assert(
		'extracts product refs',
		ids.includes('paddle-real') && ids.includes('shoe-real') && ids.includes('net-missing'),
		JSON.stringify(ids),
	);

	assertHas(
		'unknown catalog id',
		checkCatalogProductRefs({
			gearIds: ['paddle-real', 'shoe-real'],
			sources: [{ path: 'src/content/articles/x.mdx', text: '<ProductSpotlight productId="ghost-paddle" />' }],
		}),
		'unknown product id "ghost-paddle"',
	);
	assertEmpty(
		'known catalog id',
		checkCatalogProductRefs({
			gearIds: ['paddle-real'],
			sources: [{ path: 'src/content/articles/x.mdx', text: '<ProductSpotlight productId="paddle-real" />' }],
		}),
	);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('test-ci-invariants: ok');
