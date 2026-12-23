// What drivers shout when a slab wakes: a speech bubble that follows whoever has most to say about it.
import { forecastBurials } from './slabs.js';

/** The nearest rival about to be buried complains. With nobody under the snow, whoever woke it boasts. */
function pickSpeaker(race, slab, by) {
	const me = race.player;
	const near = (kart) => Math.hypot(kart.x - me.x, kart.z - me.z);
	const [victim] = forecastBurials(race, slab).filter((k) => !k.isPlayer && k !== by).sort((a, b) => near(a) - near(b));
	if (victim) return { kart: victim, words: victim.driver.plea };
	return by && by !== me ? { kart: by, words: by.driver.boast } : null;
}

export function createShouts(root) {
	const bubble = document.createElement('div');
	bubble.className = 'shout';
	root.append(bubble);
	let speaker = null;
	let left = 0;

	function onEvent(event, race) {
		if (event.type !== 'crack') return;
		const pick = pickSpeaker(race, event.slab, event.by);
		if (!pick) return;
		speaker = pick.kart;
		left = 3.4;
		bubble.innerHTML = `<b style="--c:${speaker.driver.body}">${speaker.driver.name}</b>${pick.words}`;
	}

	function update(project, dt) {
		left -= dt;
		const at = speaker && project(speaker.x, speaker.y + 3.3, speaker.z);
		bubble.hidden = left <= 0 || !at.front || at.x < 0 || at.x > root.clientWidth;
		if (bubble.hidden) return;
		// Kept clear of the cards down both sides of the screen; the tail still points at the kart.
		const half = bubble.offsetWidth / 2;
		const x = Math.max(346 + half, Math.min(root.clientWidth - 232 - half, at.x));
		bubble.style.setProperty('--tail', `${Math.max(16, Math.min(half * 2 - 16, at.x - x + half))}px`);
		bubble.style.transform = `translate(${x}px, ${Math.max(190, at.y - 18)}px) translate(-50%, -100%)`;
	}
	return { onEvent, update, isSpeaking: (kart) => !bubble.hidden && kart === speaker };
}
