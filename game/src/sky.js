// Sky dome, sun, fog and the lights that go with them, set by the course's `look`.
import { BackSide, Color, DirectionalLight, Group, HemisphereLight, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from '../vendor/three.module.min.js';

const SKY_VERTEX = `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAGMENT = `
varying vec3 vDir;
uniform vec3 high; uniform vec3 mid; uniform vec3 low; uniform vec3 sun; uniform vec3 sunDir; uniform float night;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float cloud(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1) * 0.27 + noise(p * 4.3) * 0.15 + noise(p * 9.0) * 0.08; }
void main() {
	vec3 d = normalize(vDir);
	float h = clamp(d.y, 0.0, 1.0);
	vec3 c = mix(low, mid, smoothstep(0.0, 0.22, h));
	c = mix(c, high, smoothstep(0.16, 0.75, h));
	float glow = max(0.0, dot(d, normalize(sunDir)));
	c += sun * (pow(glow, 900.0) * 3.0 + pow(glow, 24.0) * 0.28 * (1.0 - night * 0.6));
	vec2 p = d.xz / (0.16 + h) * 1.5;
	float puff = smoothstep(0.52, 0.78, cloud(p + 3.0)) * smoothstep(0.03, 0.2, h);
	c = mix(c, mix(vec3(1.0), sun, 0.35), puff * 0.75 * (1.0 - night));
	float star = step(0.9965, hash(floor(d.xz / (0.3 + h) * 190.0))) * smoothstep(0.1, 0.4, h);
	float veil = smoothstep(0.35, 0.8, noise(vec2(d.x * 5.0 + sin(d.z * 7.0), h * 1.5))) * smoothstep(0.12, 0.3, h) * (1.0 - smoothstep(0.4, 0.75, h));
	c += night * (vec3(star) + vec3(0.12, 0.8, 0.6) * veil * 0.45);
	gl_FragColor = vec4(c, 1.0);
	#include <colorspace_fragment>
}`;

export function buildSky(look, night) {
	const color = (hex) => new Color(hex);
	const dome = new Mesh(new SphereGeometry(900, 32, 20), new ShaderMaterial({
		side: BackSide,
		depthWrite: false,
		fog: false,
		uniforms: {
			high: { value: color(look.sky[0]) }, mid: { value: color(look.sky[1]) }, low: { value: color(look.sky[2]) },
			sun: { value: color(look.sun) }, sunDir: { value: new Vector3(...look.sunDir) }, night: { value: night ? 1 : 0 },
		},
		vertexShader: SKY_VERTEX,
		fragmentShader: SKY_FRAGMENT,
	}));
	dome.renderOrder = -1;
	return dome;
}

export function buildLights(look) {
	const group = new Group();
	const sun = new DirectionalLight(look.sun, look.power);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.bias = -0.0006;
	sun.shadow.normalBias = 0.06;
	Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 420 });
	const fill = new HemisphereLight(look.air ?? look.sky[1], look.shade, look.fill);
	group.add(sun, sun.target, fill);
	const direction = new Vector3(...look.sunDir).normalize();
	/** Keep the shadow map centred on what the camera is looking at. */
	group.follow = (focus) => {
		sun.target.position.copy(focus);
		sun.position.copy(focus).addScaledVector(direction, 190);
	};
	return group;
}
