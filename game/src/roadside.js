// Everything fixed beside and on the road: tarmac, kerbs, the finish arch, boost pads, pines, chalets,
// bunting and the crowd.
import { BoxGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, SphereGeometry } from '../vendor/three.module.min.js';
import { ROAD } from './config.js';
import { artTexture } from './art.js';
import { lapDelta, pointAt } from './track.js';
import { dyed, mergeParts, noise2, paintTexture, place, plain, ribbon } from './shapes.js';

function tarmacTexture(color) {
	return paintTexture(512, 1024, (g, w, h) => {
		g.fillStyle = color;
		g.fillRect(0, 0, w, h);
		for (let i = 0; i < 5200; i += 1) {
			g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,20,.09)';
			g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 9);
		}
		for (const x of [0.22, 0.36, 0.63, 0.77]) {
			const lane = g.createLinearGradient((x - 0.05) * w, 0, (x + 0.05) * w, 0);
			lane.addColorStop(0, 'rgba(10,12,30,0)');
			lane.addColorStop(0.5, 'rgba(10,12,30,.3)');
			lane.addColorStop(1, 'rgba(10,12,30,0)');
			g.fillStyle = lane;
			g.fillRect((x - 0.05) * w, 0, 0.1 * w, h);
		}
		g.fillStyle = 'rgba(255,255,255,.8)';
		g.fillRect(w / 2 - 5, h * 0.08, 10, h * 0.32);
		g.fillRect(w / 2 - 5, h * 0.58, 10, h * 0.32);
	}, true);
}

function buildTarmac(track) {
	const group = new Group();
	const { road, length } = track;
	const look = track.course.look;
	const tarmac = new Mesh(
		ribbon(road, 0, length, [[-ROAD.half, 0.06], [0, 0.1], [ROAD.half, 0.06]], { tile: 26 }),
		new MeshStandardMaterial({ map: tarmacTexture(look.road), roughness: 0.62, envMapIntensity: 0.7 }),
	);
	tarmac.receiveShadow = true;
	group.add(tarmac);
	const orange = new Color('#ff6a1f');
	const white = new Color('#ffffff');
	const kerbMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, flatShading: true });
	for (const side of [-1, 1]) {
		const shade = (s) => (Math.floor(s / 3.99) % 2 ? orange : white).toArray();
		const kerb = new Mesh(ribbon(road, 0, length, [[side * ROAD.half, 0.1], [side * (ROAD.half + 0.55), 0.3], [side * (ROAD.half + 1.1), 0.05]], { step: 1, shade }), kerbMaterial);
		kerb.receiveShadow = true;
		group.add(kerb);
	}
	return group;
}

function buildFinishArch(track) {
	const group = new Group();
	const line = new Mesh(
		ribbon(track.road, track.start - 1.6, 3.2, [[-ROAD.half, 0.13], [ROAD.half, 0.13]], { step: 1.6, tile: 3.2 }),
		new MeshStandardMaterial({ map: artTexture('checks'), roughness: 0.6 }),
	);
	line.receiveShadow = true;
	group.add(line);
	const p = pointAt(track.road, track.start);
	const arch = new Group();
	arch.position.set(p.x, p.y, p.z);
	arch.rotation.y = p.heading;
	const timber = plain('#7c3f1d', 0.75);
	for (const side of [-1, 1]) {
		const post = new Mesh(new CylinderGeometry(0.42, 0.55, 8.6, 10), timber);
		post.position.set(side * (ROAD.half + 2), 4.2, 0);
		const cap = new Mesh(new SphereGeometry(0.8, 14, 10), plain('#ffffff', 0.9));
		cap.position.set(side * (ROAD.half + 2), 8.7, 0);
		arch.add(post, cap);
	}
	const banner = artTexture('finish-banner');
	const face = new MeshStandardMaterial({ map: banner, roughness: 0.6, emissive: '#ffffff', emissiveMap: banner, emissiveIntensity: 0.6 });
	const red = new MeshStandardMaterial({ color: '#d81f2a' });
	const board = new Mesh(new BoxGeometry(ROAD.half * 2 + 4.6, 2.9, 0.5), [red, red, red, red, face, face]);
	board.position.y = 6.5;
	const drift = new Mesh(new CapsuleGeometry(0.38, ROAD.half * 2 + 4, 6, 12), plain('#ffffff', 0.9));
	drift.rotation.z = Math.PI / 2;
	drift.position.y = 8.05;
	arch.add(board, drift);
	arch.traverse((o) => { o.castShadow = true; });
	group.add(arch);
	return group;
}

