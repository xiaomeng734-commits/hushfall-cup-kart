// How the rivals drive: a racing line, drifts through real bends, snow bridges once they are open, and a
// judgement about noise (a rival keeps quiet when the snow would land on itself).
import { LAPS, ROAD } from './config.js';
import { lapDelta, pointAt } from './track.js';
import { FALLEN, INTACT, distanceToZone, echoNow, forecastBurials, nextLoadedSlab } from './slabs.js';

export function createPilot(random) {
	return { lane: random.range(-1.6, 1.6), wobble: random.range(0, 6), think: random.range(0, 0.4), bridge: -1, decided: -1, input: { steer: 0, gas: true, brake: false, drift: false, use: false } };
}

function bendAhead(track, s, from, to) {
	const { samples, spacing } = track.road;
	let sum = 0;
	let count = 0;
	for (let a = from; a <= to; a += 6) {
		sum += samples[Math.floor((s + a + track.length) / spacing) % samples.length].bend;
		count += 1;
	}
	return sum / count;
}

/** The bridge this kart should aim for, or -1. Each driver decides once per slab per lap. */
function chooseBridge(race, kart, pilot) {
	for (const slab of race.slabs) {
		const { from, index } = slab.shape;
		const toEntry = lapDelta(race.track.length, kart.s, from);
		if (slab.state !== FALLEN || toEntry > 45 || toEntry < -14) continue;
		const token = index + kart.lap * 10;
		if (pilot.decided !== token) {
			pilot.decided = token;
			pilot.bridge = race.random.next() < (kart.isPlayer ? 1 : 0.62) ? index : -1;
		}
		return pilot.bridge;
	}
	return kart.path;
}

function targetLane(race, kart, pilot, look) {
	const { track } = race;
	const bend = bendAhead(track, kart.s, 10, 46);
	let lane = Math.max(-4.6, Math.min(4.6, bend * 210)) + pilot.lane;
	for (const slab of race.slabs) {
		const { zoneStart, zoneLength, outside } = slab.shape;
		const past = lapDelta(track.length, zoneStart, kart.s + look);
		if (slab.state !== INTACT && past > -26 && past < zoneLength) lane = -outside * 4.2 + pilot.lane * 0.5;
	}
	if (!kart.item && kart.itemRoll <= 0) {
		for (const s of track.crates) {
			const ahead = lapDelta(track.length, kart.s, s);
			if (ahead > 0 && ahead < 40) lane = [-4.8, -1.6, 1.6, 4.8].reduce((a, b) => (Math.abs(b - kart.d) < Math.abs(a - kart.d) ? b : a));
		}
	}
	for (const spike of race.icicles) {
		if (Math.hypot(spike.x - kart.x, spike.z - kart.z) < 20) lane += kart.d > 0 ? -2.4 : 2.4;
	}
	return Math.max(-ROAD.half + 0.8, Math.min(ROAD.half - 0.8, lane));
}

/** Is it worth making noise now? Yes when the slide would land on others and not on me. */
function noiseIsWise(race, kart) {
	const slab = nextLoadedSlab(race, kart.s, 150);
	if (!slab || slab.load < 58) return true;
	const caught = forecastBurials(race, slab);
	return !caught.includes(kart);
}

/** The patient plan: keep the horn all race, blow it at the last slab when the leaders are walking into it. */
function savedForTheFinish(race, kart, slab, caught) {
	const away = distanceToZone(race.track, slab, kart.s);
	return kart.lap === LAPS && slab.shape.index === race.slabs.length - 1 && away > 84 && away < 118 && caught.length > 0;
}

function decideItem(race, kart) {
	if (!kart.item) return false;
	const slab = nextLoadedSlab(race, kart.s);
	switch (kart.item) {
		case 'alphorn': {
			if (!slab) return false;
			const caught = forecastBurials(race, slab);
			if (kart.isPlayer && race.savesHorn) return savedForTheFinish(race, kart, slab, caught);
			return !caught.includes(kart) && caught.length > 0 && slab.load + 45 * echoNow(race) >= 100;
		}
		case 'rocket': return kart.rank > 1 && noiseIsWise(race, kart);
		case 'icicles': return race.karts.some((k) => k !== kart && lapDelta(race.track.length, k.s, kart.s) > 4 && lapDelta(race.track.length, k.s, kart.s) < 16);
		case 'plough': return kart.inSnow || race.random.next() < 0.1;
		default: return race.random.next() < 0.25;
	}
}

export function steerRival(race, kart, pilot, dt) {
	const { input } = pilot;
	const { track } = race;
	const look = 9 + Math.max(0, kart.speed) * 0.34;
	const bridge = chooseBridge(race, kart, pilot);
	let aim;
	if (bridge >= 0) {
		const { from, span, bridge: path, inside } = race.slabs[bridge].shape;
		const u = (lapDelta(track.length, from, kart.s) / span) * path.length;
		if (kart.path === bridge) aim = u + look > path.length ? pointAt(track.road, from + span + (u + look - path.length), inside * 4) : pointAt(path, u + look);
		else if (u + look < 0) aim = pointAt(track.road, kart.s + look, inside * 5.5);
		else aim = pointAt(path, Math.max(0, lapDelta(track.length, from, kart.s)) + look);
	} else aim = pointAt(track.road, kart.s + look, targetLane(race, kart, pilot, look));
	const wanted = Math.atan2(aim.x - kart.x, aim.z - kart.z);
	const off = Math.atan2(Math.sin(wanted - kart.heading), Math.cos(wanted - kart.heading));
	input.steer = Math.max(-1, Math.min(1, -off * 2.6));
	input.gas = true;
	input.brake = Math.abs(off) > 1.2 && kart.speed > 14;
	const bend = Math.abs(bendAhead(track, kart.s, 0, 26));
	const eager = kart.isPlayer && race.savesHorn ? 0.4 : 1;
	if (kart.drift === 0) input.drift = bend > 0.019 * eager && kart.speed > 24 && Math.abs(input.steer) > 0.3 * eager;
	else {
		const over = -off * kart.drift < -0.22;
		const ready = kart.tier >= 1 && bend < 0.014;
		const wise = kart.tier < 0 || noiseIsWise(race, kart) || race.random.next() < kart.driver.nerve * 0.02;
		input.drift = !(over || (ready && wise) || (kart.tier === 2 && wise));
	}
	pilot.think -= dt;
	input.use = false;
	if (pilot.think <= 0) {
		pilot.think = 0.35;
		input.use = decideItem(race, kart);
	}
	return input;
}

/** Rivals ease off when far ahead of the player and push when far behind, a little. */
export function paceFor(race, kart, difficulty) {
	if (kart.isPlayer) return race.playerPace;
	const gap = kart.progress - race.player.progress;
	const elastic = Math.max(-0.045, Math.min(0.05, -gap / 2600));
	return kart.driver.pace * difficulty + elastic;
}
