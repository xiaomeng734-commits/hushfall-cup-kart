// The mountain itself: a height field shaped by the road (flat shelf, valley hills, steep loaded faces
// above each slab, a crevasse inside each bend), coloured by slope as snow, shade or rock.
import { Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, PlaneGeometry } from '../vendor/three.module.min.js';
import { lapDelta, pointAt } from './track.js';
import { noise2, smooth } from './shapes.js';

const SIZE = 1100;
const CELLS = 230;

/** Returns heightAt(x, z) for a track: the one source of truth for terrain, trees and tumbling snow. */
export function shapeTerrain(track) {
	const road = track.road.samples.filter((_, i) => i % 2 === 0).map((p, i) => ({ ...p, s: i * 2 * track.road.spacing }));
	const bridges = track.slabs.map(({ bridge }) => bridge.samples.filter((_, i) => i % 2 === 0 && i > 4 && i < bridge.samples.length - 5));

	function nearestRoad(x, z) {
		let best = Infinity;
		let near = road[0];
		let sum = 0;
		let weight = 0;
		for (const p of road) {
			const q = (p.x - x) ** 2 + (p.z - z) ** 2;
			if (q < best) {
				best = q;
				near = p;
			}
			const w = 1 / (q * q + 40);
			sum += p.y * w;
			weight += w;
		}
		const side = Math.sign(-(x - near.x) * near.tz + (z - near.z) * near.tx) || 1;
		return { distance: Math.sqrt(best), y: sum / weight, s: near.s, side };
	}

	function heightAt(x, z) {
		const at = nearestRoad(x, z);
		const beyond = Math.max(0, at.distance - 11.5);
		const hills = noise2(x / 46 + 9, z / 46 + 3);
		const ridge = 1 - Math.abs(noise2(x / 95, z / 95) * 2 - 1);
		let y = at.y - 0.45 + Math.min(16, beyond * 0.16) * (0.25 + hills * 1.1) + noise2(x / 9, z / 9) * smooth(2, 14, beyond) * 1.3;
		y += Math.max(0, at.distance - 95) * (0.18 + ridge * 0.78) * smooth(95, 170, at.distance);
		for (const slab of track.slabs) {
			if (at.side !== slab.outside) continue;
			const middle = slab.zoneStart + slab.zoneLength / 2;
			const off = Math.abs(lapDelta(track.length, middle, at.s));
			const face = 1 - smooth(slab.zoneLength * 0.5, slab.zoneLength * 0.5 + 38, off);
			if (face > 0) y += face * Math.min(52, Math.max(0, at.distance - 13) * (0.82 + hills * 0.22));
		}
		if (at.distance > 11.5) {
			for (const line of bridges) {
				let q = Infinity;
				for (const p of line) q = Math.min(q, (p.x - x) ** 2 + (p.z - z) ** 2);
				const gap = Math.sqrt(q);
				if (gap < 13) y -= (1 - smooth(5, 13, gap)) * 17 * smooth(11.5, 17, at.distance);
			}
		}
		return y;
	}
	return { heightAt, nearestRoad };
}

export function buildMountain(track, terrain) {
	const { look } = track.course;
	const geometry = new PlaneGeometry(SIZE, SIZE, CELLS, CELLS);
	geometry.rotateX(-Math.PI / 2);
	const position = geometry.attributes.position;
	for (let i = 0; i < position.count; i += 1) position.setY(i, terrain.heightAt(position.getX(i), position.getZ(i)));
	geometry.computeVertexNormals();
	const snow = new Color(look.snow);
	const shade = new Color(look.shade).lerp(snow, 0.55);
	const rock = new Color(look.rock);
	const ice = new Color('#2f8fd6');
	const colors = [];
	const tint = new Color();
	for (let i = 0; i < position.count; i += 1) {
		const x = position.getX(i);
		const z = position.getZ(i);
		const steep = 1 - geometry.attributes.normal.getY(i);
		const grain = noise2(x / 13, z / 13);
		tint.copy(snow).lerp(shade, grain * 0.6);
		tint.lerp(rock, smooth(0.36, 0.5, steep + (grain - 0.5) * 0.24) * 0.9);
		const ground = terrain.nearestRoad(x, z);
		if (position.getY(i) < ground.y - 3.5) tint.lerp(ice, smooth(3.5, 9, ground.y - position.getY(i)));
		colors.push(tint.r, tint.g, tint.b);
	}
	geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
	const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.5 }));
	mesh.receiveShadow = true;
	return mesh;
}

/** A place on the slope above a slab: `u` 0..1 along the zone, `out` metres outward from the road centre. */
export function slopePoint(track, terrain, slab, u, out) {
	const p = pointAt(track.road, slab.zoneStart + u * slab.zoneLength, slab.outside * out);
	return { x: p.x, z: p.z, y: terrain.heightAt(p.x, p.z), heading: p.heading };
}
