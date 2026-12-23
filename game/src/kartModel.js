// One kart and its driver: chunky snow tyres, a brass alphorn down the side, a bobble hat and a scarf in the
// driver's own colours, so all eight can be told apart from behind at a glance.
import { AdditiveBlending, BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, Vector2 } from '../vendor/three.module.min.js';
import { dyed, mergeParts, paintTexture, place, plain } from './shapes.js';

function roundedBox(width, height, depth, radius) {
	const w = width / 2 - radius;
	const d = depth / 2 - radius;
	const shape = new Shape();
	shape.absarc(w, d, radius, 0, Math.PI / 2);
	shape.absarc(-w, d, radius, Math.PI / 2, Math.PI);
	shape.absarc(-w, -d, radius, Math.PI, Math.PI * 1.5);
	shape.absarc(w, -d, radius, Math.PI * 1.5, Math.PI * 2);
	const bevel = Math.min(radius * 0.6, height * 0.35);
	const g = new ExtrudeGeometry(shape, { depth: height - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 6 });
	g.rotateX(-Math.PI / 2);
	g.translate(0, bevel, 0);
	g.scale(width / (width + bevel * 2), 1, depth / (depth + bevel * 2));
	return g;
}

function bodyGeometry(driver) {
	const { body, trim } = driver;
	return mergeParts([
		[roundedBox(1.5, 0.42, 2.7, 0.35), body, place(0, 0.32, 0.05)],
		[new SphereGeometry(0.62, 20, 14), body, place(0, 0.62, 1.25, 0, 0, 0, 1.05, 0.55, 1.15)],
		[new SphereGeometry(0.2, 12, 10), trim, place(0, 0.7, 1.86)],
		[new CapsuleGeometry(0.27, 1.05, 6, 14), trim, place(0.86, 0.55, -0.02, Math.PI / 2)],
		[new CapsuleGeometry(0.27, 1.05, 6, 14), trim, place(-0.86, 0.55, -0.02, Math.PI / 2)],
		[roundedBox(1.25, 0.72, 0.42, 0.18), body, place(0, 0.7, -1.0, -0.12)],
		[roundedBox(1.95, 0.16, 0.6, 0.12), trim, place(0, 1.52, -1.32, 0.12)],
		[new BoxGeometry(0.1, 0.62, 0.3), '#1b2038', place(0.55, 1.2, -1.24)],
		[new BoxGeometry(0.1, 0.62, 0.3), '#1b2038', place(-0.55, 1.2, -1.24)],
		[new CylinderGeometry(0.1, 0.13, 0.55, 10), '#3a405c', place(0.42, 0.42, -1.5, Math.PI / 2 - 0.2)],
		[new CylinderGeometry(0.1, 0.13, 0.55, 10), '#3a405c', place(-0.42, 0.42, -1.5, Math.PI / 2 - 0.2)],
		[new TorusGeometry(0.24, 0.05, 8, 18), '#1b2038', place(0, 1.12, 0.52, -0.6)],
	]);
}

function hornGeometry() {
	const points = [[0.045, 0], [0.05, 0.9], [0.07, 1.5], [0.12, 1.9], [0.22, 2.15], [0.34, 2.28], [0.3, 2.25], [0.1, 1.95]];
	return new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 18);
}

function driverGeometry(driver) {
	const { hat, trim, body } = driver;
	return mergeParts([
		[new CapsuleGeometry(0.33, 0.42, 6, 14), body, place(0, 1.12, -0.42)],
		[new CapsuleGeometry(0.11, 0.5, 4, 8), body, place(0.36, 1.16, -0.1, -1.05, 0, -0.35)],
		[new CapsuleGeometry(0.11, 0.5, 4, 8), body, place(-0.36, 1.16, -0.1, -1.05, 0, 0.35)],
		[new SphereGeometry(0.13, 10, 8), '#ffffff', place(0.25, 1.24, 0.26)],
		[new SphereGeometry(0.13, 10, 8), '#ffffff', place(-0.25, 1.24, 0.26)],
		[new SphereGeometry(0.4, 22, 16), '#ffd9b8', place(0, 1.82, -0.4)],
		[new SphereGeometry(0.43, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hat, place(0, 1.88, -0.42, -0.12)],
		[new TorusGeometry(0.4, 0.095, 10, 24), '#ffffff', place(0, 1.9, -0.42, Math.PI / 2 - 0.12)],
		[new SphereGeometry(0.19, 12, 10), '#ffffff', place(0, 2.42, -0.47)],
		[new TorusGeometry(0.3, 0.11, 10, 20), trim, place(0, 1.48, -0.4, Math.PI / 2)],
		[new CapsuleGeometry(0.13, 0.34, 4, 10), '#1b2038', place(0, 1.84, -0.05, 0, 0, Math.PI / 2)],
		[new SphereGeometry(0.07, 8, 8), '#f29a77', place(0, 1.72, 0.0)],
	]);
}

function wheelGeometry(radius, width) {
	const parts = [
		[new CylinderGeometry(radius, radius, width, 20), '#161a2e', place(0, 0, 0, 0, 0, Math.PI / 2)],
		[new CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.04, 14), '#ffffff', place(0, 0, 0, 0, 0, Math.PI / 2)],
		[new CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.08, 8), '#ff6a1f', place(0, 0, 0, 0, 0, Math.PI / 2)],
	];
	for (let i = 0; i < 12; i += 1) {
		const a = (i / 12) * Math.PI * 2;
		parts.push([new BoxGeometry(width * 0.96, 0.1, 0.1), '#2b3150', place(0, Math.cos(a) * radius, Math.sin(a) * radius, a)]);
	}
	return mergeParts(parts);
}

