// Screenshot scenes behind ?shot=time|grid|report|title&seed=N. Each plays the real race forward from the
// grid with the autopilot driving the player's kart, and stops at the first moment that fits the scene.
import { COURSES } from './courses.js';
import { DONE } from './race.js';

const SCENES = {
	grid: { course: 0, ready: (race, p) => race.countdown < Number(p.get('left') ?? 1.4) },
	time: { course: 0, ready: (race, p) => race.time >= Number(p.get('t') ?? 20) },
	report: { course: 0, ready: (race) => race.phase === DONE, after: 'report' },
	title: { course: 0, ready: (race) => race.time > 6, after: 'title' },
};

export function stageShot(name, params, view) {
	const scene = SCENES[name] ?? SCENES.time;
	const course = COURSES[Number(params.get('course') ?? scene.course)];
	view.open(course, { seed: Number(params.get('seed') ?? 1), autopilot: true, playerSlot: Number(params.get('slot') ?? 6), playerPace: Number(params.get('pace') ?? 1), savesHorn: params.has('save') });
	let met = false;
	view.play((race) => {
		met = scene.ready(race, params);
		return met;
	}, 200);
	if (scene.after) {
		view.hideHud();
		view[scene.after]();
	}
	let painted = 0;
	const paint = () => {
		view.draw();
		painted += 1;
		if (painted < 3) requestAnimationFrame(paint);
		else {
			window.__shotMet = met;
			window.__shotReady = true;
		}
	};
	requestAnimationFrame(paint);
}
