// How a kart drives: steering, drifting, boosting, the road's edges, and choosing between road and snow bridge.
import { BOOST_FACTOR, DRIFT_TIERS, DRIVE, ROAD, SAFE_SECONDS, SPIN_SECONDS } from './config.js';
import { lapDelta, pointAt, project } from './track.js';
import { FALLEN, hearNoise, snowBankAt } from './slabs.js';

export function createKart(driver, index, isPlayer) {
	return {
		driver, index, isPlayer,
		x: 0, y: 0, z: 0, heading: 0, course: 0, speed: 0, steer: 0,
		s: 0, d: 0, path: -1, progress: 0,
		drift: 0, charge: 0, tier: -1, boost: 0, boostTier: 0,
		spin: 0, safe: 0, parka: 0, plough: 0, lift: 0, inSnow: false,
		item: null, itemRoll: 0,
		rank: index + 1, lap: 1, finished: false, time: 0, lapTimes: [], lapStart: 0,
		stats: { buried: 0, spins: 0, dropped: 0, caught: 0, bridges: 0, drifts: 0, noise: 0 },
	};
}

export function placeOnGrid(track, kart, slot) {
	const back = 3.6 + slot * 3.5;
	const side = slot % 2 === 0 ? -2.9 : 2.9;
	const s = (track.start - back + track.length) % track.length;
	const p = pointAt(track.road, s, side);
	Object.assign(kart, { x: p.x, z: p.z, y: p.y, heading: p.heading, course: p.heading, s, d: side, progress: -back, rank: slot + 1 });
}

/** Spin a kart exactly once. A parka soaks up the hit instead. Returns true when it spun. */
export function spinOnce(race, kart, seconds = SPIN_SECONDS, keep = 0.35) {
	if (kart.spin > 0 || kart.safe > 0 || kart.lift > 0 || kart.finished) return false;
	if (kart.parka > 0) {
		kart.parka = 0;
		kart.safe = 0.8;
		race.emit('parkaSaved', { kart });
		return false;
	}
	kart.spin = seconds;
	kart.spinTotal = seconds;
	kart.speed *= keep;
	kart.drift = 0;
	kart.charge = 0;
	kart.tier = -1;
	kart.boost = 0;
	kart.stats.spins += 1;
	return true;
}

export function startBoost(race, kart, seconds, loud, tier = 0) {
	kart.boost = Math.max(kart.boost, seconds);
	kart.boostTier = tier;
	if (loud > 0) {
		hearNoise(race, kart.s, loud, kart);
		kart.stats.noise += loud;
	}
	race.emit('boost', { kart, loud, tier });
}

function updateDrift(race, kart, input, dt) {
	if (kart.drift === 0) {
		if (input.drift && Math.abs(kart.steer) > 0.25 && kart.speed > 15) {
			kart.drift = Math.sign(kart.steer);
			kart.charge = 0;
			kart.tier = -1;
		}
		return;
	}
	if (!input.drift || kart.speed < 11) {
		if (kart.tier >= 0) {
			const tier = DRIFT_TIERS[kart.tier];
			kart.stats.drifts += 1;
			startBoost(race, kart, tier.boost, tier.loud, kart.tier);
		}
		kart.drift = 0;
		kart.charge = 0;
		kart.tier = -1;
		return;
	}
	kart.charge += dt * (0.75 + 0.45 * Math.max(0, kart.steer * kart.drift));
	const tier = DRIFT_TIERS.reduce((found, t, i) => (kart.charge >= t.hold ? i : found), -1);
	if (tier > kart.tier) {
		kart.tier = tier;
		race.emit('driftTier', { kart, tier });
	}
}

function topSpeed(race, kart, offRoad) {
	let top = DRIVE.topSpeed * kart.pace;
	if (kart.boost > 0) top *= BOOST_FACTOR;
	if (kart.lift > 0) return DRIVE.topSpeed * 1.5;
	if (kart.plough > 0) return top * 1.06;
	if (kart.inSnow) top *= kart.boost > 0 ? 0.8 : DRIVE.inSnow;
	else if (offRoad) top *= DRIVE.offRoad;
	return top;
}