function buildPads(track) {
	const texture = artTexture('boost-pad');
	const group = new Group();
	const material = new MeshStandardMaterial({ map: texture, emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: 0.9 });
	for (const s of track.pads) group.add(new Mesh(ribbon(track.road, s, 5, [[-2.2, 0.16], [2.2, 0.16]], { step: 1, tile: 5 }), material));
	return group;
}

function pineGeometry() {
	const parts = [[new CylinderGeometry(0.28, 0.4, 1.8, 6), '#5b3a26', place(0, 0.7, 0)]];
	[[2.3, 2.9, 2.5], [1.8, 2.5, 4.2], [1.15, 2.2, 5.8]].forEach(([r, h, y]) => {
		parts.push([new ConeGeometry(r, h, 9), '#1d5a4c', place(0, y, 0)]);
		parts.push([new ConeGeometry(r * 0.86, h * 0.74, 9), '#f4f9ff', place(0.05, y + h * 0.17, 0.04)]);
	});
	return mergeParts(parts);
}

function chaletGeometry() {
	const roof = new CylinderGeometry(0.01, 5.6, 3.6, 4, 1);
	return mergeParts([
		[new BoxGeometry(6.4, 3.4, 5.4), '#8b4a26', place(0, 1.7, 0)],
		[new BoxGeometry(6.6, 0.9, 5.6), '#d9c9b4', place(0, 0.4, 0)],
		[roof, '#5a2c18', place(0, 5.0, 0, 0, Math.PI / 4)],
		[roof, '#ffffff', place(0, 5.35, 0, 0, Math.PI / 4, 0, 1.03, 0.92, 1.03)],
		[new BoxGeometry(0.9, 2.2, 0.9), '#7d6a62', place(1.7, 5.6, 0.6)],
	]);
}

/** Pines, chalets with lit windows and a waving crowd, kept clear of roads, slabs and crevasses. */
function plantScenery(track, terrain, random) {
	const group = new Group();
	const dummy = new Object3D();
	const clear = (x, z, margin) => {
		const at = terrain.nearestRoad(x, z);
		if (at.distance < margin) return false;
		const inFace = track.slabs.some((slab) => at.side === slab.outside && at.distance < 75
			&& Math.abs(lapDelta(track.length, slab.zoneStart + slab.zoneLength / 2, at.s)) < slab.zoneLength / 2 + 16);
		const inGap = track.slabs.some((slab) => slab.bridge.samples.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 17 ** 2));
		return !inFace && !inGap;
	};
	const pines = new InstancedMesh(pineGeometry(), dyed(0.9), 900);
	let planted = 0;
	for (let tries = 0; tries < 9000 && planted < 900; tries += 1) {
		const x = random.range(-330, 330);
		const z = random.range(-320, 330);
		if (noise2(x / 34 + 5, z / 34) < 0.45 || !clear(x, z, 14)) continue;
		dummy.position.set(x, terrain.heightAt(x, z) - 0.3, z);
		dummy.rotation.set(0, random.range(0, 6), 0);
		dummy.scale.setScalar(random.range(0.85, 1.9));
		dummy.updateMatrix();
		pines.setMatrixAt(planted, dummy.matrix);
		planted += 1;
	}
	pines.count = planted;
	pines.castShadow = true;
	pines.receiveShadow = true;
	group.add(pines);

	const chalets = new InstancedMesh(chaletGeometry(), dyed(0.85), 26);
	const windows = new InstancedMesh(new BoxGeometry(1.1, 1.1, 0.12), new MeshStandardMaterial({ color: '#ffcf6b', emissive: '#ffb340', emissiveIntensity: 1.6 }), 26 * 4);
	let built = 0;
	for (let tries = 0; tries < 700 && built < 26; tries += 1) {
		const s = random.range(0, track.length);
		const side = random.next() < 0.5 ? -1 : 1;
		const p = pointAt(track.road, s, side * random.range(21, 34));
		if (!clear(p.x, p.z, 19)) continue;
		dummy.scale.setScalar(random.range(0.9, 1.3));
		dummy.position.set(p.x, terrain.heightAt(p.x, p.z) - 0.4, p.z);
		dummy.rotation.set(0, p.heading + Math.PI / 2, 0);
		dummy.updateMatrix();
		chalets.setMatrixAt(built, dummy.matrix);
		[[-1.6, 2.76], [1.6, 2.76], [-1.6, -2.76], [1.6, -2.76]].forEach(([x, z], k) => {
			windows.setMatrixAt(built * 4 + k, dummy.matrix.clone().multiply(place(x, 2, z)));
		});
		built += 1;
	}
	chalets.count = built;
	windows.count = built * 4;
	chalets.castShadow = true;
	group.add(chalets, windows);

	const coat = mergeParts([
		[new CapsuleGeometry(0.42, 0.7, 4, 10), '#ffffff', place(0, 0.8, 0)],
		[new CapsuleGeometry(0.13, 0.6, 3, 6), '#ffffff', place(0.5, 1.5, 0, 0, 0, -0.5)],
		[new CapsuleGeometry(0.13, 0.6, 3, 6), '#ffffff', place(-0.5, 1.5, 0, 0, 0, 0.5)],
		[new SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), '#ffffff', place(0, 1.84, 0)],
	]);
	const face = mergeParts([
		[new SphereGeometry(0.33, 12, 9), '#ffd3b0', place(0, 1.76, 0)],
		[new SphereGeometry(0.15, 8, 6), '#ffffff', place(0, 2.24, 0)],
		[new SphereGeometry(0.05, 6, 5), '#1b2038', place(0.12, 1.8, 0.31)],
		[new SphereGeometry(0.05, 6, 5), '#1b2038', place(-0.12, 1.8, 0.31)],
	]);
	const wool = dyed(0.8);
	const crowd = new InstancedMesh(coat, wool, 260);
	const faces = new InstancedMesh(face, wool, 260);
	const coats = ['#ff5a3c', '#ffd23e', '#33b5ff', '#9a5bff', '#35c97a', '#ff7fc0', '#ffffff'];
	for (let i = 0; i < 260; i += 1) {
		const side = i % 2 ? 1 : -1;
		const row = Math.floor(i / 2) % 3;
		const p = pointAt(track.road, track.start - 46 + (i / 260) * 84 + random.range(-0.4, 0.4), side * (12.2 + row * 1.25));
		dummy.position.set(p.x, p.y + 0.1 + row * 0.55, p.z);
		dummy.rotation.set(0, p.heading + side * Math.PI / 2 + random.range(-0.4, 0.4), 0);
		dummy.scale.setScalar(random.range(0.9, 1.12));
		dummy.updateMatrix();
		crowd.setMatrixAt(i, dummy.matrix);
		faces.setMatrixAt(i, dummy.matrix);
		crowd.setColorAt(i, new Color(random.pick(coats)));
	}
	crowd.castShadow = true;
	group.add(crowd, faces);
	return group;
}

