import {
	authorPath,
	DEFAULT_AUTHOR_ID,
	getAuthor,
	type Author,
} from '../data/authors';
import { SITE_EMAIL, SITE_NAME, SITE_URL, site } from './site';

export { SITE_NAME, SITE_URL };
export const DEFAULT_OG_IMAGE = '/og-default.png';

const ORG_ID = `${SITE_URL.replace(/\/$/, '')}/#organization`;
const WEBSITE_ID = `${SITE_URL.replace(/\/$/, '')}/#website`;

/** Strip trailing slashes except for the site root (`/`). Matches `trailingSlash: 'never'`. */
export function normalizePath(pathname: string): string {
	const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
	if (path === '/') return '/';
	return path.replace(/\/+$/, '') || '/';
}

export function absoluteUrl(path = '/'): string {
	const normalized = normalizePath(path);
	// Match @astrojs/sitemap + trailingSlash:'never' (root loc has no trailing slash).
	if (normalized === '/') return SITE_URL.replace(/\/$/, '');
	return new URL(normalized, SITE_URL).href;
}

/**
 * US-only alternates. x-default matches en-US because the Canada host is retired.
 */
export function hreflangAlternates(path = '/'): { hreflang: string; href: string }[] {
	const href = absoluteUrl(path);
	return [
		{ hreflang: 'en-US', href },
		{ hreflang: 'x-default', href },
	];
}

export function clampMetaDescription(description: string, max = 155): string {
	if (description.length <= max) return description;
	return `${description.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Prefer a unique title ≤60 chars; append brand only when it fits.
 * Does not mid-sentence truncate — if over max, return the title as authored
 * (search engines will clip in SERPs; authors should keep titles short).
 */
export function formatPageTitle(title: string, max = 60): string {
	const trimmed = title.trim();
	const suffix = ` | ${SITE_NAME}`;
	if (trimmed.includes(SITE_NAME)) return trimmed;
	if (trimmed.length + suffix.length <= max) return `${trimmed}${suffix}`;
	return trimmed;
}

export function organizationSchema() {
	const founder = getAuthor(DEFAULT_AUTHOR_ID);
	const founderUrl = founder ? absoluteUrl(authorPath(founder.id)) : undefined;
	return {
		'@type': 'Organization',
		'@id': ORG_ID,
		name: 'US Pickleball Court',
		alternateName: SITE_NAME,
		url: SITE_URL.replace(/\/$/, ''),
		logo: {
			'@type': 'ImageObject',
			url: absoluteUrl('/og-default.png'),
			width: 1200,
			height: 630,
		},
		description: `${site.marketLabel} pickleball gear guides covering paddles, court shoes, balls, bags, apparel, accessories, and portable nets.`,
		areaServed: site.areaServed,
		email: SITE_EMAIL,
		publishingPrinciples: absoluteUrl('/editorial-policy'),
		knowsAbout: [
			'pickleball paddles',
			'pickleball shoes',
			'pickleball nets',
			'pickleball balls',
			'pickleball gear',
		],
		founder: founder
			? {
					'@type': 'Person',
					'@id': `${founderUrl}#person`,
					name: founder.name,
					url: founderUrl,
					jobTitle: founder.role,
				}
			: undefined,
	};
}

export function websiteSchema() {
	return {
		'@type': 'WebSite',
		'@id': WEBSITE_ID,
		name: SITE_NAME,
		url: SITE_URL.replace(/\/$/, ''),
		description: `${site.marketLabel} pickleball gear guides and ${site.amazonLabel} product catalogs for paddles, shoes, nets, balls, bags, apparel, and accessories.`,
		inLanguage: site.inLanguage,
		publisher: { '@id': ORG_ID },
	};
}

export function personSchema(author: Author) {
	const url = absoluteUrl(authorPath(author.id));
	return {
		'@type': 'Person',
		'@id': `${url}#person`,
		name: author.name,
		alternateName: author.id === 'deco' ? 'Declan Martin' : undefined,
		jobTitle: author.role,
		description: author.bio,
		url,
		image: absoluteUrl(author.avatar),
		worksFor: { '@id': ORG_ID },
	};
}

function notesItemList(notes: string[]) {
	return {
		'@type': 'ItemList',
		itemListElement: notes.map((note, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: note,
		})),
	};
}