function numberPlate(driver) {
	const map = paintTexture(256, 160, (g, w, h) => {
		g.fillStyle = '#ffffff';
		g.fillRect(0, 0, w, h);
		g.fillStyle = '#141a33';
		g.font = 'italic 800 158px Barlow Condensed, sans-serif';
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.fillText(String(driver.number), w / 2 - 6, h / 2 + 10);
	});
	const plate = new Mesh(new PlaneGeometry(0.92, 0.58), new MeshStandardMaterial({ map, roughness: 0.6, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.2 }));
	plate.position.set(0, 0.98, -1.3);
	plate.rotation.y = Math.PI;
	return plate;
}

const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05 });
const cloth = dyed(0.85);
const rubber = dyed(0.8);
const brass = new MeshStandardMaterial({ color: '#ffc23a', roughness: 0.22, metalness: 0.85, side: DoubleSide });
const flame = new MeshBasicMaterial({ color: '#ffb02e', transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false });
const bubble = new MeshStandardMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false });

export function buildKartModel(driver) {
	const root = new Group();
	const chassis = new Group();
	root.add(chassis);
	chassis.add(new Mesh(bodyGeometry(driver), paint), new Mesh(driverGeometry(driver), cloth), numberPlate(driver));
	const horn = new Mesh(hornGeometry(), brass);
	horn.position.set(1.02, 0.95, -1.35);
	horn.rotation.set(Math.PI / 2 - 0.16, 0, 0);
	chassis.add(horn);
	const scarf = new Mesh(new BoxGeometry(0.24, 0.07, 1.1).translate(0, 0, -0.55), plain(driver.trim, 0.9));
	scarf.position.set(0.16, 1.5, -0.66);
	chassis.add(scarf);
	const front = wheelGeometry(0.42, 0.4);
	const rear = wheelGeometry(0.54, 0.56);
	const wheels = [[0.92, 0.42, 1.0, front], [-0.92, 0.42, 1.0, front], [0.98, 0.54, -0.92, rear], [-0.98, 0.54, -0.92, rear]].map(([x, y, z, g]) => {
		const wheel = new Mesh(g, rubber);
		wheel.rotation.order = 'YXZ';
		wheel.position.set(x, y, z);
		root.add(wheel);
		return wheel;
	});
	const flames = [-0.42, 0.42].map((x) => {
		const jet = new Mesh(new ConeGeometry(0.26, 1.7, 12).translate(0, 0.85, 0), flame.clone());
		jet.position.set(x, 0.46, -1.7);
		jet.rotation.x = -Math.PI / 2;
		jet.visible = false;
		chassis.add(jet);
		return jet;
	});
	const shield = new Mesh(new SphereGeometry(2.1, 24, 16), bubble);
	shield.position.y = 1;
	shield.visible = false;
	const blade = new Mesh(roundedBox(2.7, 0.9, 0.3, 0.12), plain('#ff8a1f', 0.4));
	blade.position.set(0, 0.1, 2.15);
	blade.visible = false;
	root.add(shield, blade);
	root.traverse((o) => {
		if (o.isMesh && !o.material.transparent) {
			o.castShadow = true;
			o.receiveShadow = true;
		}
	});
	root.scale.setScalar(1.16);
	root.parts = { chassis, wheels, flames, scarf, shield, blade, horn };
	return root;
}

const FLAME_COLORS = ['#58d8ff', '#ffb02e', '#ff4f8b'];

/** Pose the model from the kart's simulated state. */
export function poseKart(model, kart, time) {
	const { chassis, wheels, flames, scarf, shield, blade, horn } = model.parts;
	model.position.set(kart.x, kart.y + 0.08, kart.z);
	const spun = kart.spin > 0 ? 1 - kart.spin / kart.spinTotal : 0;
	const spinAngle = kart.spin > 0 ? Math.PI * 2 * (1 - (1 - spun) ** 2) : 0;
	model.rotation.y = kart.heading + spinAngle - kart.drift * 0.38;
	const lean = kart.drift ? kart.drift * 0.13 : kart.steer * 0.05;
	chassis.rotation.z += (lean - chassis.rotation.z) * 0.2;
	chassis.rotation.x = kart.boost > 0 ? -0.06 : 0;
	chassis.position.y = Math.sin(time * 31 + kart.index) * 0.012 * Math.min(1, kart.speed / 10) + (kart.boost > 0 ? 0.05 : 0);
	const roll = time * kart.speed * 2.1;
	wheels.forEach((wheel, i) => {
		wheel.rotation.x = roll;
		wheel.rotation.y = i < 2 ? -kart.steer * 0.42 + kart.drift * 0.3 : 0;
	});
	scarf.rotation.set(0.12 + Math.sin(time * 17 + kart.index) * 0.16, Math.sin(time * 11 + kart.index) * 0.25, 0);
	const hot = kart.boost > 0 || kart.lift > 0;
	flames.forEach((jet) => {
		jet.visible = hot;
		jet.material.color.set(FLAME_COLORS[kart.boostTier] ?? FLAME_COLORS[0]);
		jet.scale.set(1, 0.8 + Math.sin(time * 60 + kart.index) * 0.25 + kart.boostTier * 0.3, 1);
	});
	horn.scale.setScalar(1 + (kart.item === 'alphorn' ? 0.12 : 0));
	shield.visible = kart.parka > 0;
	blade.visible = kart.plough > 0;
}
