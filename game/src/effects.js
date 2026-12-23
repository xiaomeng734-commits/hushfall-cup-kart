// Short-lived things you see: snow spray, drift sparks, powder clouds, confetti, and the rings of sound that
// show how loud a kart just was.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, Points, RingGeometry, ShaderMaterial } from '../vendor/three.module.min.js';
import { DRIFT_TIERS, ROAD, SLAB } from './config.js';
import { SLIDING, slideFront } from './slabs.js';
import { pointAt } from './track.js';

const MAX = 2600;
const VERTEX = `
attribute float size; attribute vec4 tint; varying vec4 vTint; uniform float scale;
void main() { vTint = tint; vec4 p = modelViewMatrix * vec4(position, 1.0);
	// Solid specks (sparks, confetti) stay small even right in front of the lens; only soft powder may fill the view.
	gl_PointSize = min(tint.a > 1.0 ? scale * 0.022 : scale * 0.55, size * scale / -p.z); gl_Position = projectionMatrix * p; }`;
const FRAGMENT = `
varying vec4 vTint;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
	float a = vTint.a > 1.0 ? 1.0 : vTint.a * (1.0 - smoothstep(0.35, 1.0, r));
	gl_FragColor = vec4(vTint.rgb * (vTint.a > 1.0 ? 1.0 : 1.0 - 0.16 * smoothstep(-0.2, 0.5, gl_PointCoord.y - 0.5)), a);
	#include <colorspace_fragment>
}`;