/** Keep the kart inside the road, or on an open snow bridge, and update s, d, y and progress. */
function holdToRoad(race, kart) {
	const { track } = race;
	const main = project(track.road, kart.x, kart.z, kart.path === -1 ? kart.s : null);
	const wall = ROAD.wall;
	let at = { s: main.s, d: main.d, y: main.y };
	let limit = wall;
	let path = -1;
	for (const slab of race.slabs) {
		if (slab.state !== FALLEN) continue;
		const { bridge, from, span, index } = slab.shape;
		const past = lapDelta(track.length, from, kart.s);
		if (past < -20 || past > span + 20) continue;
		if (kart.path === -1 && Math.abs(main.d) < wall * 0.7) continue;
		const on = project(bridge, kart.x, kart.z);
		if (on.end || Math.abs(on.d) > ROAD.bridgeHalf + (kart.path === index ? 4 : 0)) continue;
		const offMain = Math.abs(main.d) > wall * 0.82;
		if (kart.path === index ? (Math.abs(main.d) > wall * 0.7 || (on.s > 12 && on.s < bridge.length - 12)) : offMain) {
			path = index;
			limit = ROAD.bridgeHalf;
			at = { s: (from + (on.s / bridge.length) * span) % track.length, d: on.d, y: on.y, u: on.s };
		}
	}
	if (path !== kart.path && path >= 0) {
		kart.stats.bridges += 1;
		race.emit('bridge', { kart, slab: race.slabs[path] });
	}
	kart.path = path;
	if (Math.abs(at.d) > limit) {
		const over = Math.abs(at.d) - limit;
		const side = Math.sign(at.d);
		const line = path === -1 ? pointAt(track.road, at.s) : pointAt(race.slabs[path].shape.bridge, at.u);
		kart.x += line.tz * side * over;
		kart.z -= line.tx * side * over;
		const off = Math.sin(kart.course - line.heading) * -side;
		if (off > 0) {
			if (off > 0.35 && kart.speed > 16) race.emit('scrape', { kart });
			kart.speed *= 1 - Math.min(0.5, off * 0.35);
			kart.course += off * side * 0.9;
			kart.heading += off * side * 0.5;
		}
		at.d = side * limit;
	}
	kart.progress += lapDelta(track.length, kart.s, at.s);
	kart.s = at.s;
	kart.d = at.d;
	kart.y += (at.y - kart.y) * 0.35;
}

export function driveKart(race, kart, input, dt) {
	for (const key of ['safe', 'boost', 'parka', 'plough', 'lift']) kart[key] = Math.max(0, kart[key] - dt);
	if (kart.spin > 0) {
		kart.spin = Math.max(0, kart.spin - dt);
		kart.speed *= 1 - 1.4 * dt;
		if (kart.spin === 0) kart.safe = SAFE_SECONDS;
	} else {
		kart.steer += Math.max(-dt * 7, Math.min(dt * 7, input.steer - kart.steer));
		updateDrift(race, kart, input, dt);
		const grip = Math.min(1, kart.speed / 11);
		const turn = kart.drift === 0
			? kart.steer * DRIVE.turnRate
			: kart.drift * (0.72 + 0.62 * kart.steer * kart.drift) * DRIVE.driftTurn;
		kart.heading -= turn * grip * dt * (kart.speed < 0 ? -1 : 1);
		const bank = snowBankAt(race, kart.s, kart.d);
		kart.inSnow = kart.path === -1 && bank !== null && kart.plough === 0 && kart.lift === 0;
		const offRoad = kart.path === -1 && Math.abs(kart.d) > ROAD.half;
		const top = topSpeed(race, kart, offRoad);
		const scrub = kart.drift === 0 ? Math.max(0, Math.abs(kart.steer) - 0.55) * 7 : 1.2;
		if (input.brake) kart.speed = Math.max(-DRIVE.reverse, kart.speed - DRIVE.brake * dt);
		else if (input.gas && kart.speed < top) kart.speed = Math.min(top, kart.speed + (DRIVE.accel * (kart.boost > 0 || kart.lift > 0 ? 2.6 : 1.25 - kart.speed / 60) - scrub) * dt);
		else if (!input.gas) kart.speed -= Math.sign(kart.speed) * Math.min(Math.abs(kart.speed), 9 * dt);
		if (kart.speed > top) kart.speed = Math.max(top, kart.speed - (kart.inSnow ? 34 : 15) * dt);
	}
	let slip = kart.heading - kart.course;
	slip = Math.atan2(Math.sin(slip), Math.cos(slip));
	kart.course += slip * Math.min(1, dt * (kart.drift ? 4.2 : 9));
	kart.x += Math.sin(kart.course) * kart.speed * dt;
	kart.z += Math.cos(kart.course) * kart.speed * dt;
	holdToRoad(race, kart);
}

/** Karts are round and solid to each other; a plough shoves whoever it meets. */
export function bumpKarts(race) {
	const { karts } = race;
	for (let i = 0; i < karts.length; i += 1) {
		for (let j = i + 1; j < karts.length; j += 1) {
			const a = karts[i];
			const b = karts[j];
			const dx = b.x - a.x;
			const dz = b.z - a.z;
			const gap = Math.hypot(dx, dz);
			if (gap > 2.7 || gap < 1e-4) continue;
			const push = (2.7 - gap) / 2 / gap;
			a.x -= dx * push;
			a.z -= dz * push;
			b.x += dx * push;
			b.z += dz * push;
			if (a.plough > 0 && b.plough === 0) spinOnce(race, b);
			if (b.plough > 0 && a.plough === 0) spinOnce(race, a);
			if (a.isPlayer || b.isPlayer) race.emit('bump', { kart: a, other: b });
		}
	}
}
