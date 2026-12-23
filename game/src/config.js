// Every tuning number the race rules share, in metres, seconds and decibels.
export const STEP = 1 / 60;
export const LAPS = 3;
export const FIELD_SIZE = 8;

export const ROAD = { half: 7.2, wall: 9.4, bridgeHalf: 5.2 };

export const DRIVE = {
	topSpeed: 39,
	accel: 17,
	brake: 38,
	reverse: 9,
	turnRate: 1.75,
	driftTurn: 1.5,
	offRoad: 0.62,
	inSnow: 0.5,
};

/** Drift tiers: hold a drift for `hold` seconds, release for `boost` seconds of speed, and `loud` decibels. */
export const DRIFT_TIERS = [
	{ name: 'HUM', hold: 0.7, boost: 0.7, loud: 5, color: '#58d8ff' },
	{ name: 'SHOUT', hold: 1.5, boost: 1.2, loud: 10, color: '#ffb02e' },
	{ name: 'ROAR', hold: 2.5, boost: 1.9, loud: 18, color: '#ff4f8b' },
];
export const BOOST_FACTOR = 1.3;

/** A slab breaks at 100 dB of strain, cracks in warning, then slides across the road. */
export const SLAB = { breakAt: 100, warn: 1.5, slide: 1.5, hearing: 95, rumble: 0.4 };

/** On the final lap the valley echoes: every noise loads the snow this much more. */
export const FINAL_LAP_ECHO = 1.5;

export const SPIN_SECONDS = 1.15;
export const BURIED_SECONDS = 1.7;
export const SAFE_SECONDS = 1.6;
export const CRATE_RESPAWN = 4;

export const CUP_POINTS = [12, 9, 7, 5, 4, 3, 2, 1];
