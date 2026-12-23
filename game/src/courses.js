// The three mountain passes. `points` are [x, z, height] in metres, driven in order. Each slab is a loaded
// snow face on the outside of a bend: `from`/`to` are control-point positions where its snow bridge leaves
// and rejoins the road, and the bridge exists only once that slab has fallen into the crevasse.
export const COURSES = [
	{
		id: 'hushfall',
		name: 'Hushfall Pass',
		mood: 'Clear morning',
		blurb: 'Wide bends, one long roar down to the Finish Face.',
		seed: 11,
		startAt: 0.75,
		points: [
			[-120, -160, 0], [-40, -165, 0], [60, -160, 1], [140, -140, 3], [190, -80, 6], [170, -20, 9], [110, 0, 11],
			[90, 50, 12], [140, 100, 13], [130, 170, 12], [60, 190, 10], [10, 150, 8], [-10, 90, 7], [-60, 70, 6],
			[-110, 110, 6], [-170, 110, 5], [-200, 50, 3], [-170, -10, 1], [-190, -70, 0], [-175, -130, 0],
		],
		slabs: [
			{ name: 'Widow Shelf', bridge: 'Goat Bridge', from: 2.7, to: 5.9 },
			{ name: 'Bell Face', bridge: 'Bell Bridge', from: 7.1, to: 10.6 },
			{ name: 'Old Dunder', bridge: 'Pine Bridge', from: 13.1, to: 16.2 },
			{ name: 'Finish Face', bridge: 'Last Bridge', from: 17.7, to: 20.35, zoneAt: 0.68, load: 50 },
		],
		crates: [1.9, 6.5, 11.9, 19.3],
		pads: [6.1, 12.4, 16.7],
		look: { sky: ['#2f7fd0', '#a9dcf5', '#ffe9c9'], sun: '#fff0cf', sunDir: [-0.55, 0.62, -0.45], shade: '#a8c4f4', snow: '#ffffff', rock: '#54617c', road: '#3c4663', fog: '#bfe0f3', fogFar: 820, power: 3.3, fill: 2.1 },
	},
	{
		id: 'kettle',
		name: 'Kettle Glacier',
		mood: 'Alpenglow',
		blurb: 'Tight glacier hairpins under pink peaks.',
		seed: 29,
		startAt: 0.35,
		points: [
			[0, -150, 4], [90, -150, 3], [170, -120, 2], [200, -50, 3], [150, 0, 5], [170, 60, 8], [210, 120, 11],
			[160, 180, 13], [80, 170, 13], [40, 110, 11], [-20, 90, 9], [-60, 140, 8], [-130, 170, 7], [-200, 130, 5],
			[-190, 50, 4], [-120, 20, 4], [-110, -40, 5], [-180, -80, 6], [-160, -140, 6], [-80, -155, 5],
		],
		slabs: [
			{ name: 'Copper Lip', bridge: 'Kettle Bridge', from: 1.6, to: 3.95 },
			{ name: 'Great Lid', bridge: 'Steam Bridge', from: 5.0, to: 8.4 },
			{ name: 'Sugar Wall', bridge: 'Blue Bridge', from: 10.7, to: 14.7 },
			{ name: 'Whistler', bridge: 'Spout Bridge', from: 15.9, to: 19.0 },
		],
		crates: [1.0, 4.6, 9.6, 15.2],
		pads: [4.3, 9.1, 15.6],
		look: { sky: ['#3f4fb8', '#f08fb0', '#ffd7a0'], air: '#c3c6ff', sun: '#ffd0a6', sunDir: [0.7, 0.36, -0.35], shade: '#8d80cf', snow: '#fffafa', rock: '#6a5590', road: '#3f3a5e', fog: '#f0b4c8', fogFar: 760, power: 3.9, fill: 2.0 },
	},
	{
		id: 'moraine',
		name: 'Midnight Moraine',
		mood: 'Night frost',
		blurb: 'Narrow light, long echoes. Everything carries.',
		seed: 47,
		startAt: 0.4,
		points: [
			[-20, -170, 2], [70, -175, 2], [150, -150, 3], [160, -80, 5], [90, -50, 7], [80, 10, 9], [150, 40, 11],
			[210, 90, 12], [170, 160, 12], [90, 150, 10], [30, 100, 9], [-30, 130, 8], [-60, 190, 7], [-140, 190, 6],
			[-180, 120, 5], [-130, 60, 4], [-150, 0, 3], [-210, -50, 2], [-190, -130, 1], [-110, -165, 1],
		],
		slabs: [
			{ name: 'Owl Shelf', bridge: 'Owl Bridge', from: 1.4, to: 4.0 },
			{ name: 'Deep Choir', bridge: 'Choir Bridge', from: 5.6, to: 9.2 },
			{ name: 'Cold Shoulder', bridge: 'Star Bridge', from: 11.0, to: 14.9 },
			{ name: 'Last Word', bridge: 'Whisper Bridge', from: 16.0, to: 19.2 },
		],
		crates: [0.95, 4.6, 10.1, 15.5],
		pads: [5.0, 9.8, 15.2],
		look: { sky: ['#0b1440', '#23508f', '#4fc3b4'], sun: '#bcd4ff', sunDir: [-0.4, 0.7, 0.4], shade: '#4a63b8', snow: '#dfeaff', rock: '#2c3863', road: '#28304f', fog: '#2f5c94', fogFar: 680, power: 2.4, fill: 2.3 },
	},
];
