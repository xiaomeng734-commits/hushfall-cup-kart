// Crates on the road, icicles left behind and fireworks in flight.
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from '../vendor/three.module.min.js';
import { artTexture } from './art.js';
import { mergeParts, place } from './shapes.js';

export function createItemModels(race) {
	const group = new Group();
	const map = artTexture('crate');
	const crateMaterial = new MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.55, roughness: 0.4 });
	const crates = race.crates.map((crate) => {
		const box = new Mesh(new BoxGeometry(1.9, 1.9, 1.9), crateMaterial);
		box.castShadow = true;
		box.position.set(crate.x, crate.y + 1.5, crate.z);
		group.add(box);
		return box;
	});
	const spikeGeometry = mergeParts([0, 1, 2, 3, 4].map((i) => [
		new ConeGeometry(0.32, 1.5 + (i % 3) * 0.4, 5), i % 2 ? '#7fe0ff' : '#e6fbff', place(Math.cos(i * 1.3) * 0.5, 0.7, Math.sin(i * 1.3) * 0.5, Math.cos(i) * 0.3, 0, Math.sin(i) * 0.3),
	]));
	const spikeMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.15, emissive: '#1a9fe0', emissiveIntensity: 0.35 });
	const spikes = Array.from({ length: 24 }, () => new Mesh(spikeGeometry, spikeMaterial));
	const rocketGeometry = mergeParts([
		[new CylinderGeometry(0.28, 0.28, 1.5, 12), '#ff3344', place(0, 0, 0, Math.PI / 2)],
		[new ConeGeometry(0.4, 0.7, 12), '#ffd23e', place(0, 0, 1.05, Math.PI / 2)],
		[new BoxGeometry(0.06, 0.06, 2.4), '#ffffff', place(0, -0.3, -0.9)],
	]);
	const rockets = Array.from({ length: 8 }, () => new Mesh(rocketGeometry, new MeshStandardMaterial({ vertexColors: true, emissive: '#ff5a2e', emissiveIntensity: 0.4 })));
	[...spikes, ...rockets].forEach((m) => {
		m.visible = false;
		m.castShadow = true;
		group.add(m);
	});

	function update(time) {
		crates.forEach((box, i) => {
			box.visible = race.crates[i].wait <= 0;
			box.rotation.set(0.2, time * 1.6 + i * 0.5, 0.12);
			box.position.y = race.crates[i].y + 1.55 + Math.sin(time * 3 + i) * 0.18;
		});
		spikes.forEach((m, i) => {
			const spike = race.icicles[i];
			m.visible = Boolean(spike);
			if (spike) m.position.set(spike.x, spike.y, spike.z);
		});
		rockets.forEach((m, i) => {
			const rocket = race.rockets[i];
			m.visible = Boolean(rocket);
			if (!rocket) return;
			m.position.set(rocket.x, rocket.y + 1.1, rocket.z);
			m.rotation.set(0, rocket.heading ?? 0, time * 12);
		});
	}
	return { group, update };
}
