import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import gear from '../data/gear.json';
import { DEFAULT_AUTHOR_ID, getAuthor } from '../data/authors';

/** Valid product IDs from gear.json — articles reference products by ID only. */
const productIds = new Set(gear.map((product) => product.id));

const faqSchema = z.object({
	question: z.string(),
	answer: z.string(),
});

const authorIdSchema = z.string().superRefine((id, ctx) => {
	if (!getAuthor(id)) {
		ctx.addIssue({
			code: 'custom',
			message: `Unknown author id "${id}". Add them to src/data/authors.json.`,
		});
	}
});

/**
 * Articles content collection.
 * Product data lives only in gear.json — relatedProducts stores IDs, never duplicated fields.
 * `author` is an id from src/data/authors.json.
 */
export const articles = defineCollection({
	loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/articles' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		/** Direct answer for the Quick answer box — unique facts, not a meta description. */
		quickAnswer: z.string().min(40).max(400),
		slug: z.string(),
		category: z.enum([
			'paddles',
			'shoes',
			'nets',
			'balls',
			'bags',
			'apparel',
			'accessories',
			'guides',
			'rules',
		]),
		type: z.enum(['buying-guide', 'comparison', 'review', 'how-to', 'informational']),
		author: authorIdSchema.default(DEFAULT_AUTHOR_ID),
		publishDate: z.coerce.date(),
		updatedDate: z.coerce.date(),
		heroImage: z.string(),
		heroAlt: z.string(),
		featured: z.boolean().default(false),
		/** How the featured product photo is fit. Default `contain` shows the whole product. */
		spotlightImageFit: z.enum(['cover', 'contain']).default('contain'),
		/** Optional alt for the featured ProductSpotlight when brand is already in the product name. */
		spotlightImageAlt: z.string().optional(),
		relatedProducts: z.array(z.string()).superRefine((ids, ctx) => {
			for (const id of ids) {
				if (!productIds.has(id)) {
					ctx.addIssue({
						code: 'custom',
						message: `Unknown relatedProducts ID "${id}". Must match an id in src/data/gear.json.`,
					});
				}
			}
		}),
		tags: z.array(z.string()),
		faq: z.array(faqSchema),
		/**
		 * Optional AI/shopping-agent summary. Rendered near the top of the guide.
		 * Omit any field rather than guess — specs must already exist in gear.json or verified copy.
		 */
		atAGlance: z
			.object({
				bestFor: z.string().optional(),
				notFor: z.string().optional(),
				priceBand: z.string().optional(),
				keySpecs: z.array(z.string()).optional(),
				limits: z.string().optional(),
			})
			.optional(),
	}),
});

/** Short industry updates — frequent, lightweight content velocity signal. */
export const news = defineCollection({
	loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/news' }),
	schema: z
		.object({
			title: z.string(),
			date: z.coerce.date(),
			summary: z.string().min(40),
			tags: z.array(z.string()).default([]),
			/** Single-item update, weekly roundup, or longer feature. */
			type: z.enum(['update', 'roundup', 'feature']).default('update'),
			/**
			 * Which host should list this entry (homepage widget, /news index, RSS).
			 * Direct URLs still build for every entry. Default: both markets.
			 */
			markets: z.array(z.enum(['ca', 'us'])).default(['ca', 'us']),
			/** Same field names as articles — Unsplash/Pexels/Pixabay hotlinks today. */
			heroImage: z.string().optional(),
			heroAlt: z.string().optional(),
			/** Optional attribution line (good practice; not legally required for Unsplash). */
			heroCredit: z.string().optional(),
			/**
			 * Alternate hero fields used by some roundups (Wikimedia / local assets).
			 * Prefer these when present; template falls back to heroImage / heroAlt / heroCredit.
			 */
			image: z.string().optional(),
			imageAlt: z.string().optional(),
			imageCredit: z.string().optional(),
			imageSource: z.string().url().optional(),
			imageLicense: z.string().optional(),
			sourceUrl: z.string().url().optional(),
			/** Catalog product IDs to shop on this post (must exist in gear.json). */
			productIds: z.array(z.string()).optional(),
			author: authorIdSchema.default(DEFAULT_AUTHOR_ID),
		})
		.superRefine((data, ctx) => {
			const src = (data.heroImage ?? data.image ?? '').trim();
			const alt = (data.heroAlt ?? data.imageAlt ?? '').trim();
			if (!src) {
				ctx.addIssue({
					code: 'custom',
					message: 'News posts require `image` or `heroImage`. Download the file to public/images/news/.',
				});
			} else if (/wikimedia\.org|Special:FilePath/i.test(src)) {
				ctx.addIssue({
					code: 'custom',
					message:
						'Do not hotlink Wikimedia. Download to public/images/news/ and set `image` to `/images/news/<file>`. Keep imageSource / imageCredit / imageLicense.',
				});
			}
			if (!alt) {
				ctx.addIssue({
					code: 'custom',
					message: 'News posts require `imageAlt` or `heroAlt`.',
				});
			}
			for (const id of data.productIds ?? []) {
				if (!productIds.has(id)) {
					ctx.addIssue({
						code: 'custom',
						path: ['productIds'],
						message: `Unknown productIds ID "${id}". Must match an id in src/data/gear.json.`,
					});
				}
			}
		}),
});

export const collections = { articles, news };
