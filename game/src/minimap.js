// The course map: road, slabs coloured by load, bridges dashed while shut and solid blue once open, karts as dots.
import { pointAt } from './track.js';
import { FALLEN, INTACT } from './slabs.js';

export function fitCourse(track, width, height, margin) {
	const xs = track.road.samples.map((p) => p.x);
	const zs = track.road.samples.map((p) => p.z);
	const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
	const scale = Math.min((width - margin * 2) / (x1 - x0), (height - margin * 2) / (z1 - z0));
	const ox = (width - (x1 - x0) * scale) / 2;
	const oz = (height - (z1 - z0) * scale) / 2;
	return (p) => [width - ox - (p.x - x0) * scale, height - oz - (p.z - z0) * scale];
}

function strokePath(g, path, to, from = 0, length = path.length) {
	g.beginPath();
	for (let s = 0; s <= length; s += 5) {
		const [x, y] = to(pointAt(path, from + s));
		if (s === 0) g.moveTo(x, y);
		else g.lineTo(x, y);
	}
	g.stroke();
}

function slabColor(slab) {
	if (slab.state === FALLEN) return '#dff3ff';
	if (slab.state !== INTACT) return '#ff2e3f';
	return slab.load >= 85 ? '#ff2e3f' : slab.load >= 60 ? '#ff9417' : '#ffd23e';
}

export function drawCourse(g, track, slabs, to, weight = 1) {
	g.lineCap = 'round';
	g.lineJoin = 'round';
	slabs.forEach((slab) => {
		g.setLineDash(slab.state === FALLEN ? [] : [3 * weight, 9 * weight]);
		g.strokeStyle = slab.state === FALLEN ? '#18c3ff' : 'rgba(255,255,255,.5)';
		g.lineWidth = (slab.state === FALLEN ? 8 : 4) * weight;
		strokePath(g, slab.shape.bridge, to);
	});
	g.setLineDash([]);
	g.strokeStyle = '#0b1230';
	g.lineWidth = 18 * weight;
	strokePath(g, track.road, to);
	g.strokeStyle = '#ffffff';
	g.lineWidth = 10 * weight;
	strokePath(g, track.road, to);
	slabs.forEach((slab) => {
		g.strokeStyle = slabColor(slab);
		g.lineWidth = 13 * weight;
		strokePath(g, track.road, to, slab.shape.zoneStart, slab.shape.zoneLength);
	});
	const a = to(pointAt(track.road, track.start, -13));
	const b = to(pointAt(track.road, track.start, 13));
	g.strokeStyle = '#e0202c';
	g.lineWidth = 6 * weight;
	g.beginPath();
	g.moveTo(...a);
	g.lineTo(...b);
	g.stroke();
}

export function drawMinimap(g, race) {
	const { width, height } = g.canvas;
	g.clearRect(0, 0, width, height);
	const to = fitCourse(race.track, width, height, 26);
	drawCourse(g, race.track, race.slabs, to);
	[...race.order].reverse().forEach((kart) => {
		const [x, y] = to(kart);
		g.beginPath();
		g.arc(x, y, kart.isPlayer ? 13 : 8.5, 0, 7);
		g.fillStyle = kart.driver.body;
		g.fill();
		g.lineWidth = kart.isPlayer ? 5 : 3;
		g.strokeStyle = kart.isPlayer ? '#ffffff' : '#0b1230';
		g.stroke();
	});
}
