// What a slab looks like through its life: a loaded shelf with a decibel sign, cracks that glow as it nears
// 100 dB, tumbling snow while it slides, then the bank it leaves and the bridge it opens.
import { BoxGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SphereGeometry, Sprite, SpriteMaterial, Vector3 } from '../vendor/three.module.min.js';
import { ROAD, SLAB } from './config.js';
import { CRACKING, FALLEN, INTACT, SLIDING } from './slabs.js';
import { pointAt } from './track.js';
import { slopePoint } from './mountain.js';
import { artTexture } from './art.js';
import { paintTexture, place, ribbon, smooth } from './shapes.js';

const BOULDERS = 330;

function drawSign(texture, slab) {
	const canvas = texture.image;
	const g = canvas.getContext('2d');
	const load = Math.round(slab.load);
	const hot = load >= 85 ? '#ff2e3f' : load >= 60 ? '#ff9417' : '#16a6e8';
	g.clearRect(0, 0, 512, 224);
	g.fillStyle = '#101834';
	g.beginPath();
	g.roundRect(4, 4, 504, 200, 28);
	g.fill();
	g.lineWidth = 10;
	g.strokeStyle = hot;
	g.stroke();
	g.fillStyle = '#fff';
	g.font = '800 62px Barlow Condensed, sans-serif';
	g.textAlign = 'left';
	g.fillText(slab.shape.name.toUpperCase(), 30, 70);
	g.font = 'italic 800 96px Barlow Condensed, sans-serif';
	g.fillStyle = hot;
	g.fillText(slab.state === INTACT ? `${load} dB` : slab.state === FALLEN ? 'FALLEN' : 'FALLING!', 30, 164);
	g.fillStyle = '#33406c';
	g.fillRect(270, 112, 210, 42);
	g.fillStyle = hot;
	g.fillRect(270, 112, 2.1 * load, 42);
	texture.needsUpdate = true;
}

function buildBridgeMesh(slab) {
	const { bridge } = slab;
	const group = new Group();
	const half = ROAD.bridgeHalf;
	const deck = new Mesh(
		ribbon(bridge, 0, bridge.length, [[-half - 1.6, -5], [-half - 0.5, 0.4], [-half, 0.16], [0, 0.2], [half, 0.16], [half + 0.5, 0.4], [half + 1.6, -5]]),
		new MeshStandardMaterial({ color: '#d9f4ff', roughness: 0.7, side: DoubleSide }),
	);
	deck.receiveShadow = true;
	group.add(deck);
	const arrows = artTexture('bridge-arrows');
	group.add(new Mesh(ribbon(bridge, 3, bridge.length - 6, [[-1.7, 0.25], [1.7, 0.25]], { tile: 13 }), new MeshStandardMaterial({ map: arrows, transparent: true, emissive: '#0fb5ff', emissiveIntensity: 0.35, emissiveMap: arrows })));
	const post = new InstancedMesh(new CylinderGeometry(0.12, 0.12, 2, 6), new MeshStandardMaterial({ color: '#0f9cf0', emissive: '#0f7cf0', emissiveIntensity: 0.6 }), 80);
	let count = 0;
	for (let s = 16; s < bridge.length - 16 && count < 80; s += 5) {
		for (const side of [-1, 1]) {
			const p = pointAt(bridge, s, side * (half + 0.4));
			post.setMatrixAt(count, place(p.x, p.y + 0.9, p.z));
			count += 1;
		}
	}
	post.count = count;
	group.add(post);
	group.visible = false;
	return group;
}

/** Barriers across a bridge that is still a crevasse. */
function buildBarriers(slab) {
	const group = new Group();
	const material = new MeshStandardMaterial({ map: artTexture('barrier') });
	for (const u of [20, slab.bridge.length - 20]) {
		const p = pointAt(slab.bridge, u);
		const board = new Mesh(new BoxGeometry(9, 0.8, 0.25), material);
		board.position.set(p.x, p.y + 1.1, p.z);
		board.rotation.y = p.heading;
		board.castShadow = true;
		group.add(board);
	}
	return group;
}

/** Red chevrons that light the road wherever snow is about to land. */
function buildDanger(slab, track) {
	const strip = new Mesh(ribbon(track.road, slab.zoneStart - 26, slab.zoneLength + 26, [[-ROAD.half, 0.15], [0, 0.19], [ROAD.half, 0.15]], { tile: 7 }), new MeshBasicMaterial({ map: artTexture('danger'), transparent: true, depthWrite: false }));
	strip.visible = false;
	return strip;
}

/** The bank left across the outside lane. */
function buildBank(slab, track) {
	const { zoneStart, zoneLength, outside } = slab;
	const rise = (peak) => (along) => {
		const end = smooth(0, 9, along) * smooth(0, 9, zoneLength - along);
		return peak * end * (0.8 + 0.35 * Math.sin(along * 0.61) * Math.sin(along * 0.23 + 1));
	};
	const profile = [[0.6, 0], [1.6, 0.85], [3.2, 1.45], [5.4, 1.9], [8, 2.7], [11, 3.6], [15, 4]].map(([d, peak]) => [outside * d, rise(peak)]);
	const mesh = new Mesh(ribbon(track.road, zoneStart, zoneLength, profile), new MeshStandardMaterial({ color: '#eaf5ff', roughness: 0.9, side: DoubleSide }));
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	mesh.visible = false;
	return mesh;
}

