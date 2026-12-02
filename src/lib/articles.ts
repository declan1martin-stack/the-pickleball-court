import { getCollection, type CollectionEntry } from 'astro:content';

export type ArticleEntry = CollectionEntry<'articles'>;

export async function getAllArticles(): Promise<ArticleEntry[]> {
	const articles = await getCollection('articles');
	return articles.sort(
		(a, b) => b.data.publishDate.valueOf() - a.data.publishDate.valueOf(),
	);
}

export async function getFeaturedArticles(limit = 3): Promise<ArticleEntry[]> {
	const articles = await getAllArticles();
	const featured = articles.filter((article) => article.data.featured);
	return (featured.length > 0 ? featured : articles).slice(0, limit);
}

export async function getArticlesByCategory(
	category: ArticleEntry['data']['category'],
): Promise<ArticleEntry[]> {
	const articles = await getAllArticles();
	return articles.filter((article) => article.data.category === category);
}

/** Pillar kept on the /gear/balls related-guides rail. */
const BALLS_RAIL_PIN_SLUG = 'pickleball-balls-buying-guide';

/**
 * Newest-first articles for a gear category rail.
 * On balls, keep the buying guide in the rail when a newer article would otherwise fill every slot,
 * and place it beside the newest guide.
 */
export function selectGearRailArticles(
	articles: ArticleEntry[],
	category: string,
	limit = 3,
): ArticleEntry[] {
	if (limit < 1) return [];
	const newest = articles.slice(0, limit);
	if (category !== 'balls' || limit < 2) return newest;

	const pinned = articles.find((article) => article.data.slug === BALLS_RAIL_PIN_SLUG);
	if (!pinned || newest.some((article) => article.data.slug === pinned.data.slug)) {
		return newest;
	}

	const rest = newest.filter((article) => article.data.slug !== pinned.data.slug);
	const [lead, ...older] = rest;
	return lead ? [lead, pinned, ...older.slice(0, limit - 2)] : [pinned];
}

/** Prefer shared tags, then same category; exclude current slug. */
export function getRelatedArticles(
	articles: ArticleEntry[],
	current: ArticleEntry,
	limit = 3,
): ArticleEntry[] {
	const tagSet = new Set(current.data.tags);
	const scored = articles
		.filter((article) => article.data.slug !== current.data.slug)
		.map((article) => {
			const sharedTags = article.data.tags.filter((tag) => tagSet.has(tag)).length;
			const sameCategory = article.data.category === current.data.category ? 2 : 0;
			return { article, score: sharedTags * 3 + sameCategory };
		})
		.filter((item) => item.score > 0)
		.sort((a, b) => b.score - a.score || b.article.data.publishDate.valueOf() - a.article.data.publishDate.valueOf());

	const related = scored.map((item) => item.article);
	if (related.length >= limit) return related.slice(0, limit);

	const fallback = articles.filter(
		(article) =>
			article.data.slug !== current.data.slug &&
			!related.some((item) => item.data.slug === article.data.slug),
	);
	return [...related, ...fallback].slice(0, limit);
}

export const GEAR_CATEGORIES = [
	'paddles',
	'shoes',
	'nets',
	'balls',
	'bags',
	'apparel',
	'accessories',
	'training',
] as const;

export type GearCategory = (typeof GEAR_CATEGORIES)[number];

export const GEAR_CATEGORY_LABELS: Record<GearCategory, string> = {
	paddles: 'Paddles',
	shoes: 'Shoes',
	nets: 'Nets',
	balls: 'Balls',
	bags: 'Bags',
	apparel: 'Apparel',
	accessories: 'Accessories',
	training: 'Training',
};

/** Short hub blurbs — factual catalog roles, not marketing claims. */
export const GEAR_CATEGORY_BLURBS: Record<GearCategory, string> = {
	paddles: 'Control, power, spin, and budget frames sorted by relative price tier.',
	shoes: 'Court shoes for hard-court cuts — not running shoes.',
	nets: 'Portable regulation nets for driveways, parks, and backyard courts.',
	balls: 'Indoor and outdoor packs for clubs, gyms, and driveways.',
	bags: 'Slings, backpacks, and tour bags for paddles and club-night gear.',
	apparel: 'Skorts, UV arm sleeves, and court-ready pieces.',
	accessories: 'Overgrips, edge-guard tape, tungsten tape, and related care items.',
	training: 'Solo practice feeders and ball machines in the catalog.',
};

export function categoryPath(category: string): string | null {
	if ((GEAR_CATEGORIES as readonly string[]).includes(category)) {
		return `/gear/${category}`;
	}
	return '/guides';
}

export const CATEGORY_PILLARS: Partial<Record<GearCategory, { title: string; href: string }>> = {
	paddles: {
		title: 'How to Choose a Pickleball Paddle',
		href: '/guides/how-to-choose-a-pickleball-paddle',
	},
	shoes: {
		title: 'Best Pickleball Shoes (2026)',
		href: '/guides/best-pickleball-shoes-2026',
	},
	nets: {
		title: 'Best Portable Pickleball Nets (2026)',
		href: '/guides/best-portable-pickleball-nets-2026',
	},
	balls: {
		title: 'Best Pickleball Balls: Indoor vs Outdoor',
		href: '/guides/pickleball-balls-buying-guide',
	},
	bags: {
		title: 'Best Pickleball Bags: Backpacks, Slings & Tour Bags',
		href: '/guides/pickleball-bags-buying-guide',
	},
	apparel: {
		title: 'Pickleball Apparel Essentials',
		href: '/guides/pickleball-apparel-buying-guide',
	},
	accessories: {
		title: 'Pickleball Accessories That Matter',
		href: '/guides/pickleball-accessories-buying-guide',
	},
};
