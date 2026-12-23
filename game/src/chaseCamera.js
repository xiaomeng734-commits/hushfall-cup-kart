// The camera: a sweep past the grid before the start, then a chase view that widens with boost and shakes
// when the mountain moves.
import { PerspectiveCamera, Vector3 } from '../vendor/three.module.min.js';
import { pointAt } from './track.js';
import { GRID } from './race.js';

export function createChaseCamera() {
	const camera = new PerspectiveCamera(66, 1.6, 0.3, 1500);
	const focus = new Vector3();
	let shake = 0;
	let turn = null;
	let peek = 0;

	function gridSweep(race) {
		const { track, countdown } = race;
		const t = Math.max(0, Math.min(1, (countdown - 1.1) / 2.6));
		const eye = pointAt(track.road, track.start + 10.5 + t * 9, 3.2 - t * 1.6);
		const look = pointAt(track.road, track.start - 10, -0.4);
		camera.position.set(eye.x, eye.y + 2.5 + t * 1.6, eye.z);
		focus.set(look.x, look.y + 2.5, look.z);
		camera.fov = 65;
	}

	function chase(race, dt, snap) {
		const kart = race.player;
		if (turn === null || snap) turn = kart.course;
		const off = Math.atan2(Math.sin(kart.course - turn), Math.cos(kart.course - turn));
		turn += off * Math.min(1, dt * 6.5);
		const back = 7.4 - (kart.boost > 0 ? 0.7 : 0);
		camera.position.set(kart.x - Math.sin(turn) * back, kart.y + 3.7, kart.z - Math.cos(turn) * back);
		// Look partly into the bend ahead, so what is falling on the road is on screen before you reach it.
		const ahead = pointAt(race.track.road, kart.s + 34);
		const wanted = Math.atan2(ahead.x - kart.x, ahead.z - kart.z);
		const lead = Math.atan2(Math.sin(wanted - turn), Math.cos(wanted - turn));
		peek += (Math.max(-0.3, Math.min(0.3, lead * 0.6)) - peek) * (snap ? 1 : Math.min(1, dt * 3));
		focus.set(kart.x + Math.sin(turn + peek) * 9, kart.y + 0.75, kart.z + Math.cos(turn + peek) * 9);
		const wide = 66 + (kart.boost > 0 || kart.lift > 0 ? 13 : 0) + Math.min(6, kart.speed / 8);
		camera.fov += (wide - camera.fov) * (snap ? 1 : Math.min(1, dt * 5));
	}

	function update(race, dt, snap = false) {
		if (race.phase === GRID && race.countdown > 1) gridSweep(race);
		else chase(race, dt, snap);
		shake = Math.max(0, shake - dt * 1.1);
		const s = shake * shake * 0.5;
		camera.position.x += (Math.random() - 0.5) * s;
		camera.position.y += (Math.random() - 0.5) * s;
		camera.lookAt(focus);
		camera.updateProjectionMatrix();
	}

	/** Shake harder the closer a slide is to the player. */
	function onEvent(event, race) {
		if (event.type === 'slide') {
			const p = pointAt(race.track.road, event.slab.shape.zoneStart);
			shake = Math.max(shake, 1.3 - Math.hypot(p.x - race.player.x, p.z - race.player.z) / 260);
		}
		if (event.kart === race.player && (event.type === 'hit' || event.type === 'buried')) shake = 1;
		if (event.kart === race.player && event.type === 'bump') shake = Math.max(shake, 0.35);
	}
	return { camera, focus, update, onEvent };
}
