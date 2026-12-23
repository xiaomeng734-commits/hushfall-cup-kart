// Title screen (pick a pass, a pace, a race or the whole cup) and the pause sheet.
import { COURSES } from './courses.js';
import { DRIVERS } from './drivers.js';
import { DIFFICULTY } from './race.js';
import { ITEMS } from './items.js';
import { itemIcon } from './art.js';
import { drawCourse, fitCourse } from './minimap.js';
import { buildTrack } from './track.js';
import { INTACT } from './slabs.js';

const previews = new Map();

function previewSlabs(course) {
	if (!previews.has(course.id)) {
		const track = buildTrack(course);
		previews.set(course.id, { track, slabs: track.slabs.map((shape) => ({ shape, state: INTACT, load: 20 })) });
	}
	return previews.get(course.id);
}

function readBest(id) {
	try {
		return JSON.parse(localStorage.getItem('hushfall-best') ?? '{}')[id] ?? null;
	} catch {
		return null;
	}
}

export function saveBest(id, record) {
	try {
		const all = JSON.parse(localStorage.getItem('hushfall-best') ?? '{}');
		if (!all[id] || record.place < all[id].place || (record.place === all[id].place && record.time < all[id].time)) all[id] = record;
		localStorage.setItem('hushfall-best', JSON.stringify(all));
	} catch {
		// Private windows may refuse storage; the record then lasts for this visit only.
	}
}

/** Show the title screen. `choose({course, difficulty, cup})` starts a race. */
export function showTitle(root, state, choose) {
	root.hidden = false;
	root.className = 'title';
	root.innerHTML = `
	<div class="hero"><h1>HUSHFALL<br>CUP</h1><p>Boost is loud. Loud drops the mountain.</p></div>
	<ol class="rules">
		<li><b>DRIFT</b> with SPACE. Let go to boost.</li>
		<li><b>EVERY BOOST MAKES NOISE.</b> At 100 dB the slab above comes down.</li>
		<li><b>IT BURIES</b> whoever is under it, and the outside lane.</li>
		<li><b>IT FILLS THE CREVASSE:</b> a shortcut opens for the rest of the race.</li>
	</ol>
	<div class="courses">${COURSES.map((c, i) => {
		const best = readBest(c.id);
		return `<button class="course ${i === state.course ? 'on' : ''}" data-course="${i}"><canvas width="380" height="250"></canvas><b>${c.name}</b><span>${c.mood}. ${c.blurb}</span><em>${best ? `Best: place ${best.place}, ${best.time.toFixed(1)} s` : 'Not raced yet'}</em></button>`;
	}).join('')}</div>
	<div class="row"><div class="pace">${Object.keys(DIFFICULTY).map((d) => `<button data-pace="${d}" class="${d === state.difficulty ? 'on' : ''}">${d}</button>`).join('')}</div>
		<button class="start" data-go="race">RACE THIS PASS <kbd>ENTER</kbd></button><button class="start cup" data-go="cup">RUN THE CUP: 3 PASSES</button></div>
	<div class="itemrow">${Object.entries(ITEMS).map(([id, item]) => `<div><i>${itemIcon(id)}</i><b>${item.name}</b><span class="${item.loud ? 'loud' : 'silent'}">${item.loud ? `+${item.loud} dB` : 'silent'}</span></div>`).join('')}</div>
	<div class="field">${DRIVERS.map((d, i) => `<span style="--c:${d.body}"><b>${d.number}</b>${i === 0 ? 'YOU' : d.name}</span>`).join('')}</div>`;
	root.querySelectorAll('.course').forEach((button, i) => {
		const canvas = button.querySelector('canvas');
		const { track, slabs } = previewSlabs(COURSES[i]);
		drawCourse(canvas.getContext('2d'), track, slabs, fitCourse(track, canvas.width, canvas.height, 22), 0.8);
	});
	root.onclick = (event) => {
		const button = event.target.closest('button');
		if (!button) return;
		if (button.dataset.course) state.course = Number(button.dataset.course);
		if (button.dataset.pace) state.difficulty = button.dataset.pace;
		if (button.dataset.go) choose(button.dataset.go === 'cup');
		else showTitle(root, state, choose);
	};
}

export function showPause(root, actions) {
	root.hidden = false;
	root.className = 'pause';
	root.innerHTML = `<div class="sheet"><h2>PAUSED</h2><p>The mountain is holding its breath.</p>
		<button data-do="resume">RESUME <kbd>P</kbd></button><button data-do="restart">RESTART <kbd>R</kbd></button><button data-do="quit">BACK TO TITLE</button></div>`;
	root.onclick = (event) => actions[event.target.closest('button')?.dataset.do]?.();
}

export function hideMenu(root) {
	root.hidden = true;
	root.innerHTML = '';
	root.onclick = null;
}