export type ProductListItemInput = {
	name: string;
	url: string;
	position: number;
	image?: string;
	brand?: string;
	description?: string;
	/** schema.org category string, e.g. "Pickleball paddles". */
	category?: string;
	/** PropertyValue rows from known gear.json fields. */
	additionalProperty?: { name: string; value: string }[];
	/** Pros/cons for Review.positiveNotes / negativeNotes — from ProsCons or features. */
	positiveNotes?: string[];
	negativeNotes?: string[];
};

/**
 * ItemList for hubs and catalogs. When brand + image are present, nest a full
 * schema.org Product (no Offer / aggregateRating / reviewRating).
 */
export function itemListSchema(input: {
	name: string;
	description: string;
	path: string;
	items: ProductListItemInput[];
}) {
	return {
		'@type': 'ItemList',
		name: input.name,
		description: input.description,
		url: absoluteUrl(input.path),
		numberOfItems: input.items.length,
		itemListElement: input.items.map((item) => {
			const isProduct = Boolean(item.brand && item.image);
			if (!isProduct) {
				return {
					'@type': 'ListItem',
					position: item.position,
					name: item.name,
					url: item.url,
				};
			}

			const image = item.image!.startsWith('http') ? item.image! : absoluteUrl(item.image!);
			const positiveNotes = item.positiveNotes?.filter(Boolean) ?? [];
			const negativeNotes = item.negativeNotes?.filter(Boolean) ?? [];
			const hasReview = positiveNotes.length > 0 || negativeNotes.length > 0;

			return {
				'@type': 'ListItem',
				position: item.position,
				item: {
					'@type': 'Product',
					name: item.name,
					url: item.url,
					image,
					brand: {
						'@type': 'Brand',
						name: item.brand,
					},
					...(item.description ? { description: item.description } : {}),
					...(item.category ? { category: item.category } : {}),
					...(item.additionalProperty?.length
						? {
								additionalProperty: item.additionalProperty.map((prop) => ({
									'@type': 'PropertyValue',
									name: prop.name,
									value: prop.value,
								})),
							}
						: {}),
					...(hasReview
						? {
								review: {
									'@type': 'Review',
									author: {
										'@type': 'Person',
										name: 'Deco',
									},
									...(positiveNotes.length > 0
										? { positiveNotes: notesItemList(positiveNotes) }
										: {}),
									...(negativeNotes.length > 0
										? { negativeNotes: notesItemList(negativeNotes) }
										: {}),
								},
							}
						: {}),
				},
			};
		}),
	};
}

export function breadcrumbSchema(items: { name: string; path?: string }[]) {
	return {
		'@type': 'BreadcrumbList',
		itemListElement: items.map((item, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: item.name,
			...(item.path ? { item: absoluteUrl(item.path) } : {}),
		})),
	};
}

export function articleSchema(input: {
	title: string;
	description: string;
	path: string;
	image: string;
	author: string;
	authorUrl?: string;
	publishDate: Date | string;
	updatedDate?: Date | string;
	/** Use NewsArticle for news posts. */
	type?: 'Article' | 'NewsArticle';
	inLanguage?: string;
	keywords?: string[];
	articleSection?: string;
}) {
	const pageUrl = absoluteUrl(input.path);
	const datePublished = new Date(input.publishDate).toISOString();
	const dateModified = input.updatedDate
		? new Date(input.updatedDate).toISOString()
		: datePublished;
	const image = input.image.startsWith('http') ? input.image : absoluteUrl(input.image);
	return {
		'@type': input.type ?? 'Article',
		'@id': `${pageUrl}#article`,
		headline: input.title,
		description: input.description,
		url: pageUrl,
		image: [image],
		inLanguage: input.inLanguage ?? site.inLanguage,
		isPartOf: { '@id': WEBSITE_ID },
		author: {
			'@type': 'Person',
			name: input.author,
			...(input.authorUrl
				? { '@id': `${input.authorUrl}#person`, url: input.authorUrl }
				: {}),
		},
		publisher: {
			'@type': 'Organization',
			'@id': ORG_ID,
			name: 'US Pickleball Court',
			logo: {
				'@type': 'ImageObject',
				url: absoluteUrl('/og-default.png'),
				width: 1200,
				height: 630,
			},
		},
		datePublished,
		dateModified,
		mainEntityOfPage: {
			'@type': 'WebPage',
			'@id': pageUrl,
		},
		...(input.articleSection ? { articleSection: input.articleSection } : {}),
		...(input.keywords?.length ? { keywords: input.keywords.join(', ') } : {}),
	};
}

