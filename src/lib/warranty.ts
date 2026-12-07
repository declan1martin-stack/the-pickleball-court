/**
 * Brand warranty claims verified on the brand's own official pages.
 * Do not add Selkirk (selkirk.com must not be fetched) or Amazon return terms.
 * Omit a brand rather than guess.
 */
import type { Product } from './products';

export type WarrantyInfo = {
	/** Short claim shown next to Before you buy. */
	text: string;
	/** Official brand page that states the claim. */
	sourceUrl: string;
};

type WarrantyRule = {
	brands: string[];
	/** When set, only products in these categories get the claim. */
	categories?: Product['category'][];
	info: WarrantyInfo;
};

/**
 * Verified claims only. Source URLs recorded at verification time.
 * JOOLA: https://joola.com/pages/warranty (+ FAQs for nets)
 * Six Zero: https://us.sixzeropickleball.com/pages/warranty-and-return-policy
 * Franklin: https://franklinsports.com/franklin-sports/warranty-claim-form
 * Wilson: https://www.wilson.com/en-us/pages/limited-warranty
 * ONIX: https://www.onixpickleball.com/pages/warranties-registration
 * CRBN: https://crbnpickleball.com/pages/warranty
 * HEAD: https://www.head.com/en_US/terms-conditions
 * Holbrook: https://holbrookpickleball.com/pages/warranty-claim
 * Babolat: https://help.babolat.com/hc/en-us/articles/4402321202065-Pickleball
 * Vatic Pro: https://vaticpro.com/pages/shipping-returns
 * Engage: https://engagepickleball.com/pages/warranty
 */
const WARRANTY_RULES: WarrantyRule[] = [
	{
		brands: ['JOOLA'],
		categories: ['paddles'],
		info: {
			text: 'JOOLA paddles: 6-month limited manufacturer warranty (materials/workmanship); NFC registration within 14 days can extend to 12 months',
			sourceUrl: 'https://joola.com/pages/warranty',
		},
	},
	{
		brands: ['Six Zero'],
		categories: ['paddles'],
		info: {
			text: 'Six Zero paddles: limited 12-month structural warranty (registration required; original purchaser)',
			sourceUrl: 'https://us.sixzeropickleball.com/pages/warranty-and-return-policy',
		},
	},
	{
		brands: ['Franklin', 'Franklin Sports'],
		info: {
			text: 'Franklin Sports: 90-day limited warranty for defects in materials or workmanship (original purchaser)',
			sourceUrl: 'https://franklinsports.com/franklin-sports/warranty-claim-form',
		},
	},
	{
		brands: ['Wilson'],
		categories: ['paddles'],
		info: {
			text: 'Wilson pickleball paddles: 1-year limited warranty (US; original purchaser from an authorized dealer)',
			sourceUrl: 'https://www.wilson.com/en-us/pages/limited-warranty',
		},
	},
	{
		brands: ['ONIX', 'Onix'],
		categories: ['paddles'],
		info: {
			text: 'ONIX tournament/performance paddles: 1-year limited warranty; recreational paddles: 90 days',
			sourceUrl: 'https://www.onixpickleball.com/pages/warranties-registration',
		},
	},
	{
		brands: ['ONIX', 'Onix'],
		categories: ['nets', 'accessories', 'bags', 'balls'],
		info: {
			text: 'ONIX accessory items: 90-day limited warranty for defects in workmanship',
			sourceUrl: 'https://www.onixpickleball.com/pages/warranties-registration',
		},
	},
	{
		brands: ['CRBN'],
		categories: ['paddles', 'bags', 'accessories'],
		info: {
			text: 'CRBN paddles, bags, and eyewear: 1-year warranty against manufacturer defects (register within 14 days for retail purchases)',
			sourceUrl: 'https://crbnpickleball.com/pages/warranty',
		},
	},
	{
		brands: ['HEAD'],
		categories: ['paddles', 'bags'],
		info: {
			text: 'HEAD pickleball paddles and bags: one-year limited warranty for defective material and workmanship',
			sourceUrl: 'https://www.head.com/en_US/terms-conditions',
		},
	},
	{
		brands: ['Holbrook'],
		categories: ['paddles'],
		info: {
			text: 'Holbrook paddles: one-year limited warranty covering major manufacturing defects (original owner; new paddles from Holbrook or authorized retailers)',
			sourceUrl: 'https://holbrookpickleball.com/pages/warranty-claim',
		},
	},
	{
		brands: ['Babolat'],
		categories: ['paddles'],
		info: {
			text: 'Babolat paddles: one-year manufacturer’s defect warranty (Babolat or authorized dealers; non-transferable)',
			sourceUrl: 'https://help.babolat.com/hc/en-us/articles/4402321202065-Pickleball',
		},
	},
	{
		brands: ['Vatic Pro'],
		categories: ['paddles'],
		info: {
			text: 'Vatic Pro paddles: 1-year warranty from original purchase date for manufacturing defects (original purchaser)',
			sourceUrl: 'https://vaticpro.com/pages/shipping-returns',
		},
	},
	{
		brands: ['Engage'],
		categories: ['paddles'],
		info: {
			text: 'Engage paddles: limited lifetime warranty against manufacturer defects (registration required within 30 days for authorized-dealer purchases)',
			sourceUrl: 'https://engagepickleball.com/pages/warranty',
		},
	},
];

export function getWarrantyInfo(product: Pick<Product, 'brand' | 'category'>): WarrantyInfo | null {
	const brand = product.brand.trim().toLowerCase();
	for (const rule of WARRANTY_RULES) {
		if (!rule.brands.some((b) => b.toLowerCase() === brand)) continue;
		if (rule.categories && !rule.categories.includes(product.category)) continue;
		return rule.info;
	}
	return null;
}
