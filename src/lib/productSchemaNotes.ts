/**
 * Review notes for Product JSON-LD.
 * Positive notes come from gear.json features.
 * Negative notes reuse the stock ProsCons caveats already used across catalog guides
 * (never invent product-specific cons).
 */
export const CATALOG_PROSCONS_LIMITS = [
	'Not a substitute for hands-on demo',
	'Retail availability changes',
	'Approximate catalog prices only',
] as const;

export function productPositiveNotes(features: string[]): string[] {
	return features.map((f) => f.trim()).filter(Boolean);
}

export function productNegativeNotes(overrides?: string[]): string[] {
	if (overrides?.length) return overrides.map((n) => n.trim()).filter(Boolean);
	return [...CATALOG_PROSCONS_LIMITS];
}
