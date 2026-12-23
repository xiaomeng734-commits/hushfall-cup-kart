// Builds the 3D world for one race and draws it: mountain, road, slabs, karts, crates, effects and camera.
import { Fog, NeutralToneMapping, PCFSoftShadowMap, PMREMGenerator, Scene, WebGLRenderer } from '../vendor/three.module.min.js';
import { createRandom } from './random.js';
import { buildMountain, shapeTerrain } from './mountain.js';
import { buildRoadside } from './roadside.js';
import { buildLights, buildSky } from './sky.js';
import { buildKartModel, poseKart } from './kartModel.js';
import { createAvalancheView } from './avalancheView.js';
import { createItemModels } from './itemModels.js';
import { createEffects } from './effects.js';
import { createChaseCamera } from './chaseCamera.js';

export function createRenderer(canvas) {
	const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFSoftShadowMap;
	renderer.toneMapping = NeutralToneMapping;
	renderer.toneMappingExposure = 1.0;
	return renderer;
}

export function buildStage(renderer, race) {
	const { track } = race;
	const { look } = track.course;
	const night = track.course.id === 'moraine';
	const random = createRandom(track.course.seed);
	const scene = new Scene();
	const sky = buildSky(look, night);
	const reflections = new PMREMGenerator(renderer);
	const skyOnly = new Scene();
	skyOnly.add(sky);
	scene.environment = reflections.fromScene(skyOnly).texture;
	scene.environmentIntensity = night ? 0.5 : 0.42;
	scene.add(sky);
	scene.fog = new Fog(look.fog, 90, look.fogFar);
	const lights = buildLights(look);
	const terrain = shapeTerrain(track);
	const avalanche = createAvalancheView(track, terrain, random);
	const items = createItemModels(race);
	const effects = createEffects(night);
	const chase = createChaseCamera();
	const models = race.karts.map((kart) => buildKartModel(kart.driver));
	scene.add(lights, buildMountain(track, terrain), buildRoadside(track, terrain, random), avalanche.group, items.group, effects.group, ...models);

	function resize() {
		const { clientWidth: width, clientHeight: height } = renderer.domElement;
		renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
		renderer.setSize(width, height, false);
		chase.camera.aspect = width / height;
	}
	resize();

	return {
		camera: chase.camera,
		resize,
		onEvent(event) {
			effects.onEvent(event);
			chase.onEvent(event, race);
		},
		/** Move everything to the race's current state, `dt` seconds after the last frame. */
		update(time, dt, snap = false) {
			race.karts.forEach((kart, i) => poseKart(models[i], kart, time));
			avalanche.update(race.slabs, time);
			items.update(time);
			chase.update(race, dt, snap);
			if (race.player.finished) effects.confetti(race.player);
			effects.update(race, chase.camera, dt, renderer.domElement.height);
			sky.position.copy(chase.camera.position);
			lights.follow(chase.focus);
		},
		draw() {
			renderer.render(scene, chase.camera);
		},
		dispose() {
			scene.traverse((o) => {
				o.geometry?.dispose();
				for (const m of [o.material].flat()) m?.map?.dispose();
			});
			reflections.dispose();
		},
	};
}