export function productSchema(input: {
	name: string;
	description: string;
	image: string;
	brand: string;
	url: string;
	category?: string;
	additionalProperty?: { name: string; value: string }[];
	review?: {
		author: string;
		reviewBody?: string;
		datePublished?: Date | string;
		positiveNotes?: string[];
		negativeNotes?: string[];
		/** Never emit for affiliate catalogs — kept optional and unused by callers. */
		ratingValue?: number;
	};
}) {
	// No Offer / aggregateRating / reviewRating: affiliate catalogs must not invent live prices or ratings.
	const image = input.image.startsWith('http') ? input.image : absoluteUrl(input.image);
	const positiveNotes = input.review?.positiveNotes?.filter(Boolean) ?? [];
	const negativeNotes = input.review?.negativeNotes?.filter(Boolean) ?? [];
	const hasNotesReview = positiveNotes.length > 0 || negativeNotes.length > 0;

	return {
		'@type': 'Product',
		name: input.name,
		description: input.description,
		image,
		brand: {
			'@type': 'Brand',
			name: input.brand,
		},
		url: input.url,
		...(input.category ? { category: input.category } : {}),
		...(input.additionalProperty?.length
			? {
					additionalProperty: input.additionalProperty.map((prop) => ({
						'@type': 'PropertyValue',
						name: prop.name,
						value: prop.value,
					})),
				}
			: {}),
		...(hasNotesReview
			? {
					review: {
						'@type': 'Review',
						author: {
							'@type': 'Person',
							name: input.review?.author ?? 'Deco',
						},
						...(input.review?.reviewBody ? { reviewBody: input.review.reviewBody } : {}),
						...(input.review?.datePublished
							? { datePublished: new Date(input.review.datePublished).toISOString() }
							: {}),
						...(positiveNotes.length > 0
							? { positiveNotes: notesItemList(positiveNotes) }
							: {}),
						...(negativeNotes.length > 0
							? { negativeNotes: notesItemList(negativeNotes) }
							: {}),
					},
				}
			: input.review?.reviewBody
				? {
						review: {
							'@type': 'Review',
							author: {
								'@type': 'Person',
								name: input.review.author,
							},
							reviewBody: input.review.reviewBody,
							...(input.review.datePublished
								? { datePublished: new Date(input.review.datePublished).toISOString() }
								: {}),
						},
					}
				: {}),
	};
}

/** Build additionalProperty rows from known gear.json fields only. */
export function productAdditionalProperties(product: {
	price: string;
	features: string[];
	gender?: string;
	comfortTags?: string[];
}): { name: string; value: string }[] {
	const props: { name: string; value: string }[] = [
		{ name: 'Price tier', value: product.price.trim() },
	];
	for (const feature of product.features) {
		const value = feature.trim();
		if (value) props.push({ name: 'Feature', value });
	}
	if (product.gender && product.gender !== 'unisex') {
		props.push({ name: 'Gender', value: product.gender });
	}
	for (const tag of product.comfortTags ?? []) {
		if (tag) props.push({ name: 'Comfort', value: tag });
	}
	return props;
}

export function categoryLabelForSchema(category: string): string {
	const labels: Record<string, string> = {
		paddles: 'Pickleball paddles',
		shoes: 'Pickleball shoes',
		nets: 'Pickleball nets',
		balls: 'Pickleball balls',
		bags: 'Pickleball bags',
		apparel: 'Pickleball apparel',
		accessories: 'Pickleball accessories',
		training: 'Pickleball training gear',
	};
	return labels[category] ?? `Pickleball ${category}`;
}

export function reviewSchema(input: {
	itemName: string;
	author: string;
	reviewBody: string;
	datePublished: Date | string;
	ratingValue?: number;
}) {
	return {
		'@type': 'Review',
		itemReviewed: {
			'@type': 'Product',
			name: input.itemName,
		},
		author: {
			'@type': 'Person',
			name: input.author,
		},
		reviewBody: input.reviewBody,
		datePublished: new Date(input.datePublished).toISOString(),
		...(typeof input.ratingValue === 'number'
			? {
					reviewRating: {
						'@type': 'Rating',
						ratingValue: input.ratingValue,
						bestRating: 5,
					},
				}
			: {}),
	};
}

export function faqPageSchema(items: { question: string; answer: string }[]) {
	return {
		'@type': 'FAQPage',
		mainEntity: items.map((item) => ({
			'@type': 'Question',
			name: item.question,
			acceptedAnswer: {
				'@type': 'Answer',
				text: item.answer.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1'),
			},
		})),
	};
}
