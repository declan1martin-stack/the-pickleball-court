/**
 * Pure GearFilters state machine mirroring src/components/GearFilters.astro.
 * Used by CI unit tests so the PR #70 "All clears every group" contract stays locked.
 */

/**
 * @typedef {{ gender: string, comfort: Set<string> }} FilterState
 * @typedef {{ gender: Record<string, boolean>, comfort: Record<string, boolean> }} AriaPressedMap
 */

/**
 * Apply a gender chip click. When value is "all", clear comfort selections too.
 * @param {FilterState} state
 * @param {string} genderValue
 * @returns {FilterState}
 */
export function applyGenderClick(state, genderValue) {
	const nextGender = genderValue || 'all';
	const nextComfort = new Set(state.comfort);
	if (nextGender === 'all') nextComfort.clear();
	return { gender: nextGender, comfort: nextComfort };
}

/**
 * Toggle a comfort chip.
 * @param {FilterState} state
 * @param {string} comfortTag
 * @returns {FilterState}
 */
export function applyComfortClick(state, comfortTag) {
	if (!comfortTag) return { gender: state.gender, comfort: new Set(state.comfort) };
	const nextComfort = new Set(state.comfort);
	if (nextComfort.has(comfortTag)) nextComfort.delete(comfortTag);
	else nextComfort.add(comfortTag);
	return { gender: state.gender, comfort: nextComfort };
}

/**
 * Build aria-pressed maps for gender + comfort chip groups.
 * @param {FilterState} state
 * @param {string[]} genderValues
 * @param {string[]} comfortValues
 * @returns {AriaPressedMap}
 */
export function ariaPressedFor(state, genderValues, comfortValues) {
	const gender = {};
	for (const value of genderValues) {
		gender[value] = state.gender === value;
	}
	const comfort = {};
	for (const value of comfortValues) {
		comfort[value] = state.comfort.has(value);
	}
	return { gender, comfort };
}

/**
 * Buggy regression model from before PR #70: All only resets gender.
 * Exported so negative tests prove CI would catch the old defect.
 */
export function applyGenderClickBuggyAllIgnoresComfort(state, genderValue) {
	return { gender: genderValue || 'all', comfort: new Set(state.comfort) };
}

/**
 * Source-level guard: GearFilters.astro must still clear comfort + aria-pressed on All.
 * @param {string} source
 * @returns {string[]}
 */
export function checkGearFiltersSourceClearsAll(source) {
	const failures = [];
	const text = String(source);

	if (!/selectedGender === ['"]all['"]/.test(text)) {
		failures.push('GearFilters.astro: missing All-gender branch');
	}
	if (!/selectedComfort\.clear\s*\(/.test(text)) {
		failures.push('GearFilters.astro: All branch must call selectedComfort.clear()');
	}
	if (!/comfortButtons\.forEach[\s\S]{0,120}aria-pressed['"]\s*,\s*['"]false['"]/.test(text)) {
		failures.push('GearFilters.astro: All branch must set comfort aria-pressed to false');
	}
	// Ensure clear happens inside the All branch, not only elsewhere.
	const allBranch = text.match(
		/if\s*\(\s*selectedGender\s*===\s*['"]all['"]\s*\)\s*\{([\s\S]*?)\}/,
	)?.[1];
	if (!allBranch) {
		failures.push('GearFilters.astro: could not locate All-gender clear block');
	} else {
		if (!/selectedComfort\.clear\s*\(/.test(allBranch)) {
			failures.push('GearFilters.astro: selectedComfort.clear() must live inside the All branch');
		}
		if (!/aria-pressed['"]\s*,\s*['"]false['"]/.test(allBranch)) {
			failures.push('GearFilters.astro: comfort aria-pressed reset must live inside the All branch');
		}
	}
	return failures;
}
