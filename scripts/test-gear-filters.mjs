/**
 * GearFilters regression tests (PR #70) — executes the real
 * `src/components/GearFilters.astro` <script> body via node:vm against a
 * lightweight mock DOM (zero new deps). A disconnected logic copy cannot drift.
 */
import fs from 'node:fs';
import vm from 'node:vm';

const COMPONENT = 'src/components/GearFilters.astro';
const GENDER = [
	{ value: 'all', label: 'All' },
	{ value: 'mens', label: "Men's" },
	{ value: 'womens', label: "Women's" },
	{ value: 'unisex', label: 'Unisex' },
];
const COMFORT = [
	{ value: 'wide-fit', label: 'Wide Fit' },
	{ value: 'arch-support', label: 'Arch Support' },
	{ value: 'extra-cushioning', label: 'Extra Cushioning' },
	{ value: 'low-impact', label: 'Low-Impact' },
];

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

function extractScriptBody(astroSource) {
	const match = String(astroSource).match(/<script>([\s\S]*?)<\/script>/);
	if (!match) throw new Error(`${COMPONENT}: missing <script> block`);
	return match[1];
}

/** Astro client scripts may carry erased TS generics — strip for plain Node vm. */
function stripClientScriptTypes(source) {
	return String(source)
		.replace(/querySelectorAll<[^>]+>/g, 'querySelectorAll')
		.replace(/querySelector<[^>]+>/g, 'querySelector')
		.replace(/new Set<[^>]+>\s*\(/g, 'new Set(');
}

function createElement(tag, { id, className = '', dataset = {}, attrs = {} } = {}) {
	const listeners = new Map();
	const classSet = new Set(String(className).split(/\s+/).filter(Boolean));
	const attributes = { ...attrs };
	const kids = [];
	const data = { ...dataset };

	const el = {
		id: id ?? null,
		tagName: String(tag).toUpperCase(),
		children: kids,
		dataset: data,
		textContent: '',
		classList: {
			add: (name) => classSet.add(name),
			remove: (name) => classSet.delete(name),
			contains: (name) => classSet.has(name),
			toggle(name, force) {
				if (force === true) classSet.add(name);
				else if (force === false) classSet.delete(name);
				else if (classSet.has(name)) classSet.delete(name);
				else classSet.add(name);
			},
		},
		getAttribute(name) {
			return Object.prototype.hasOwnProperty.call(attributes, name) ? attributes[name] : null;
		},
		setAttribute(name, value) {
			attributes[name] = String(value);
		},
		addEventListener(type, fn) {
			if (!listeners.has(type)) listeners.set(type, []);
			listeners.get(type).push(fn);
		},
		click() {
			for (const fn of listeners.get('click') ?? []) fn();
		},
		appendChild(child) {
			kids.push(child);
			return child;
		},
		querySelectorAll(selector) {
			return kids.filter((child) => matches(child, selector));
		},
	};
	if (id) attributes.id = id;
	if (className) attributes.class = className;
	for (const [key, value] of Object.entries(data)) {
		attributes[`data-${key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`] = String(value);
	}
	return el;
}

function matches(el, selector) {
	if (selector.startsWith('.')) {
		const cls = selector.slice(1);
		return String(el.getAttribute('class') ?? '')
			.split(/\s+/)
			.includes(cls) || el.classList.contains(cls);
	}
	if (selector.startsWith('[') && selector.endsWith(']')) {
		const raw = selector.slice(1, -1);
		if (raw.startsWith('data-')) {
			const key = raw
				.slice(5)
				.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
			return Object.prototype.hasOwnProperty.call(el.dataset, key) || el.getAttribute(raw) != null;
		}
	}
	return false;
}

function buildFixture() {
	const root = createElement('div', {
		id: 'gear-filters',
		dataset: { showGender: 'true', showComfort: 'true' },
	});
	const genderButtons = GENDER.map((option) => {
		const btn = createElement('button', {
			className: 'gear-gender-filter',
			dataset: { gender: option.value },
			attrs: { 'aria-pressed': option.value === 'all' ? 'true' : 'false', type: 'button' },
		});
		btn.textContent = option.label;
		root.appendChild(btn);
		return btn;
	});
	const comfortButtons = COMFORT.map((option) => {
		const btn = createElement('button', {
			className: 'gear-comfort-filter',
			dataset: { comfort: option.value },
			attrs: { 'aria-pressed': 'false', type: 'button' },
		});
		btn.textContent = option.label;
		root.appendChild(btn);
		return btn;
	});

	const grid = createElement('div', { id: 'gear-product-grid' });
	const cards = [
		{ gender: 'womens', comfort: 'wide-fit arch-support' },
		{ gender: 'mens', comfort: 'extra-cushioning' },
		{ gender: 'unisex', comfort: 'low-impact' },
		{ gender: 'womens', comfort: '' },
	].map((spec) => {
		const card = createElement('article', {
			dataset: { productCard: '', gender: spec.gender, comfort: spec.comfort },
			attrs: { 'data-product-card': '' },
		});
		// Ensure attribute selector [data-product-card] matches.
		card.setAttribute('data-product-card', '');
		grid.appendChild(card);
		return card;
	});

	const empty = createElement('div', { id: 'gear-filter-empty', className: 'hidden' });
	const countEl = createElement('p', { id: 'gear-filter-count' });

	let href = 'https://uspickleballcourt.com/gear/shoes';
	const location = {
		get href() {
			return href;
		},
		get search() {
			return new URL(href).search;
		},
	};
	const history = {
		replaceState(_state, _title, next) {
			href = typeof next === 'string' ? next : String(next);
		},
	};

	const byId = {
		'gear-filters': root,
		'gear-product-grid': grid,
		'gear-filter-empty': empty,
		'gear-filter-count': countEl,
	};

	const document = {
		getElementById(id) {
			return byId[id] ?? null;
		},
	};
	const window = { location, document };

	return {
		root,
		grid,
		empty,
		countEl,
		genderButtons,
		comfortButtons,
		cards,
		document,
		window,
		history,
		location,
		get href() {
			return href;
		},
	};
}

function runGearFiltersScript(scriptSource) {
	const fixture = buildFixture();
	const context = {
		document: fixture.document,
		window: fixture.window,
		history: fixture.history,
		URL,
		URLSearchParams,
		Set,
		Array,
		console,
	};
	context.window.history = fixture.history;
	vm.runInNewContext(stripClientScriptTypes(scriptSource), context, {
		filename: 'GearFilters.astro<script>',
	});
	return fixture;
}

function visibleCards(cards) {
	return cards.filter((card) => !card.classList.contains('hidden'));
}

console.log('GearFilters All-chip regression tests (real component script)\n');

const astroSource = fs.readFileSync(COMPONENT, 'utf8');
const realScript = extractScriptBody(astroSource);

{
	const fixture = runGearFiltersScript(realScript);
	const { genderButtons, comfortButtons, cards } = fixture;
	const womens = genderButtons.find((b) => b.dataset.gender === 'womens');
	const wide = comfortButtons.find((b) => b.dataset.comfort === 'wide-fit');
	const all = genderButtons.find((b) => b.dataset.gender === 'all');

	womens.click();
	wide.click();

	assert(
		'(a) gender+comfort filters cards',
		visibleCards(cards).length === 1 && visibleCards(cards)[0].dataset.gender === 'womens',
		`visible=${visibleCards(cards).length}`,
	);
	assert('(a) womens aria-pressed true', womens.getAttribute('aria-pressed') === 'true');
	assert('(a) wide-fit aria-pressed true', wide.getAttribute('aria-pressed') === 'true');
	assert('(a) All aria-pressed false while filtered', all.getAttribute('aria-pressed') === 'false');

	all.click();

	assert('(b) All sets gender All pressed', all.getAttribute('aria-pressed') === 'true');
	assert(
		'(b) All unpresses other gender chips',
		genderButtons.filter((b) => b.dataset.gender !== 'all').every((b) => b.getAttribute('aria-pressed') === 'false'),
	);
	assert(
		'(b) All resets comfort aria-pressed to false',
		comfortButtons.every((b) => b.getAttribute('aria-pressed') === 'false'),
	);
	assert('(b) All shows every card', visibleCards(cards).length === cards.length);
	assert(
		'(b) All drops comfort query param',
		!fixture.href.includes('comfort=') && !fixture.href.includes('gender='),
	);
}

{
	// Negative: mutate the real script like pre-#70 (All ignores comfort).
	const buggyScript = realScript
		.replace(/\n\s*selectedComfort\.clear\(\);\s*\n/, '\n')
		.replace(
			/\n\s*comfortButtons\.forEach\(\(b\) => b\.setAttribute\('aria-pressed', 'false'\)\);\s*\n/,
			'\n',
		);
	assert(
		'(c) mutation removed comfort clear + aria reset',
		!/selectedComfort\.clear\s*\(/.test(buggyScript) &&
			!/if\s*\(\s*selectedGender\s*===\s*['"]all['"]\s*\)\s*\{[\s\S]*aria-pressed['"]\s*,\s*['"]false['"]/.test(
				buggyScript,
			),
	);

	const fixture = runGearFiltersScript(buggyScript);
	const { genderButtons, comfortButtons, cards } = fixture;
	genderButtons.find((b) => b.dataset.gender === 'mens').click();
	comfortButtons.find((b) => b.dataset.comfort === 'wide-fit').click();
	genderButtons.find((b) => b.dataset.gender === 'all').click();

	const comfortCleared = comfortButtons.every((b) => b.getAttribute('aria-pressed') === 'false');
	const allCardsVisible = visibleCards(cards).length === cards.length;
	// Same behavioral assertion as (b) — must FAIL on the mutated script.
	const behavioralOk = comfortCleared && allCardsVisible;
	assert(
		'(c) mutated script FAILS All-clears-comfort behavioral assertion',
		!behavioralOk,
		behavioralOk ? 'mutated script unexpectedly still cleared comfort' : '',
	);
	assert(
		'(c) comfort chip still pressed after buggy All',
		comfortButtons.find((b) => b.dataset.comfort === 'wide-fit').getAttribute('aria-pressed') === 'true',
	);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('test-gear-filters: ok');
