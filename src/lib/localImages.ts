import type { ImageMetadata } from 'astro';

/**
 * Map public URL paths (/images/...) to Vite ImageMetadata so SmartImage can
 * run local news/brand assets through Astro's Picture pipeline (AVIF/WebP + srcset).
 * Files stay in public/ for OG/direct URLs; this only adds optimized _astro variants.
 */
const modules = import.meta.glob<{ default: ImageMetadata }>(
	'../../public/images/**/*.{jpg,jpeg,png,webp,gif}',
	{ eager: true, import: 'default' },
);

const byPublicPath = new Map<string, ImageMetadata>();

for (const [moduleId, meta] of Object.entries(modules)) {
	const normalized = moduleId.replace(/\\/g, '/');
	const idx = normalized.lastIndexOf('/public/');
	if (idx === -1) continue;
	const publicPath = normalized.slice(idx + '/public'.length);
	byPublicPath.set(publicPath, meta);
}

export function resolveLocalImage(src: string): ImageMetadata | undefined {
	if (!src || /^https?:\/\//i.test(src)) return undefined;
	const path = src.startsWith('/') ? src : `/${src}`;
	return byPublicPath.get(path);
}

export function localImageCount(): number {
	return byPublicPath.size;
}
