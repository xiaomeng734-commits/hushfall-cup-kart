// One race from the grid to the flag: it steps every system in order, ranks the field, and keeps the story
// (who dropped which slab on whom) that the results page tells. Nothing here draws or makes sound.
import { BURIED_SECONDS, FIELD_SIZE, LAPS, SLAB } from './config.js';
import { DRIVERS } from './drivers.js';
import { buildTrack, lapDelta } from './track.js';
import { createRandom } from './random.js';
import { INTACT, createSlabs, distanceToZone, loadSlab, stepSlabs } from './slabs.js';
import { bumpKarts, createKart, driveKart, placeOnGrid, spinOnce, startBoost } from './kart.js';
import { createCrates, stepItems, useItem } from './items.js';
import { createPilot, paceFor, steerRival } from './rivals.js';

export const GRID = 'grid';
export const RACING = 'racing';
export const DONE = 'done';
export const DIFFICULTY = { gentle: 0.93, brisk: 0.975, fierce: 1.01 };

export function createRace(course, { seed = 1, playerSlot = 6, difficulty = 'brisk', autopilot = false, playerPace = 1, savesHorn = false } = {}) {
	const track = buildTrack(course);
	const random = createRandom(seed);
	const karts = DRIVERS.slice(0, FIELD_SIZE).map((driver, i) => createKart(driver, i, i === 0));
	const slots = karts.map((_, i) => i).filter((i) => i !== playerSlot);
	karts.forEach((kart, i) => {
		kart.pace = 1;
		placeOnGrid(track, kart, i === 0 ? playerSlot : slots[i - 1]);
		kart.pilot = createPilot(random);
	});
	const race = {
		track, random, karts, difficulty, autopilot, playerPace, savesHorn,
		player: karts[0],
		slabs: createSlabs(track, random),
		crates: createCrates(track),
		rockets: [],
		icicles: [],
		phase: GRID,
		countdown: 4,
		time: 0,
		order: [],
		events: [],
		log: [],
		lapRanks: [],
		emit(type, detail) {
			this.events.push({ type, ...detail });
		},
		leaderLap() {
			return Math.min(LAPS, Math.max(...this.karts.map((k) => k.lap)));
		},
		bury(kart, slab) {
			slab.reached.push(kart);
			if (!spinOnce(this, kart, BURIED_SECONDS, 0.12)) return;
			slab.buried.push(kart);
			kart.stats.buried += 1;
			kart.stats.spins -= 1;
			if (slab.lastBy && slab.lastBy !== kart) slab.lastBy.stats.caught += 1;
			this.emit('buried', { kart, slab, by: slab.lastBy });
		},
	};
	rankField(race);
	return race;
}

function rankField(race) {
	race.order = [...race.karts].sort((a, b) => (a.finished && b.finished ? a.time - b.time : a.finished ? -1 : b.finished ? 1 : b.progress - a.progress));
	race.order.forEach((kart, i) => {
		kart.rank = i + 1;
	});
}

function countLaps(race, kart) {
	const lap = Math.max(1, Math.floor(kart.progress / race.track.length) + 1);
	if (lap <= kart.lap || kart.finished) return;
	kart.lapTimes.push(race.time - kart.lapStart);
	kart.lapStart = race.time;
	kart.lap = lap;
	if (lap > LAPS) {
		kart.lap = LAPS;
		kart.finished = true;
		kart.time = race.time;
		rankField(race);
		race.emit('finish', { kart, place: kart.rank });
	} else race.emit('lap', { kart, lap });
	race.lapRanks.push({ kart, lap: lap - 1, rank: kart.rank });
}

function rumble(race, dt) {
	for (const slab of race.slabs) {
		if (slab.state !== INTACT) continue;
		const under = race.karts.filter((k) => distanceToZone(race.track, slab, k.s) === 0).length;
		if (under > 0 && loadSlab(slab, under * SLAB.rumble * dt, null)) race.emit('crack', { slab, by: slab.lastBy });
	}
}

function touchPads(race, kart) {
	for (const s of race.track.pads) {
		const past = lapDelta(race.track.length, s, kart.s);
		if (past > 0 && past < 5 && Math.abs(kart.d) < 2.4 && kart.boost < 0.5 && kart.path === -1) startBoost(race, kart, 0.8, 4, 0);
	}
}

function coastAfterFinish(race, kart, dt) {
	const input = steerRival(race, kart, kart.pilot, dt);
	input.gas = kart.speed < 22;
	input.use = false;
	input.drift = false;
	return input;
}

/** Advance the race by one fixed step. `playerInput` is {steer, gas, brake, drift, use}. */
export function stepRace(race, dt, playerInput) {
	if (race.phase === GRID) {
		const before = Math.ceil(race.countdown);
		race.countdown -= dt;
		if (race.countdown <= 0) {
			race.phase = RACING;
			race.emit('go', {});
		} else if (Math.ceil(race.countdown) !== before) race.emit('count', { left: Math.ceil(race.countdown) });
		return;
	}
	race.time += dt;
	for (const kart of race.karts) {
		kart.pace = paceFor(race, kart, DIFFICULTY[race.difficulty]);
		let input;
		if (kart.finished) input = coastAfterFinish(race, kart, dt);
		else if (kart.isPlayer && !race.autopilot) input = playerInput;
		else input = steerRival(race, kart, kart.pilot, dt);
		driveKart(race, kart, input, dt);
		if (input.use) useItem(race, kart);
		touchPads(race, kart);
		countLaps(race, kart);
	}
	bumpKarts(race);
	stepItems(race, dt);
	rumble(race, dt);
	stepSlabs(race, dt);
	rankField(race);
	for (const event of race.events) {
		if (event.type === 'crack') {
			if (event.by) event.by.stats.dropped += 1;
			race.log.push({ slab: event.slab, by: event.by, lap: race.leaderLap(), time: race.time });
		}
	}
	if (race.phase === RACING && race.player.finished) race.phase = DONE;
}

/** Events since the last call, for the camera, the sound and the screen. */
export function takeEvents(race) {
	const events = race.events;
	race.events = [];
	return events;
}
