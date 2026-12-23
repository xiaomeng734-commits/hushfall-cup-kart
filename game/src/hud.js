// The race screen: place, lap, standings, map, item, drift meter, and the slab card that turns noise into a
// decision (what is loaded, who is under it, what falls open if it drops).
import { BURIED_SECONDS, DRIFT_TIERS, FIELD_SIZE, LAPS, SLAB } from './config.js';
import { ITEMS } from './items.js';
import { itemIcon } from './art.js';
import { drawMinimap } from './minimap.js';
import { CRACKING, SLIDING, distanceToZone, echoNow, forecastBurials, nextLoadedSlab, raceTheSlide } from './slabs.js';
import { GRID } from './race.js';

const ORDINAL = ['', 'ST', 'ND', 'RD', 'TH', 'TH', 'TH', 'TH', 'TH'];

export function clock(seconds) {
	const m = Math.floor(seconds / 60);
	return `${m}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
}

const LAYOUT = `
<div class="topline"><b>HUSHFALL CUP</b><span>BOOST IS LOUD. LOUD DROPS THE MOUNTAIN.</span></div>
<div class="card place"><div class="rank"><b data-rank>8</b><i data-ordinal>TH</i><small>/${FIELD_SIZE}</small></div>
	<div class="lap">LAP <b data-lap>1</b><small>/${LAPS}</small></div><div class="time" data-time>0:00.0</div></div>
<ol class="card board" data-board></ol>
<div class="banner" data-banner hidden><strong></strong><span></span></div>
<div class="lights" data-lights hidden><i></i><i></i><i></i><b></b></div>
<div class="card map"><canvas width="380" height="340" data-map></canvas><em data-course></em></div>
<div class="card slab" data-slab>
	<header><span data-slab-title>NEXT SLAB</span><b data-slab-name></b><u data-slab-away></u></header>
	<div class="load"><i data-slab-bar></i><i class="extra" data-slab-extra></i><b data-slab-load></b></div>
	<p class="choice go" data-choice-loud></p><p class="choice hold" data-choice-quiet></p>
</div>
<div class="card item" data-item><div class="icon" data-item-icon></div><div><b data-item-name></b><span data-item-does></span><em data-item-loud></em></div><kbd>E</kbd></div>
<div class="card drift"><div class="speed"><b data-speed>0</b><small>km/h</small></div>
	<div class="tiers"><div class="track"><i data-drift></i>${DRIFT_TIERS.map((t) => `<s style="left:${(t.hold / 2.5) * 100}%"></s>`).join('')}</div>
	<div class="names">${DRIFT_TIERS.map((t, i) => `<span data-tier="${i}" style="--c:${t.color}">${t.name} <b>+${t.loud} dB</b></span>`).join('')}</div></div></div>
<ol class="steps">
	<li><b>1</b><div><strong>DRIFT, THEN BOOST</strong>Hold SPACE in a bend</div></li>
	<li><b>2</b><div><strong>BOOST IS LOUD</strong>+5 to +45 dB on the snow</div></li>
	<li><b>3</b><div><strong>100 dB: IT FALLS</strong>Bury whoever is under it</div></li>
	<li><b>4</b><div><strong>SHORTCUT OPENS</strong>Snow fills the crevasse</div></li></ol>
<div class="keys"><kbd>&larr;</kbd><kbd>&rarr;</kbd> steer <kbd>&uarr;</kbd> drive <kbd>&darr;</kbd> brake <kbd>SPACE</kbd> hold to drift, let go to boost <kbd>E</kbd> or click: item <kbd>P</kbd> pause <kbd>M</kbd> sound</div>`;

export function createHud(root) {
	root.innerHTML = LAYOUT;
	const at = (name) => root.querySelector(`[data-${name}]`);
	const map = at('map').getContext('2d');
	let bannerUntil = 0;
	let shownPicture = '';
	let clockNow = 0;

	function banner(title, detail, tone = 'info', seconds = 2.4) {
		const box = at('banner');
		box.hidden = false;
		box.className = `banner ${tone}`;
		box.querySelector('strong').textContent = title;
		box.querySelector('span').textContent = detail ?? '';
		bannerUntil = clockNow + seconds;
	}

	function showBoard(race) {
		const lead = race.order[0].progress;
		at('board').innerHTML = race.order.map((kart) => {
			const gap = kart === race.order[0] ? 'LEAD' : `+${((lead - kart.progress) / 37).toFixed(1)}`;
			const note = kart.spin > 0 ? `<em>${kart.spinTotal === BURIED_SECONDS ? 'BURIED' : 'SPUN'}</em>` : gap;
			return `<li class="${kart.isPlayer ? 'you' : ''}"><i>${kart.rank}</i><u style="background:${kart.driver.body}"></u><b>${kart.isPlayer ? 'YOU' : kart.driver.name}</b><span>${note}</span></li>`;
		}).join('');
	}

	/** The decision card. "Loud" is what your item or held drift would do; "quiet" is what waiting keeps. */
	function showSlab(race) {
		const kart = race.player;
		const moving = race.slabs.find((s) => s.state === CRACKING || s.state === SLIDING);
		const slab = moving ?? nextLoadedSlab(race, kart.s, race.track.length);
		const card = at('slab');
		if (!slab) {
			card.className = 'card slab open';
			at('slab-title').textContent = 'ALL SLABS DOWN';
			at('slab-name').textContent = `${race.slabs.length} bridges open`;
			at('slab-away').textContent = '';
			at('slab-bar').style.width = '0%';
			at('slab-extra').style.width = '0%';
			at('slab-load').textContent = 'BE AS LOUD AS YOU LIKE';
			at('choice-loud').innerHTML = '';
			at('choice-quiet').innerHTML = 'Blue arrows mark every shortcut.';
			return;
		}
		const raw = kart.item && ITEMS[kart.item].loud ? ITEMS[kart.item].loud : kart.tier >= 0 ? DRIFT_TIERS[kart.tier].loud : DRIFT_TIERS[1].loud;
		const loud = Math.round(raw * echoNow(race));
		const load = Math.round(slab.load);
		const breaks = load + loud >= SLAB.breakAt;
		const under = forecastBurials(race, slab);
		const names = under.map((k) => (k.isPlayer ? 'YOU' : k.driver.name));
		const away = Math.round(Math.max(0, distanceToZone(race.track, slab, kart.s)));
		card.className = `card slab ${moving ? 'moving' : load >= 85 ? 'hot' : load >= 60 ? 'warm' : ''}`;
		at('slab-title').textContent = moving ? 'COMING DOWN' : 'NEXT SLAB';
		at('slab-name').textContent = slab.shape.name;
		at('slab-away').textContent = away === 0 ? 'OVERHEAD' : `${away} m`;
		at('slab-bar').style.width = `${load}%`;
		at('slab-extra').style.left = `${load}%`;
		at('slab-extra').style.width = moving ? '0%' : `${Math.min(100 - load, loud)}%`;
		at('slab-load').textContent = `${load} / 100 dB`;
		const source = kart.item && ITEMS[kart.item].loud ? ITEMS[kart.item].name : 'Drift boost';
		if (moving) {
			const { out, lands, settles } = raceTheSlide(race, slab, kart);
			at('choice-loud').innerHTML = `<kbd>RUN</kbd> Out in ${out.toFixed(1)} s, ${lands > 0.05 ? `snow in ${lands.toFixed(1)} s` : 'snow is landing'}: <b>${out < lands ? 'you clear it' : `BURIED, −${BURIED_SECONDS} s`}</b>`;
			at('choice-quiet').innerHTML = `<kbd>BRAKE</kbd> ${settles.toFixed(1)} s, then the new shortcut: <b>+${slab.shape.saves.toFixed(1)} s</b>`;
			return;
		}
		at('choice-loud').innerHTML = `<kbd>LOUD</kbd> ${source} +${loud}: ${breaks ? `<b>it falls${under.length ? ` on ${names.join(', ')}` : ''}</b>` : `<b>${load + loud} dB</b>, still holds`}`;
		at('choice-quiet').innerHTML = `<kbd>QUIET</kbd> Lane stays clear. ${slab.shape.bridgeName} (&minus;${slab.shape.saves.toFixed(1)} s) stays shut`;
	}

	function showItem(kart) {
		const id = kart.item;
		const box = at('item');
		box.classList.toggle('empty', !id);
		box.classList.toggle('rolling', kart.itemRoll > 0);
		const picture = id ? itemIcon(id) : kart.itemRoll > 0 ? itemIcon(Object.keys(ITEMS)[Math.floor(kart.itemRoll * 14) % 7]) : '';
		if (picture !== shownPicture) at('item-icon').innerHTML = shownPicture = picture;
		at('item-name').textContent = id ? ITEMS[id].name : kart.itemRoll > 0 ? 'Opening' : 'No item';
		at('item-does').textContent = id ? ITEMS[id].does : 'Drive through a yellow crate';
		at('item-loud').textContent = id ? (ITEMS[id].loud ? `LOUD +${ITEMS[id].loud} dB` : 'SILENT') : '';
		at('item-loud').className = id && ITEMS[id].loud ? 'loud' : 'silent';
	}

	function showLights(race) {
		const box = at('lights');
		const go = race.phase !== GRID && race.time < 0.9;
		box.hidden = !(race.phase === GRID && race.countdown < 3.6) && !go;
		if (box.hidden) return;
		const left = Math.ceil(race.countdown);
		box.className = `lights ${go ? 'go' : ''}`;
		box.querySelectorAll('i').forEach((lamp, i) => lamp.classList.toggle('on', go || i < 4 - left));
		box.querySelector('b').textContent = go ? 'GO!' : String(Math.min(3, left));
	}

	function onEvent(event, race, time) {
		clockNow = time;
		const me = race.player;
		const { kart, slab, by } = event;
		const who = (k) => (k === me ? 'YOU' : k.driver.name);
		if (event.type === 'crack') {
			const under = forecastBurials(race, slab);
			if (under.includes(me)) banner(`${slab.shape.name.toUpperCase()} IS CRACKING`, 'You are under it: get through!', 'danger');
			else banner(`${by ? who(by) : 'THE ROAD'} WOKE ${slab.shape.name.toUpperCase()}`, under.length ? `onto ${under.slice(0, 3).map(who).join(', ')}${under.length > 3 ? ` +${under.length - 3}` : ''}` : 'snow in 2 s', by === me ? 'good' : 'warn', 3.2);
		} else if (event.type === 'settled') {
			const n = slab.buried.length;
			banner(`${slab.shape.bridgeName.toUpperCase()} IS OPEN`, `${n ? `${n} buried, ` : ''}shortcut saves ${slab.shape.saves.toFixed(1)} s`, 'open', 3);
		} else if (event.type === 'bridge' && kart === me) banner(slab.shape.bridgeName.toUpperCase(), `Shortcut: ${slab.shape.saves.toFixed(1)} s saved`, 'open', 2.6);
		else if (event.type === 'buried' && kart === me) banner('BURIED!', 'Dig out: one spin, then you are safe', 'danger', 1.8);
		else if (event.type === 'hit' && kart === me) banner(event.with === 'rocket' ? 'FIREWORK HIT' : 'ICICLES!', `from ${who(by)}`, 'danger', 1.4);
		else if (event.type === 'hit' && by === me) banner(`YOU HIT ${kart.driver.name}`, '', 'good', 1.3);
		else if (event.type === 'parkaSaved' && kart === me) banner('PARKA HELD', 'Not a scratch', 'good', 1.4);
		else if (event.type === 'lap' && kart === me) banner(event.lap === LAPS ? 'FINAL LAP: ECHO' : `LAP ${event.lap}`, event.lap === LAPS ? 'noise counts 1.5 times' : `Last lap ${clock(kart.lapTimes[kart.lapTimes.length - 1])}`, 'info', 2);
	}

	function update(race, time) {
		clockNow = time;
		const kart = race.player;
		root.classList.toggle('ongrid', race.phase === GRID);
		if (time > bannerUntil) at('banner').hidden = true;
		at('rank').textContent = kart.rank;
		at('ordinal').textContent = ORDINAL[kart.rank];
		at('lap').textContent = kart.lap;
		at('time').textContent = clock(race.time);
		at('course').textContent = race.track.course.name;
		at('speed').textContent = Math.round(Math.max(0, kart.speed) * 3.6);
		at('drift').style.width = `${Math.min(100, (kart.charge / 2.5) * 100)}%`;
		at('drift').style.background = kart.tier >= 0 ? DRIFT_TIERS[kart.tier].color : '#c9d6ff';
		root.querySelectorAll('[data-tier]').forEach((el) => el.classList.toggle('on', Number(el.dataset.tier) === kart.tier));
		showBoard(race);
		showSlab(race);
		showItem(kart);
		showLights(race);
		drawMinimap(map, race);
	}
	return { update, onEvent, banner };
}
