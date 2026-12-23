// Names over karts and short words that pop out of the action, drawn as page text so they stay sharp.
import { Vector3 } from '../vendor/three.module.min.js';
import { createShouts } from './shouts.js';

export function createLabels(root) {
	root.innerHTML = '';
	const tags = new Map();
	const pops = [];
	const v = new Vector3();
	const shouts = createShouts(root);

	function project(camera, x, y, z) {
		v.set(x, y, z).project(camera);
		return { x: (v.x * 0.5 + 0.5) * root.clientWidth, y: (-v.y * 0.5 + 0.5) * root.clientHeight, front: v.z < 1 };
	}

	function pop(text, tone, target, seconds = 1.5) {
		const el = document.createElement('div');
		el.className = `pop ${tone}`;
		el.textContent = text;
		root.append(el);
		pops.push({ el, tone, target, left: seconds, full: seconds });
	}

	function onEvent(event, race) {
		shouts.onEvent(event, race);
		if (event.type === 'buried') pop('BURIED', 'snow', event.kart, 2);
		if (event.type === 'hit') pop('SPUN', 'hit', event.kart);
		if (event.type === 'boost' && event.loud > 0 && event.kart.isPlayer) pop(`+${event.loud} dB`, event.loud >= 15 ? 'loud' : 'mild', event.kart, 1.1);
		if (event.type === 'horn') pop('+45 dB', 'loud', event.kart, 1.6);
		if (event.type === 'item' && event.kart.isPlayer && event.id === 'thermos') pop('SILENT BOOST', 'mild', event.kart);
	}

	function update(race, camera, dt) {
		shouts.update((x, y, z) => project(camera, x, y, z), dt);
		const shown = [];
		const distance = (kart) => (camera.position.x - kart.x) ** 2 + (camera.position.z - kart.z) ** 2;
		for (const kart of [...race.karts].sort((a, b) => distance(a) - distance(b))) {
			if (kart.isPlayer) continue;
			if (!tags.has(kart)) {
				const el = document.createElement('div');
				el.className = 'tag';
				el.style.setProperty('--c', kart.driver.body);
				el.innerHTML = `<b></b>${kart.driver.name}`;
				root.append(el);
				tags.set(kart, el);
			}
			const el = tags.get(kart);
			const away = camera.position.distanceTo(v.set(kart.x, kart.y, kart.z));
			const at = project(camera, kart.x, kart.y + 3.6, kart.z);
			el.hidden = !at.front || away > 95 || away < 5 || shouts.isSpeaking(kart);
			// A nearer kart's name wins the space.
			if (shown.some((o) => Math.abs(o.x - at.x) < 104 && Math.abs(o.y - at.y) < 32)) el.hidden = true;
			if (el.hidden) continue;
			shown.push(at);
			el.firstChild.textContent = kart.rank;
			const scale = Math.max(0.62, Math.min(1.15, 17 / away));
			el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%) scale(${scale})`;
		}
		for (let i = pops.length - 1; i >= 0; i -= 1) {
			const p = pops[i];
			p.left -= dt;
			const at = project(camera, p.target.x, p.target.y + (p.tone === 'snow' ? 1.2 : 5) + (1 - p.left / p.full) * 1.6, p.target.z);
			at.y -= pops.slice(0, i).filter((o) => o.target === p.target).length * 44;
			p.el.hidden = !at.front;
			p.el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
			p.el.style.opacity = Math.min(1, p.left * 3);
			if (p.left <= 0) {
				p.el.remove();
				pops.splice(i, 1);
			}
		}
	}
	return { update, onEvent };
}
