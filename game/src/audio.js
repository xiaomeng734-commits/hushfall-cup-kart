// All sound is synthesised here: engine, drift hiss, alphorn, cracks and the roar of a slide, and a small
// march that adds a drum on the final lap. Nothing plays until the first key or click.
import { LAPS } from './config.js';

const TUNE = [0, 4, 7, 12, 7, 4, 9, 7, 5, 9, 12, 17, 12, 9, 7, 4];
const note = (semitone, base = 220) => base * 2 ** (semitone / 12);

export function createAudio() {
	let ctx = null;
	let out;
	let engine;
	let engineGain;
	let hiss;
	let noise;
	let muted = false;
	let beat = 0;
	let nextBeat = 0;

	function wake() {
		if (ctx) return;
		ctx = new AudioContext();
		out = ctx.createGain();
		out.gain.value = muted ? 0 : 0.5;
		out.connect(ctx.destination);
		const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
		const data = buffer.getChannelData(0);
		for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
		noise = buffer;
		engine = ctx.createOscillator();
		engine.type = 'sawtooth';
		const low = ctx.createBiquadFilter();
		low.type = 'lowpass';
		low.frequency.value = 520;
		engineGain = ctx.createGain();
		engineGain.gain.value = 0;
		engine.connect(low).connect(engineGain).connect(out);
		engine.start();
		const source = ctx.createBufferSource();
		source.buffer = noise;
		source.loop = true;
		const band = ctx.createBiquadFilter();
		band.type = 'highpass';
		band.frequency.value = 2400;
		hiss = ctx.createGain();
		hiss.gain.value = 0;
		source.connect(band).connect(hiss).connect(out);
		source.start();
	}

	function tone(frequency, seconds, { type = 'triangle', gain = 0.2, to = frequency, at = 0 } = {}) {
		if (!ctx) return;
		const t = ctx.currentTime + at;
		const o = ctx.createOscillator();
		const g = ctx.createGain();
		o.type = type;
		o.frequency.setValueAtTime(frequency, t);
		o.frequency.exponentialRampToValueAtTime(to, t + seconds);
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
		g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
		o.connect(g).connect(out);
		o.start(t);
		o.stop(t + seconds + 0.05);
	}

	function rush(seconds, { gain = 0.5, from = 900, to = 120, at = 0 } = {}) {
		if (!ctx) return;
		const t = ctx.currentTime + at;
		const source = ctx.createBufferSource();
		source.buffer = noise;
		source.loop = true;
		const filter = ctx.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.setValueAtTime(from, t);
		filter.frequency.exponentialRampToValueAtTime(to, t + seconds);
		const g = ctx.createGain();
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(gain, t + seconds * 0.25);
		g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
		source.connect(filter).connect(g).connect(out);
		source.start(t);
		source.stop(t + seconds);
	}

	function onEvent(event, race) {
		const mine = event.kart === race.player || event.by === race.player;
		if (event.type === 'count') tone(440, 0.25, { type: 'square', gain: 0.12 });
		else if (event.type === 'go') tone(880, 0.6, { type: 'square', gain: 0.15 });
		else if (event.type === 'horn') [0, 7, 12].forEach((n, i) => tone(note(n, 110), 0.9, { type: 'sawtooth', gain: mine ? 0.22 : 0.08, at: i * 0.16 }));
		else if (event.type === 'crack') [0, 0.12, 0.2, 0.5].forEach((at) => rush(0.12, { gain: 0.7, from: 5000, to: 700, at }));
		else if (event.type === 'slide') rush(2.6, { gain: 0.9, from: 700, to: 60 });
		else if (event.type === 'settled') [0, 4, 7, 12].forEach((n, i) => tone(note(n, 523), 0.35, { gain: 0.14, at: i * 0.08 }));
		else if (!mine) return;
		else if (event.type === 'boost') tone(180 + event.tier * 50, 0.5, { type: 'sawtooth', to: 620 + event.tier * 160, gain: 0.16 });
		else if (event.type === 'driftTier') tone(560 + event.tier * 190, 0.12, { gain: 0.14 });
		else if (event.type === 'crate') tone(700, 0.2, { to: 1400, gain: 0.15 });
		else if (event.type === 'itemReady') tone(1046, 0.18, { gain: 0.16 });
		else if (event.type === 'buried') rush(0.8, { gain: 0.8, from: 400, to: 80 });
		else if (event.type === 'hit') tone(500, 0.7, { type: 'square', to: 90, gain: 0.15 });
		else if (event.type === 'bump') tone(120, 0.1, { type: 'square', to: 60, gain: 0.1 });
		else if (event.type === 'finish') TUNE.slice(0, 6).forEach((n, i) => tone(note(n, 392), 0.5, { gain: 0.18, at: i * 0.13 }));
	}

	function march(race) {
		if (ctx.currentTime < nextBeat) return;
		const last = race.player.lap === LAPS;
		nextBeat = Math.max(nextBeat, ctx.currentTime - 0.1) + (last ? 0.17 : 0.2);
		const step = TUNE[beat % 16];
		if (beat % 2 === 0) tone(note(step, 330), 0.2, { gain: 0.045 });
		if (beat % 4 === 0) tone(note(TUNE[(beat >> 2) % 4 * 4] - 12, 165), 0.3, { gain: 0.07, type: 'sine' });
		if (last && beat % 2 === 0) rush(0.06, { gain: 0.14, from: 4000, to: 1000 });
		beat += 1;
	}

	return {
		wake,
		onEvent,
		toggle() {
			muted = !muted;
			if (ctx) out.gain.value = muted ? 0 : 0.5;
			return muted;
		},
		update(race, playing) {
			if (!ctx) return;
			const kart = race.player;
			engine.frequency.setTargetAtTime(48 + Math.abs(kart.speed) * 2.9 + (kart.boost > 0 ? 40 : 0), ctx.currentTime, 0.05);
			engineGain.gain.setTargetAtTime(playing ? 0.07 : 0, ctx.currentTime, 0.08);
			hiss.gain.setTargetAtTime(playing && kart.drift ? 0.07 : 0, ctx.currentTime, 0.05);
			if (playing) march(race);
		},
	};
}