/** Orange-tipped snow poles joined by bunting along both sides, left open where a bridge meets the road. */
function buildPoles(track) {
	const pole = mergeParts([
		[new CylinderGeometry(0.09, 0.09, 1.9, 6), '#20263f', place(0, 0.95, 0)],
		[new CylinderGeometry(0.13, 0.13, 0.6, 6), '#ff6a1f', place(0, 1.7, 0)],
	]);
	const spots = [];
	const flags = [];
	const nearBridge = (p) => track.slabs.some(({ bridge }) => bridge.samples.some((q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 49));
	for (const side of [-1, 1]) {
		for (let s = 0; s < track.length - 3; s += 6) {
			const p = pointAt(track.road, s, side * (ROAD.wall + 0.9));
			if (nearBridge(p)) continue;
			spots.push(place(p.x, p.y - 0.2, p.z));
			for (let k = 1; k < 6; k += 1) {
				const q = pointAt(track.road, s + k, side * (ROAD.wall + 0.9));
				if (!nearBridge(q)) flags.push([place(q.x, q.y + 1.28 - Math.sin((k / 6) * Math.PI) * 0.22, q.z, 0, q.heading + Math.PI / 2, Math.PI), (Math.floor(s / 6) + k) % 3]);
			}
		}
	}
	const group = new Group();
	const poles = new InstancedMesh(pole, dyed(0.7), spots.length);
	spots.forEach((m, i) => poles.setMatrixAt(i, m));
	poles.castShadow = true;
	const pennant = new InstancedMesh(new ConeGeometry(0.3, 0.55, 3).scale(1, 1, 0.12), new MeshStandardMaterial({ roughness: 0.8 }), flags.length);
	const tints = ['#ff4b3a', '#ffd23e', '#2f9bff'].map((c) => new Color(c));
	flags.forEach(([m, tint], i) => {
		pennant.setMatrixAt(i, m);
		pennant.setColorAt(i, tints[tint]);
	});
	group.add(poles, pennant);
	return group;
}

export function buildRoadside(track, terrain, random) {
	const group = new Group();
	group.add(buildTarmac(track), buildFinishArch(track), buildPads(track), plantScenery(track, terrain, random), buildPoles(track));
	return group;
}
