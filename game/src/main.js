// Boot and the one loop: title, race, pause and report. Rules advance in fixed 1/60 s steps; drawing follows.
import { CUP_POINTS, STEP } from './config.js';
import { COURSES } from './courses.js';
import { DRIVERS } from './drivers.js';
import { DONE, createRace, stepRace, takeEvents } from './race.js';
import { buildStage, createRenderer } from './stage.js';
import { createHud } from './hud.js';
import { createLabels } from './labels.js';
import { hideMenu, saveBest, showPause, showTitle } from './menus.js';
import { finishTable, showResults } from './results.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { loadArt } from './art.js';
import { stageShot } from './shots.js';

const TITLE = 'title';
const RACE = 'race';
const PAUSED = 'paused';
const REPORT = 'report';

const canvas = document.getElementById('view');
const hudRoot = document.getElementById('hud');
const menuRoot = document.getElementById('menu');
const labelRoot = document.getElementById('labels');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const renderer = createRenderer(canvas);
const choice = { course: 0, difficulty: 'brisk' };

let screen = TITLE;
let race;
let stage;
let hud;
let labels;
let cup = null;
let clockTime = 0;
let reportAt = 0;

function openRace(course, options) {
	stage?.dispose();
	race = createRace(course, options);
	race.karts.forEach((kart) => { kart.gridRank = kart.rank; });
	stage = buildStage(renderer, race);
	hud = createHud(hudRoot);
	labels = createLabels(labelRoot);
}

/** Hand this step's events to everyone who shows or sounds them. */
function spreadEvents(audio) {
	for (const event of takeEvents(race)) {
		stage.onEvent(event);
		hud.onEvent(event, race, clockTime);
		labels.onEvent(event, race);
		audio?.onEvent(event, race);
	}
}

function runGame() {
	const input = createInput(canvas);
	const audio = createAudio();
	let last = performance.now();
	let owed = 0;
	window.addEventListener('keydown', audio.wake, { once: true });
	window.addEventListener('pointerdown', audio.wake, { once: true });
	window.addEventListener('resize', () => stage.resize());
	document.addEventListener('visibilitychange', () => document.hidden && screen === RACE && pause());

	function title() {
		cup = null;
		screen = TITLE;
		openRace(COURSES[choice.course], { seed: Date.now() % 100000, autopilot: true });
		race.countdown = 0.1;
		hudRoot.hidden = true;
		labelRoot.hidden = true;
		let shown = choice.course;
		const refresh = (startCup) => start(startCup);
		showTitle(menuRoot, choice, refresh);
		menuRoot.addEventListener('click', () => {
			if (screen !== TITLE || choice.course === shown) return;
			shown = choice.course;
			openRace(COURSES[shown], { seed: Date.now() % 100000, autopilot: true });
			race.countdown = 0.1;
		});
		status.textContent = 'Hushfall Cup. Press Enter to race.';
	}

	function start(startCup) {
		if (startCup) {
			cup = { round: 1, totals: new Map(DRIVERS.map((d) => [d.name, 0])) };
			choice.course = 0;
		}
		begin();
	}

	function begin() {
		hideMenu(menuRoot);
		openRace(COURSES[choice.course], { seed: Date.now() % 100000, difficulty: choice.difficulty });
		hudRoot.hidden = false;
		labelRoot.hidden = false;
		owed = 0;
		screen = RACE;
		status.textContent = `${race.track.course.name}. Three laps, eight karts.`;
	}

	function pause() {
		screen = PAUSED;
		showPause(menuRoot, { resume, restart: begin, quit: title });
	}

	function resume() {
		hideMenu(menuRoot);
		screen = RACE;
	}

	function report() {
		screen = REPORT;
		hudRoot.hidden = true;
		labelRoot.hidden = true;
		const table = finishTable(race);
		if (cup) table.forEach((row) => cup.totals.set(row.kart.driver.name, cup.totals.get(row.kart.driver.name) + CUP_POINTS[row.place - 1]));
		const mine = table.find((row) => row.kart.isPlayer);
		saveBest(race.track.course.id, { place: mine.place, time: mine.time });
		showResults(menuRoot, race, cup, { next, quit: title });
		status.textContent = `You finished ${mine.place} of 8.`;
	}

	function next() {
		if (cup && cup.round === 3) return title();
		if (cup) {
			cup.round += 1;
			choice.course = cup.round - 1;
		}
		return begin();
	}

	function handleTaps() {
		let use = false;
		for (const tap of input.takeTaps()) {
			if (tap === 'use') use = true;
			else if (tap === 'sound') audio.toggle();
			else if (tap === 'pause' && screen === RACE) pause();
			else if (tap === 'pause' && screen === PAUSED) resume();
			else if (tap === 'restart' && screen === PAUSED) begin();
			else if (tap === 'confirm' && screen === TITLE) start(false);
			else if (tap === 'confirm' && screen === REPORT) next();
		}
		return use;
	}

	function frame(now) {
		requestAnimationFrame(frame);
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		let use = handleTaps();
		if (screen !== PAUSED) {
			clockTime += dt;
			owed += dt;
			while (owed >= STEP) {
				stepRace(race, STEP, input.drive(use));
				use = false;
				owed -= STEP;
			}
			const wasRacing = screen === RACE && race.phase === DONE;
			spreadEvents(screen === RACE ? audio : null);
			if (wasRacing) {
				if (!reportAt) reportAt = clockTime + 3.2;
				if (clockTime > reportAt) {
					reportAt = 0;
					report();
				}
			}
			stage.update(clockTime, dt);
			if (screen === RACE) {
				hud.update(race, clockTime);
				labels.update(race, stage.camera, dt);
			}
		}
		audio.update(race, screen === RACE);
		stage.draw();
	}

	title();
	requestAnimationFrame(frame);
}

document.fonts.ready.then(async () => {
	await Promise.all([loadArt(), ...['600 20px', '800 20px', 'italic 800 20px'].map((f) => document.fonts.load(`${f} "Barlow Condensed"`))]);
	const shot = params.get('shot');
	if (!shot) return runGame();
	return stageShot(shot, params, {
		open(course, options) {
			openRace(course, options);
			hudRoot.hidden = false;
			return race;
		},
		/** Run the real rules, autopilot at the wheel, until `ready(race)`; then draw that moment. */
		play(ready, limit) {
			for (let i = 0; i < limit / STEP; i += 1) {
				stepRace(race, STEP, null);
				clockTime += STEP;
				spreadEvents(null);
				if (i > limit / STEP - 200 || i % 2 === 0) stage.update(clockTime, STEP, i === 0);
				labels.update(race, stage.camera, STEP);
				if (ready(race)) break;
			}
			hud.update(race, clockTime);
		},
		report: () => showResults(menuRoot, race, null, {}),
		title: () => showTitle(menuRoot, choice, () => {}),
		hideHud() {
			hudRoot.hidden = true;
			labelRoot.hidden = true;
		},
		draw: () => stage.draw(),
	});
});
