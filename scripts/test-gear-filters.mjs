/**
 * Fast GearFilters regression tests (PR #70):
 * clicking All resets every filter group, including comfort + aria-pressed.
 */
import fs from 'node:fs';
import {
	applyComfortClick,
	applyGenderClick,
	applyGenderClickBuggyAllIgnoresComfort,
	ariaPressedFor,
	checkGearFiltersSourceClearsAll,
} from './lib/gear-filters-logic.mjs';

const GENDER = ['all', 'mens', 'womens', 'unisex'];
const COMFORT = ['wide-fit', 'arch-support', 'extra-cushioning', 'low-impact'];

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

console.log('GearFilters All-chip regression tests\n');

{
	let state = { gender: 'all', comfort: new Set() };
	state = applyGenderClick(state, 'womens');
	state = applyComfortClick(state, 'wide-fit');
	state = applyComfortClick(state, 'arch-support');
	assert('precondition: comfort selected', state.comfort.size === 2 && state.gender === 'womens');

	state = applyGenderClick(state, 'all');
	assert('All resets gender to all', state.gender === 'all');
	assert('All clears comfort set', state.comfort.size === 0);

	const aria = ariaPressedFor(state, GENDER, COMFORT);
	assert('All presses gender All', aria.gender.all === true);
	assert('All unpresses other gender chips', !aria.gender.womens && !aria.gender.mens);
	assert(
		'All unpresses every comfort chip',
		COMFORT.every((tag) => aria.comfort[tag] === false),
	);
}

{
	// Negative: pre-#70 bug would leave comfort pressed after All.
	let state = { gender: 'mens', comfort: new Set(['wide-fit']) };
	state = applyGenderClickBuggyAllIgnoresComfort(state, 'all');
	const aria = ariaPressedFor(state, GENDER, COMFORT);
	assert('negative buggy All leaves comfort selected', state.comfort.has('wide-fit'));
	assert('negative buggy All leaves comfort aria-pressed true', aria.comfort['wide-fit'] === true);

	const correct = applyGenderClick({ gender: 'mens', comfort: new Set(['wide-fit']) }, 'all');
	assert('correct All diverges from buggy model', correct.comfort.size === 0);
}

{
	const source = fs.readFileSync('src/components/GearFilters.astro', 'utf8');
	const failures = checkGearFiltersSourceClearsAll(source);
	assert('GearFilters.astro source clears comfort on All', failures.length === 0, failures.join(' | '));

	const stripped = source.replace(/selectedComfort\.clear\s*\(\s*\)/, '/* removed */');
	const negative = checkGearFiltersSourceClearsAll(stripped);
	assert('source guard catches missing clear()', negative.some((f) => /selectedComfort\.clear/.test(f)));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('test-gear-filters: ok');