/** Plan where each snow boulder starts on the slope, where it stops, and when it lets go. */
function planBoulders(track, terrain, slab, random) {
	return Array.from({ length: BOULDERS }, () => {
		const u = random.range(-0.03, 1.03);
		const from = slopePoint(track, terrain, slab, u, random.range(18, 54));
		const reach = random.next() < 0.45 ? random.range(1.4, 11) : random.range(-24, 2);
		const to = pointAt(track.road, slab.zoneStart + u * slab.zoneLength + random.range(-3, 3), slab.outside * reach);
		const rests = reach > 1.2;
		return {
			from, to, rests,
			y: rests ? to.y + Math.min(3, (reach - 0.6) * 0.32) : terrain.heightAt(to.x, to.z) + (reach < -11 ? -1 : -2.4),
			delay: random.range(0, 0.3), size: random.range(1, 3.7) * (rests ? 0.66 : 1), turn: random.range(2, 6), hop: random.range(2, 9),
		};
	});
}

function boulderGeometry() {
	const g = new SphereGeometry(1, 11, 8);
	const p = g.attributes.position;
	for (let i = 0; i < p.count; i += 1) {
		const v = new Vector3().fromBufferAttribute(p, i);
		v.multiplyScalar(1 + 0.13 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 6) + 0.09 * Math.sin(v.z * 9));
		p.setXYZ(i, v.x, v.y, v.z);
	}
	g.computeVertexNormals();
	return g;
}

export function createAvalancheView(track, terrain, random) {
	const group = new Group();
	const boulder = boulderGeometry();
	const snow = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, emissive: '#bcd6f5', emissiveIntensity: 0.34 });
	const dummy = new Object3D();
	const views = track.slabs.map((slab) => {
		const lift = (thick) => (_, p) => terrain.heightAt(p.x, p.z) - p.y + thick;
		const shelfMaterial = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, emissive: '#ff3b2e', emissiveMap: artTexture('cracks'), emissiveIntensity: 0, side: DoubleSide });
		const profile = [[15, 0], [17, 2.6], [24, 3.2], [33, 3.4], [44, 3], [52, 0]].map(([d, t]) => [slab.outside * d, lift(t)]);
		const shelf = new Mesh(ribbon(track.road, slab.zoneStart - 4, slab.zoneLength + 8, profile, { tile: slab.zoneLength + 8, step: 3 }), shelfMaterial);
		shelf.castShadow = true;
		shelf.receiveShadow = true;
		const boulders = new InstancedMesh(boulder, snow, BOULDERS);
		boulders.castShadow = true;
		boulders.receiveShadow = true;
		boulders.frustumCulled = false;
		boulders.visible = false;
		const sign = new Sprite(new SpriteMaterial({ map: paintTexture(512, 224, () => {}), depthWrite: false, fog: false }));
		const spot = pointAt(track.road, slab.zoneStart + 6, slab.outside * 13);
		sign.position.set(spot.x, spot.y + 8.2, spot.z);
		sign.scale.set(11, 4.8, 1);
		const bank = buildBank(slab, track);
		const bridge = buildBridgeMesh(slab);
		const barriers = buildBarriers(slab);
		const danger = buildDanger(slab, track);
		group.add(shelf, boulders, sign, bank, bridge, barriers, danger);
		return { slab, shelf, boulders, plan: planBoulders(track, terrain, slab, random), sign, bank, bridge, barriers, danger, shown: '' };
	});

	function poseBoulders(view, t) {
		view.plan.forEach((b, i) => {
			const k = Math.max(0, Math.min(1, (t - b.delay) / 0.7));
			const ease = k * k * (1.6 - 0.6 * k);
			dummy.position.set(
				b.from.x + (b.to.x - b.from.x) * ease,
				b.from.y + (b.y - b.from.y) * ease ** 0.9 + Math.sin(k * Math.PI) * b.hop,
				b.from.z + (b.to.z - b.from.z) * ease,
			);
			dummy.rotation.set(k * b.turn, i, k * b.turn * 0.7);
			dummy.scale.setScalar(b.size * (0.55 + 0.75 * Math.sin(Math.min(1, k * 1.1) * Math.PI * 0.62)));
			dummy.updateMatrix();
			view.boulders.setMatrixAt(i, dummy.matrix);
		});
		view.boulders.instanceMatrix.needsUpdate = true;
	}

	function update(slabs, time) {
		slabs.forEach((slab, i) => {
			const view = views[i];
			const key = `${slab.state}${Math.round(slab.load)}`;
			if (key !== view.shown) {
				view.shown = key;
				drawSign(view.sign.material.map, slab);
				view.shelf.visible = slab.state === INTACT || slab.state === CRACKING;
				view.boulders.visible = slab.state === SLIDING || slab.state === FALLEN;
				view.bank.visible = slab.state === FALLEN;
				view.bridge.visible = slab.state === FALLEN;
				view.barriers.visible = slab.state === INTACT || slab.state === CRACKING;
				view.sign.visible = slab.state === INTACT || slab.state === CRACKING;
				if (slab.state === FALLEN) {
					// Only what came to rest on the road is kept; the rest is in the crevasse, under the bridge.
					view.plan = view.plan.filter((b) => b.rests);
					poseBoulders(view, 1);
					view.boulders.count = view.plan.length;
					view.boulders.computeBoundingSphere();
					view.boulders.frustumCulled = true;
				}
			}
			view.danger.visible = slab.state === CRACKING || slab.state === SLIDING;
			view.danger.material.opacity = 0.62 + 0.3 * Math.sin(time * 14);
			const strain = smooth(45, 100, slab.load);
			view.shelf.material.emissiveIntensity = slab.state === CRACKING ? 1.6 + Math.sin(time * 40) * 0.6 : strain * 1.1;
			view.shelf.position.y = slab.state === CRACKING ? Math.sin(time * 70) * 0.12 : 0;
			if (slab.state === SLIDING) {
				const t = 1 - slab.timer / SLAB.slide;
				poseBoulders(view, t);
				if (t > 0.72) view.bank.visible = true;
			}
		});
	}
	return { group, update };
}
