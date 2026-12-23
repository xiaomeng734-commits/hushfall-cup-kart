// Turns a course's control points into an evenly sampled road, and answers "where on the road is this?".
// Lateral distance `d` is positive to the right of the driving direction.
import { ROAD } from './config.js';

const SPACING = 2;

function catmull(a, b, c, d, t) {
	return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

/** Resample a dense polyline to even spacing and give each sample its tangent. */
function resample(dense, closed) {
	const lengths = [0];
	for (let i = 1; i < dense.length; i += 1) {
		lengths.push(lengths[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
	}
	const length = lengths[lengths.length - 1];
	const count = Math.round(length / SPACING);
	const samples = [];
	let j = 0;
	for (let i = 0; i < count + (closed ? 0 : 1); i += 1) {
		const want = (i / count) * length;
		while (j < lengths.length - 2 && lengths[j + 1] < want) j += 1;
		const t = (want - lengths[j]) / Math.max(1e-6, lengths[j + 1] - lengths[j]);
		const at = (axis) => dense[j][axis] + (dense[j + 1][axis] - dense[j][axis]) * t;
		samples.push({ x: at(0), z: at(1), y: at(2), key: at(3), tx: 0, tz: 0, bend: 0 });
	}
	const last = samples.length;
	const pick = (i) => (closed ? samples[(i + last) % last] : samples[Math.min(last - 1, Math.max(0, i))]);
	samples.forEach((p, i) => {
		const a = pick(i - 1);
		const b = pick(i + 1);
		const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
		p.tx = (b.x - a.x) / l;
		p.tz = (b.z - a.z) / l;
	});
	samples.forEach((p, i) => {
		const a = pick(i - 4);
		const b = pick(i + 4);
		p.bend = (a.tz * b.tx - a.tx * b.tz) / (8 * SPACING) * -1; // positive bends right
	});
	return { samples, length, spacing: length / count, closed };
}

export function pointAt(path, s, d = 0) {
	const n = path.samples.length;
	let f = s / path.spacing;
	f = path.closed ? ((f % n) + n) % n : Math.min(n - 1.001, Math.max(0, f));
	const i = Math.floor(f);
	const t = f - i;
	const a = path.samples[i];
	const b = path.samples[path.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
	const tx = a.tx + (b.tx - a.tx) * t;
	const tz = a.tz + (b.tz - a.tz) * t;
	return { x: a.x + (b.x - a.x) * t - tz * d, z: a.z + (b.z - a.z) * t + tx * d, y: a.y + (b.y - a.y) * t, tx, tz, bend: a.bend, heading: Math.atan2(tx, tz) };
}

/** Nearest place on a path: {s, d, y}. With a hint `s`, only the neighbourhood is searched. */
export function project(path, x, z, hint = null) {
	const { samples, spacing, closed } = path;
	const n = samples.length;
	let best = 0;
	let bestDistance = Infinity;
	const consider = (i) => {
		const p = samples[i];
		const distance = (p.x - x) ** 2 + (p.z - z) ** 2;
		if (distance < bestDistance) {
			bestDistance = distance;
			best = i;
		}
	};
	if (hint === null) for (let i = 0; i < n; i += 1) consider(i);
	else {
		const centre = Math.round(hint / spacing);
		for (let k = -14; k <= 14; k += 1) {
			const i = centre + k;
			if (closed) consider(((i % n) + n) % n);
			else if (i >= 0 && i < n) consider(i);
		}
	}
	const p = samples[best];
	const along = (x - p.x) * p.tx + (z - p.z) * p.tz;
	const d = -(x - p.x) * p.tz + (z - p.z) * p.tx;
	let s = best * spacing + along;
	if (closed) s = ((s % path.length) + path.length) % path.length;
	return { s, d, y: p.y, end: !closed && (s < 0 || s > path.length) };
}

/** Signed shortest way round the lap from a to b. */
export function lapDelta(length, a, b) {
	let delta = (b - a) % length;
	if (delta > length / 2) delta -= length;
	if (delta < -length / 2) delta += length;
	return delta;
}

function buildRoad(course) {
	const points = course.points;
	const n = points.length;
	const dense = [];
	for (let i = 0; i <= n * 24; i += 1) {
		const k = Math.floor(i / 24);
		const t = (i % 24) / 24;
		const p = [-1, 0, 1, 2].map((o) => points[(k + o + n) % n]);
		dense.push([0, 1, 2].map((axis) => catmull(p[0][axis], p[1][axis], p[2][axis], p[3][axis], t)).concat(i / 24));
	}
	return resample(dense, true);
}

/** The snow bridge that cuts inside a slab's bend: a smooth curve leaving and rejoining the road. */
function buildBridge(road, from, to, inside) {
	const a = pointAt(road, from, inside * 4);
	const b = pointAt(road, to, inside * 4);
	const reach = Math.hypot(b.x - a.x, b.z - a.z) * 0.75;
	const dense = [];
	for (let i = 0; i <= 60; i += 1) {
		const t = i / 60;
		const h = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, -2 * t ** 3 + 3 * t * t, t ** 3 - t * t];
		dense.push([
			h[0] * a.x + h[1] * a.tx * reach + h[2] * b.x + h[3] * b.tx * reach,
			h[0] * a.z + h[1] * a.tz * reach + h[2] * b.z + h[3] * b.tz * reach,
			a.y + (b.y - a.y) * (t * t * (3 - 2 * t)),
			t,
		]);
	}
	return resample(dense, false);
}

export function buildTrack(course) {
	const road = buildRoad(course);
	const distanceOf = (key) => {
		const n = course.points.length;
		const wanted = ((key % n) + n) % n;
		let index = road.samples.findIndex((p) => p.key >= wanted);
		if (index < 0) index = 0;
		return index * road.spacing;
	};
	const slabs = course.slabs.map((slab, index) => {
		const from = distanceOf(slab.from);
		const to = distanceOf(slab.to);
		const span = (to - from + road.length) % road.length;
		let turn = 0;
		for (let s = 0; s < span; s += 4) turn += pointAt(road, from + s).bend;
		const inside = Math.sign(turn) || 1;
		const bridge = buildBridge(road, from, from + span, inside);
		return {
			index,
			name: slab.name,
			bridgeName: slab.bridge,
			startLoad: slab.load ?? 22,
			from,
			span,
			inside,
			outside: -inside,
			zoneStart: from + span * (slab.zoneAt ?? 0.36),
			zoneLength: Math.min(64, span * 0.34),
			bridge,
			saves: (span - bridge.length) / 37,
		};
	});
	return {
		course,
		road,
		length: road.length,
		start: distanceOf(course.startAt),
		slabs,
		crates: course.crates.map(distanceOf),
		pads: course.pads.map(distanceOf),
		half: ROAD.half,
	};
}
