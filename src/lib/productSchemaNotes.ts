/**
 * Review notes for Product JSON-LD.
 * Positive notes come from gear.json features.
 * Negative notes come only from product-specific ProsCons already authored in guides
 * (keyed by product id). Omit negativeNotes when no product-specific cons exist —
 * never invent generic filler.
 */

/** Product-scoped ProsCons cons blocks (e.g. paddle-sets guide sections). */
const PRODUCT_PROSCONS_CONS: Record<string, string[]> = {
	'paddle-selkirk-slk-neo-set': [
		'The $$$$ band is a relative badge, not today’s price',
		'Ball count, ounces, and thickness are not printed',
		'Outdoor balls are the wrong gym plan',
		'Weekly players may still prefer two Helix or niupipo singles',
	],
	'paddle-selkirk-slk-prime-max': [
		'Paddle count is not printed, so it may be one paddle plus extras',
		'No balls are printed',
		'Ounces and thickness are not printed',
		'The shape sentence is not a lower price',
	],
	'paddle-lstecice-set4': [
		'The $$$$ band matches the two-paddle Selkirk sets, so compare live prices',
		'Ball count and ball brand are not printed',
		'Indoor/outdoor balls are a mix, not a 12-pack of one surface',
		'Ounces and thickness are not printed',
	],
	'paddle-franklin-activator-wood': [
		'Small sweet spot and a duller bounce than a honeycomb-core set',
		'Ounces are not printed, and long sessions feel heavier',
		'Two balls disappear after one session',
		'Weekly rec players replace wood once the night is on the calendar',
	],
};

export function productPositiveNotes(features: string[]): string[] {
	return features.map((f) => f.trim()).filter(Boolean);
}

/** Product-specific ProsCons cons only — empty when none exist for this id. */
export function productNegativeNotes(productId?: string, overrides?: string[]): string[] {
	if (overrides?.length) return overrides.map((n) => n.trim()).filter(Boolean);
	if (!productId) return [];
	return (PRODUCT_PROSCONS_CONS[productId] ?? []).map((n) => n.trim()).filter(Boolean);
}
