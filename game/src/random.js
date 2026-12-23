/** A small seeded generator, so the same seed always runs the same race. */
export function createRandom(seed) {
	let state = seed >>> 0 || 1;
	const next = () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	return {
		next,
		range: (low, high) => low + (high - low) * next(),
		pick: (list) => list[Math.floor(next() * list.length)],
	};
}
