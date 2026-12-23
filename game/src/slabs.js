// The rule the whole cup turns on: noise loads the snow slabs, and a slab at 100 dB comes down. The slide
// buries whoever is under it, leaves a bank over the outside lane, and fills the crevasse on the inside,
// which opens a snow bridge: a shortcut for the rest of the race.
import { FINAL_LAP_ECHO, LAPS, ROAD, SLAB } from './config.js';
import { lapDelta } from './track.js';

export const INTACT = 'intact';
export const CRACKING = 'cracking';
export const SLIDING = 'sliding';
export const FALLEN = 'fallen';

export function createSlabs(track, random) {
	return track.slabs.map((shape) => ({
		shape,
		state: INTACT,
		load: Math.round(shape.startLoad + random.range(-8, 8)),
		timer: 0,
		lastBy: null,
		reached: [], buried: [],
		fellAt: 0,
		fellLap: 0,
	}));
}

/** Metres along the road from `s` to the slab's zone: 0 inside it, positive when it is still ahead. */
export function distanceToZone(track, slab, s) {
	const ahead = (slab.shape.zoneStart - s + track.length * 2) % track.length;
	const past = (s - slab.shape.zoneStart + track.length * 2) % track.length;
	if (past <= slab.shape.zoneLength) return 0;
	return ahead < track.length - ahead + slab.shape.zoneLength ? ahead : -(past - slab.shape.zoneLength);
}

/** Add decibels to one slab; at the breaking load it starts to crack. Returns true when this noise broke it. */
export function loadSlab(slab, decibels, by) {
	if (slab.state !== INTACT) return false;
	slab.load = Math.min(SLAB.breakAt, slab.load + decibels);
	if (by && decibels >= 5) slab.lastBy = by;
	if (slab.load < SLAB.breakAt) return false;
	slab.state = CRACKING;
	slab.timer = SLAB.warn;
	return true;
}

/** How much louder the valley is right now: the leader's final lap wakes the echo. */
export function echoNow(race) {
	return race.leaderLap() === LAPS ? FINAL_LAP_ECHO : 1;
}

/** A noise at road position `s`: every slab within hearing takes it, the near ones hardest. */
export function hearNoise(race, s, decibels, by) {
	for (const slab of race.slabs) {
		const distance = Math.abs(distanceToZone(race.track, slab, s));
		if (distance > SLAB.hearing) continue;
		const heard = decibels * echoNow(race) * (1 - 0.6 * (distance / SLAB.hearing));
		if (loadSlab(slab, heard, by)) race.emit('crack', { slab, by });
	}
}

/** The next slab ahead that can still fall, within `reach` metres (or the one overhead). */
export function nextLoadedSlab(race, s, reach = 420) {
	let best = null;
	let bestDistance = reach;
	for (const slab of race.slabs) {
		if (slab.state !== INTACT) continue;
		const distance = distanceToZone(race.track, slab, s);
		if (distance >= 0 && distance < bestDistance) {
			best = slab;
			bestDistance = distance;
		}
	}
	return best;
}

/** Who would be under the slab if it broke now: each kart's place when the snow reaches the road. */
export function forecastBurials(race, slab) {
	const arrives = SLAB.warn + SLAB.slide * 0.35;
	return race.karts.filter((kart) => {
		if (kart.finished || (kart.path === slab.shape.index && slab.state === FALLEN)) return false;
		const { zoneStart, zoneLength } = slab.shape;
		const at = lapDelta(race.track.length, zoneStart, kart.s + kart.speed * arrives);
		return at > -4 && at < zoneLength + 4;
	});
}

/** The race against a slab already on the move: seconds until `kart` is out the far side, until the snow is on the
 * road, and until it has settled and the bridge is open. */
export function raceTheSlide(race, slab, kart) {
	const wait = slab.state === CRACKING ? SLAB.slide : 0;
	const { zoneStart, zoneLength } = slab.shape;
	return {
		out: Math.max(0, lapDelta(race.track.length, kart.s, zoneStart + zoneLength)) / Math.max(8, kart.speed),
		lands: Math.max(0, slab.timer + wait - SLAB.slide * 0.6),
		settles: slab.timer + wait,
	};
}

/** How far across the road the moving snow front is, from the outside wall (0) to the inside wall (1). */
export function slideFront(slab) {
	return slab.state === SLIDING ? Math.min(1, (1 - slab.timer / SLAB.slide) * 1.25) : 0;
}

/** True where a fallen slab's bank covers the road: its outside lane. */
export function snowBankAt(race, s, d) {
	for (const slab of race.slabs) {
		if (slab.state !== FALLEN) continue;
		const past = lapDelta(race.track.length, slab.shape.zoneStart, s);
		if (past > 0 && past < slab.shape.zoneLength && d * slab.shape.outside > 0.6) return slab;
	}
	return null;
}

export function stepSlabs(race, dt) {
	for (const slab of race.slabs) {
		if (slab.state === CRACKING) {
			slab.timer -= dt;
			if (slab.timer <= 0) {
				slab.state = SLIDING;
				slab.timer = SLAB.slide;
				race.emit('slide', { slab });
			}
		} else if (slab.state === SLIDING) {
			slab.timer -= dt;
			const front = slab.shape.outside * ROAD.wall * (1 - 2 * slideFront(slab));
			for (const kart of race.karts) {
				const past = lapDelta(race.track.length, slab.shape.zoneStart, kart.s);
				const underIt = kart.path === -1 && past > -2 && past < slab.shape.zoneLength + 2;
				const reached = (kart.d - front) * slab.shape.outside >= 0;
				if (underIt && reached && !slab.reached.includes(kart)) race.bury(kart, slab);
			}
			if (slab.timer <= 0) {
				slab.state = FALLEN;
				slab.fellAt = race.time;
				slab.fellLap = race.leaderLap();
				race.emit('settled', { slab });
			}
		}
	}
}
