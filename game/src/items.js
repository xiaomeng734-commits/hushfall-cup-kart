// The seven things a supply crate can hold. Each one states how loud it is, because noise is the real cost:
// the best attacks also load the snow over whoever is ahead.
import { CRATE_RESPAWN, ROAD } from './config.js';
import { echoNow, hearNoise, loadSlab, nextLoadedSlab } from './slabs.js';
import { lapDelta, pointAt } from './track.js';
import { spinOnce, startBoost } from './kart.js';

export const ITEMS = {
	alphorn: { name: 'Alphorn', loud: 45, does: 'Loads the next slab ahead' },
	rocket: { name: 'Firework', loud: 22, does: 'Chases the kart ahead' },
	icicles: { name: 'Icicles', loud: 0, does: 'Dropped behind you' },
	thermos: { name: 'Thermos', loud: 0, does: 'A silent boost' },
	parka: { name: 'Parka', loud: 0, does: 'Shrugs off one hit or slide' },
	plough: { name: 'Snowplough', loud: 14, does: 'Drives through snow and karts' },
	skilift: { name: 'Ski Lift', loud: 0, does: 'Hauls you up the field' },
};

/** Odds by place: leaders draw defence, the back of the field draws comebacks. */
const ODDS = {
	front: { icicles: 5, parka: 4, thermos: 3 },
	middle: { alphorn: 4, rocket: 4, thermos: 3, parka: 2, plough: 2 },
	back: { alphorn: 5, skilift: 3, plough: 3, rocket: 3, thermos: 2 },
};

function drawItem(random, rank) {
	const odds = rank <= 2 ? ODDS.front : rank <= 5 ? ODDS.middle : ODDS.back;
	const total = Object.values(odds).reduce((a, b) => a + b, 0);
	let roll = random.next() * total;
	for (const [id, weight] of Object.entries(odds)) {
		roll -= weight;
		if (roll <= 0) return id;
	}
	return 'thermos';
}

export function createCrates(track) {
	return track.crates.flatMap((s) => [-4.8, -1.6, 1.6, 4.8].map((d) => ({ ...pointAt(track.road, s, d), s, d, wait: 0 })));
}

export function useItem(race, kart) {
	const id = kart.item;
	if (!id || kart.spin > 0 || kart.finished) return;
	kart.item = null;
	const { loud } = ITEMS[id];
	race.emit('item', { kart, id });
	if (id === 'alphorn') {
		const slab = nextLoadedSlab(race, kart.s);
		if (slab && loadSlab(slab, loud * echoNow(race), kart)) race.emit('crack', { slab, by: kart });
		kart.stats.noise += loud;
		race.emit('horn', { kart, slab });
	} else if (id === 'rocket') {
		race.rockets.push({ owner: kart, s: kart.s, d: kart.d, path: kart.path, x: kart.x, y: kart.y, z: kart.z, life: 5 });
		kart.stats.noise += loud;
	} else if (id === 'icicles') {
		for (const side of [-1.7, 0, 1.7]) {
			const p = pointAt(race.track.road, kart.s - 5 - Math.abs(side), kart.d + side);
			race.icicles.push({ owner: kart, x: p.x, y: p.y, z: p.z, life: 40, arm: 0.4 });
		}
	} else if (id === 'thermos') startBoost(race, kart, 1.7, 0, 0);
	else if (id === 'parka') kart.parka = 14;
	else if (id === 'plough') {
		kart.plough = 5;
		hearNoise(race, kart.s, loud, kart);
		kart.stats.noise += loud;
	} else if (id === 'skilift') {
		kart.lift = 3.4;
		kart.drift = 0;
	}
}

function stepCrates(race, dt) {
	for (const crate of race.crates) {
		if (crate.wait > 0) {
			crate.wait -= dt;
			continue;
		}
		for (const kart of race.karts) {
			if ((kart.x - crate.x) ** 2 + (kart.z - crate.z) ** 2 > 4.6) continue;
			crate.wait = CRATE_RESPAWN;
			race.emit('crate', { kart, crate });
			if (!kart.item && kart.itemRoll <= 0) {
				kart.itemRoll = 0.8;
				kart.nextItem = drawItem(race.random, kart.rank);
			}
			break;
		}
	}
	for (const kart of race.karts) {
		if (kart.itemRoll <= 0) continue;
		kart.itemRoll -= dt;
		if (kart.itemRoll <= 0) {
			kart.item = kart.nextItem;
			race.emit('itemReady', { kart, id: kart.item });
		}
	}
}

function stepRockets(race, dt) {
	for (const rocket of race.rockets) {
		rocket.life -= dt;
		const target = race.karts
			.filter((k) => k !== rocket.owner && !k.finished && lapDelta(race.track.length, rocket.s, k.s) > -3)
			.sort((a, b) => lapDelta(race.track.length, rocket.s, a.s) - lapDelta(race.track.length, rocket.s, b.s))[0];
		rocket.s = (rocket.s + 62 * dt) % race.track.length;
		if (target) rocket.d += Math.max(-9 * dt, Math.min(9 * dt, target.d - rocket.d));
		rocket.d = Math.max(-ROAD.half, Math.min(ROAD.half, rocket.d));
		const p = pointAt(race.track.road, rocket.s, rocket.d);
		Object.assign(rocket, { x: p.x, y: p.y, z: p.z, heading: p.heading });
		if (target && Math.hypot(target.x - rocket.x, target.z - rocket.z) < 3.2) {
			rocket.life = 0;
			hearNoise(race, rocket.s, ITEMS.rocket.loud, rocket.owner);
			if (spinOnce(race, target)) race.emit('hit', { kart: target, by: rocket.owner, with: 'rocket' });
			race.emit('bang', { x: rocket.x, y: rocket.y, z: rocket.z });
		}
	}
	race.rockets = race.rockets.filter((r) => r.life > 0);
}

function stepIcicles(race, dt) {
	for (const spike of race.icicles) {
		spike.life -= dt;
		spike.arm -= dt;
		if (spike.arm > 0) continue;
		for (const kart of race.karts) {
			if ((kart.x - spike.x) ** 2 + (kart.z - spike.z) ** 2 > 3) continue;
			spike.life = 0;
			if (kart.plough <= 0 && spinOnce(race, kart)) race.emit('hit', { kart, by: spike.owner, with: 'icicles' });
			break;
		}
	}
	race.icicles = race.icicles.filter((i) => i.life > 0);
}

export function stepItems(race, dt) {
	stepCrates(race, dt);
	stepRockets(race, dt);
	stepIcicles(race, dt);
}