export function createEffects(night) {
	const group = new Group();
	const geometry = new BufferGeometry();
	const position = new BufferAttribute(new Float32Array(MAX * 3), 3);
	const tint = new BufferAttribute(new Float32Array(MAX * 4), 4);
	const size = new BufferAttribute(new Float32Array(MAX), 1);
	geometry.setAttribute('position', position);
	geometry.setAttribute('tint', tint);
	geometry.setAttribute('size', size);
	const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { scale: { value: 800 } }, transparent: true, depthWrite: false });
	const points = new Points(geometry, material);
	points.frustumCulled = false;
	group.add(points);
	const pool = Array.from({ length: MAX }, () => ({ life: 0 }));
	let cursor = 0;
	const powder = new Color(night ? '#b9d0ff' : '#ffffff');

	function puff(x, y, z, vx, vy, vz, { life = 0.6, size: s = 0.6, grow = 1, color = powder, alpha = 0.7, gravity = 0 } = {}) {
		const p = pool[cursor];
		cursor = (cursor + 1) % MAX;
		Object.assign(p, { x, y, z, vx, vy, vz, life, full: life, s, grow, color, alpha, gravity });
	}

	const jitter = (amount) => (Math.random() - 0.5) * 2 * amount;
	const colors = new Map();
	const colorOf = (hex) => {
		if (!colors.has(hex)) colors.set(hex, new Color(hex));
		return colors.get(hex);
	};

	const rings = Array.from({ length: 14 }, () => {
		const ring = new Mesh(new RingGeometry(0.9, 1, 56), new MeshBasicMaterial({ color: '#fff', transparent: true, side: DoubleSide, depthWrite: false }));
		ring.rotation.x = -Math.PI / 2;
		ring.visible = false;
		ring.age = 9;
		group.add(ring);
		return ring;
	});

	/** Rings of sound spreading over the snow: wider and redder the louder it was. */
	function soundRings(kart, decibels) {
		const count = decibels >= 40 ? 4 : decibels >= 15 ? 3 : 2;
		const free = rings.filter((r) => !r.visible).slice(0, count);
		free.forEach((ring, i) => {
			ring.visible = true;
			ring.age = -i * 0.13;
			ring.reach = 7 + decibels * 0.75;
			ring.position.set(kart.x, kart.y + 0.9, kart.z);
			ring.material.color.set(decibels >= 40 ? '#ff3d55' : decibels >= 15 ? '#ff9a1f' : '#39c6ff');
		});
	}

	function kartTrail(kart) {
		if (kart.speed < 6) return;
		const back = { x: kart.x - Math.sin(kart.heading) * 1.5, z: kart.z - Math.cos(kart.heading) * 1.5 };
		const right = { x: -Math.cos(kart.heading), z: Math.sin(kart.heading) };
		if (kart.drift) {
			const spark = colorOf(kart.tier >= 0 ? DRIFT_TIERS[kart.tier].color : '#ffffff');
			for (const side of [-1, 1]) {
				puff(back.x + right.x * side * 1.1, kart.y + 0.25, back.z + right.z * side * 1.1, right.x * kart.drift * 5 + jitter(2), 1.5 + Math.random() * 2, right.z * kart.drift * 5 + jitter(2), { life: 0.45, size: 0.7, grow: 2.6, alpha: 0.4 });
				if (kart.tier >= 0) for (let i = 0; i < 4; i += 1) puff(back.x + right.x * side * 1.1, kart.y + 0.2, back.z + right.z * side * 1.1, jitter(5), 2 + Math.random() * 4, jitter(5), { life: 0.35, size: 0.24, grow: -0.3, color: spark, alpha: 1.5, gravity: 12 });
			}
		} else if (kart.inSnow || Math.abs(kart.d) > ROAD.half || kart.path >= 0) {
			for (const side of [-1, 1]) puff(back.x + right.x * side, kart.y + 0.3, back.z + right.z * side, jitter(2), 2 + Math.random() * 3, jitter(2), kart.path >= 0 ? { life: 0.4, size: 0.4, grow: 1.4, alpha: 0.3, gravity: 5 } : { life: 0.7, size: 0.9, grow: 3, alpha: 0.75, gravity: 3 });
		}
	}

	function slidePowder(race, slab) {
		const front = slab.shape.outside * ROAD.wall * (1 - 2 * slideFront(slab));
		const t = 1 - slab.timer / SLAB.slide;
		for (let i = 0; i < 9; i += 1) {
			const p = pointAt(race.track.road, slab.shape.zoneStart + Math.random() * slab.shape.zoneLength, front + slab.shape.outside * Math.random() * 16 * (1 - t * 0.6));
			puff(p.x, p.y + 1 + Math.random() * 7, p.z, jitter(4), 2 + Math.random() * 5, jitter(4), { life: 1.1 + Math.random() * 0.8, size: 4, grow: 4.5, alpha: 0.26 });
		}
	}

	function burst(x, y, z, hexes, count = 40, power = 8) {
		for (let i = 0; i < count; i += 1) puff(x, y, z, jitter(power), Math.random() * power, jitter(power), { life: 0.9, size: 0.34, grow: 0, color: colorOf(hexes[i % hexes.length]), alpha: 1.5, gravity: 9 });
	}

	function onEvent(event) {
		if (event.type === 'boost' && event.loud > 0) soundRings(event.kart, event.loud);
		if (event.type === 'horn') soundRings(event.kart, 45);
		if (event.type === 'crate') burst(event.crate.x, event.crate.y + 1.2, event.crate.z, ['#ffd23e', '#ff8a1f', '#ffffff'], 26, 6);
		if (event.type === 'bang') burst(event.x, event.y + 1, event.z, ['#ff4b3a', '#ffd23e', '#39c6ff', '#ffffff'], 60, 11);
		if (event.type === 'buried') for (let i = 0; i < 26; i += 1) puff(event.kart.x, event.kart.y + 0.6, event.kart.z, jitter(8), 3 + Math.random() * 7, jitter(8), { life: 1.1, size: 1.4, grow: 2, alpha: 0.5, gravity: 6 });
	}

	function confetti(center) {
		for (let i = 0; i < 5; i += 1) puff(center.x + jitter(11), center.y + 11, center.z + jitter(9), jitter(2), -1, jitter(2), { life: 3, size: 0.42, grow: 0, color: colorOf(['#ff4b3a', '#ffd23e', '#39c6ff', '#ff5fae', '#35c97a'][Math.floor(Math.random() * 5)]), alpha: 1.5, gravity: 1.4 });
	}

	function snowfall(camera) {
		const a = Math.random() * Math.PI * 2;
		const r = 4 + Math.random() * 34;
		puff(camera.position.x + Math.cos(a) * r, camera.position.y + 9, camera.position.z + Math.sin(a) * r, jitter(1), -4, jitter(1), { life: 3, size: 0.16, grow: 0, alpha: 0.85 });
	}

	function update(race, camera, dt, height) {
		material.uniforms.scale.value = height * 0.9;
		race.karts.forEach(kartTrail);
		race.rockets.forEach((r) => puff(r.x, r.y + 1, r.z, jitter(1), jitter(1), jitter(1), { life: 0.5, size: 0.7, grow: 1, color: colorOf('#ffb02e'), alpha: 0.9 }));
		race.slabs.forEach((slab) => slab.state === SLIDING && slidePowder(race, slab));
		snowfall(camera);
		pool.forEach((p, i) => {
			if (p.life > 0) {
				p.life -= dt;
				p.vy -= p.gravity * dt;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				p.z += p.vz * dt;
				p.s += p.grow * dt;
			}
			const alive = p.life > 0;
			position.setXYZ(i, alive ? p.x : 0, alive ? p.y : -999, alive ? p.z : 0);
			size.setX(i, alive ? Math.max(0.05, p.s) : 0);
			if (alive) tint.setXYZW(i, p.color.r, p.color.g, p.color.b, p.alpha > 1 ? 1.5 : p.alpha * Math.min(1, (p.life / p.full) * 1.8));
		});
		position.needsUpdate = true;
		size.needsUpdate = true;
		tint.needsUpdate = true;
		for (const ring of rings) {
			if (!ring.visible) continue;
			ring.age += dt;
			const t = Math.max(0, ring.age / 0.85);
			ring.scale.setScalar(1 + ring.reach * t);
			ring.material.opacity = 0.85 * (1 - t);
			if (t >= 1) ring.visible = false;
		}
	}
	return { group, update, onEvent, confetti };
}
