// The mountain report after the flag: the finishing order, places lap by lap, and which slab fell, when,
// on whose noise, and on whom.
import { CUP_POINTS, LAPS } from './config.js';
import { clock } from './hud.js';
import { drawCourse, fitCourse } from './minimap.js';
import { FALLEN } from './slabs.js';
import { pointAt } from './track.js';

/** Finishing table: karts still running are timed by the distance they have left. */
export function finishTable(race) {
	return race.order
		.map((kart) => ({ kart, time: kart.finished ? kart.time : race.time + (LAPS * race.track.length - kart.progress) / 36 }))
		.sort((a, b) => a.time - b.time)
		.map((row, i) => ({ ...row, place: i + 1, points: CUP_POINTS[i] }));
}

const nameOf = (kart) => (kart.isPlayer ? 'YOU' : kart.driver.name);

function drawReportMap(canvas, race) {
	const g = canvas.getContext('2d');
	const to = fitCourse(race.track, canvas.width, canvas.height, 56);
	drawCourse(g, race.track, race.slabs, to, 1.5);
	race.slabs.forEach((slab, i) => {
		const { zoneStart, zoneLength, outside } = slab.shape;
		const [x, y] = to(pointAt(race.track.road, zoneStart + zoneLength / 2, outside * 22));
		g.beginPath();
		g.arc(x, y, 27, 0, 7);
		g.fillStyle = slab.state === FALLEN ? '#e0202c' : '#8b98bd';
		g.fill();
		g.fillStyle = '#fff';
		g.font = '800 40px Barlow Condensed, sans-serif';
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.fillText(String(i + 1), x, y + 3);
	});
}

function drawPlaces(canvas, race, table) {
	const g = canvas.getContext('2d');
	const { width, height } = canvas;
	const x = (lap) => 40 + (lap / LAPS) * (width - 150);
	const y = (rank) => 24 + ((rank - 1) / 7) * (height - 48);
	g.lineCap = 'round';
	g.lineJoin = 'round';
	const rows = [...table].sort((a, b) => Number(a.kart.isPlayer) - Number(b.kart.isPlayer));
	for (const { kart, place } of rows) {
		const ranks = [kart.gridRank, ...Array.from({ length: LAPS - 1 }, (_, i) => race.lapRanks.find((r) => r.kart === kart && r.lap === i + 1)?.rank ?? place), place];
		g.strokeStyle = kart.driver.body;
		g.globalAlpha = kart.isPlayer ? 1 : 0.55;
		g.lineWidth = kart.isPlayer ? 13 : 6;
		g.beginPath();
		ranks.forEach((rank, lap) => (lap ? g.lineTo(x(lap), y(rank)) : g.moveTo(x(0), y(rank))));
		g.stroke();
		g.globalAlpha = 1;
		g.fillStyle = kart.driver.body;
		g.beginPath();
		g.arc(x(LAPS), y(place), kart.isPlayer ? 14 : 9, 0, 7);
		g.fill();
		g.fillStyle = '#1b2547';
		g.font = `${kart.isPlayer ? 800 : 600} 28px Barlow Condensed, sans-serif`;
		g.textBaseline = 'middle';
		g.fillText(nameOf(kart), x(LAPS) + 24, y(place) + 2);
	}
}

function gradeOf(place, me) {
	if (place === 1) return me.stats.buried === 0 ? 'S' : 'A';
	return place <= 3 ? 'B' : place <= 5 ? 'C' : 'D';
}

/** Fill `root` with the report. `cup` is null or {round, totals: Map(driver name -> points)}. */
export function showResults(root, race, cup, actions) {
	const table = finishTable(race);
	const mine = table.find((row) => row.kart.isPlayer);
	const me = mine.kart;
	const title = mine.place === 1 ? 'YOU WIN' : `YOU FINISH ${['', '', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH'][mine.place]}`;
	root.hidden = false;
	root.className = 'results';
	root.innerHTML = `
	<header><div><small>${race.track.course.name}${cup ? `, cup race ${cup.round} of 3` : ''}</small><h2>${title}</h2><p>${clock(mine.time)}, best lap ${clock(Math.min(...me.lapTimes))}</p></div><div class="stamp">${gradeOf(mine.place, me)}</div></header>
	<section class="paper order"><h3>Finish</h3><table>${table.map((row) => `<tr class="${row.kart.isPlayer ? 'you' : ''}"><td>${row.place}</td><td><i style="background:${row.kart.driver.body}"></i>${nameOf(row.kart)}</td><td>${row.place === 1 ? clock(row.time) : `+${(row.time - table[0].time).toFixed(1)}`}</td><td>${row.kart.stats.buried ? `buried ${row.kart.stats.buried}x` : ''}</td><td>+${row.points}${cup ? ` <b>total ${cup.totals.get(row.kart.driver.name)}</b>` : ''}</td></tr>`).join('')}</table></section>
	<section class="paper mountain"><h3>What the noise did</h3><canvas width="760" height="560"></canvas></section>
	<section class="paper falls"><h3>${race.log.length} of ${race.slabs.length} slabs came down</h3><ol>${race.slabs.map((slab, i) => {
		const entry = race.log.find((l) => l.slab === slab);
		if (!entry) return `<li class="held"><b>${i + 1}</b><div><strong>${slab.shape.name} held</strong><span>${Math.round(slab.load)} dB. ${slab.shape.bridgeName} never opened</span></div></li>`;
		const hit = slab.buried.length > 3 ? `${slab.buried.length} karts${slab.buried.includes(race.player) ? ', you too' : ''}` : slab.buried.map(nameOf).join(', ');
		return `<li><b>${i + 1}</b><div><strong>Lap ${entry.lap}: ${entry.by ? nameOf(entry.by) : 'Traffic'} dropped ${slab.shape.name}</strong><span>${hit ? `Buried ${hit}` : 'Missed everyone'}</span><span class="opened">${slab.shape.bridgeName} opened, saves ${slab.shape.saves.toFixed(1)} s a lap</span></div></li>`;
	}).join('')}</ol></section>
	<section class="paper places"><h3>Places, grid to flag</h3><canvas width="760" height="330"></canvas></section>
	<section class="paper mine"><h3>Your race</h3><dl>
		<div><dt>${me.stats.noise}</dt><dd>dB made</dd></div><div><dt>${me.stats.dropped}</dt><dd>slabs dropped</dd></div><div><dt>${me.stats.caught}</dt><dd>rivals buried</dd></div>
		<div><dt>${me.stats.bridges}</dt><dd>bridges taken</dd></div><div><dt>${me.stats.drifts}</dt><dd>drift boosts</dd></div><div><dt>${me.stats.buried}</dt><dd>times buried</dd></div></dl></section>
	<footer><button data-do="next">${cup ? (cup.round < 3 ? 'NEXT PASS' : 'FINISH THE CUP') : 'RACE AGAIN'} <kbd>ENTER</kbd></button><button data-do="quit">TITLE</button></footer>`;
	drawReportMap(root.querySelector('.mountain canvas'), race);
	drawPlaces(root.querySelector('.places canvas'), race, table);
	root.onclick = (event) => actions[event.target.closest('button')?.dataset.do]?.();
	return table;
}
