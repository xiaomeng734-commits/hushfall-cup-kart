// Keyboard and mouse. Held keys give steering, gas, brake and drift; taps (item, pause, sound) queue once.
const KEYS = {
	ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'drift',
};
const TAPS = { KeyE: 'use', KeyX: 'use', KeyP: 'pause', Escape: 'pause', KeyM: 'sound', Enter: 'confirm', KeyR: 'restart' };

export function createInput(canvas) {
	const held = new Set();
	let taps = [];
	window.addEventListener('keydown', (event) => {
		const hold = KEYS[event.code];
		const tap = TAPS[event.code];
		if (hold) held.add(hold);
		if (tap && !event.repeat) taps.push(tap);
		if (hold && event.target === document.body) event.preventDefault();
	});
	window.addEventListener('keyup', (event) => held.delete(KEYS[event.code]));
	window.addEventListener('blur', () => held.clear());
	canvas.addEventListener('pointerdown', () => taps.push('use'));
	return {
		drive(use) {
			return { steer: (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), gas: held.has('gas'), brake: held.has('brake'), drift: held.has('drift'), use };
		},
		takeTaps() {
			const out = taps;
			taps = [];
			return out;
		},
	};
}
