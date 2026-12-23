// Small geometry helpers shared by the models: merge coloured parts, ribbons along a path, canvas textures.
import { BufferGeometry, CanvasTexture, Color, Euler, Float32BufferAttribute, Matrix4, MeshStandardMaterial, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3 } from '../vendor/three.module.min.js';
import { pointAt } from './track.js';

/** Merge [geometry, colour, matrix] parts into one vertex-coloured geometry. */
export function mergeParts(parts) {
	const position = [];
	const normal = [];
	const color = [];
	const tint = new Color();
	for (const [source, hex, matrix] of parts) {
		const g = source.index ? source.toNonIndexed() : source.clone();
		if (matrix) g.applyMatrix4(matrix);
		position.push(...g.attributes.position.array);
		normal.push(...g.attributes.normal.array);
		tint.set(hex);
		for (let i = 0; i < g.attributes.position.count; i += 1) color.push(tint.r, tint.g, tint.b);
	}
	const merged = new BufferGeometry();
	merged.setAttribute('position', new Float32BufferAttribute(position, 3));
	merged.setAttribute('normal', new Float32BufferAttribute(normal, 3));
	merged.setAttribute('color', new Float32BufferAttribute(color, 3));
	return merged;
}

export function place(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
	return new Matrix4().compose(
		new Vector3(x, y, z),
		new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
		new Vector3(sx, sy, sz),
	);
}

/**
 * A ribbon following `path` from s0 for `length` metres. `profile` lists [d, lift] across it; `shade(s, i)`
 * optionally colours each vertex.
 */
export function ribbon(path, s0, length, profile, { step = 2, tile = 16, shade = null } = {}) {
	const rows = Math.max(2, Math.round(length / step) + 1);
	const position = [];
	const uv = [];
	const color = [];
	const index = [];
	for (let r = 0; r < rows; r += 1) {
		const along = (r / (rows - 1)) * length;
		profile.forEach(([d, lift], i) => {
			const p = pointAt(path, s0 + along, typeof d === 'function' ? d(along) : d);
			position.push(p.x, p.y + (typeof lift === 'function' ? lift(along, p) : lift), p.z);
			uv.push(i / (profile.length - 1), along / tile);
			if (shade) color.push(...shade(along, i));
		});
		if (r === 0) continue;
		for (let i = 0; i < profile.length - 1; i += 1) {
			const a = (r - 1) * profile.length + i;
			const b = a + profile.length;
			index.push(a, a + 1, b, b, a + 1, b + 1);
		}
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new Float32BufferAttribute(position, 3));
	g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
	if (shade) g.setAttribute('color', new Float32BufferAttribute(color, 3));
	g.setIndex(index);
	g.computeVertexNormals();
	const n = g.attributes.normal;
	if (n.getY(0) < 0) {
		for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
		g.setIndex(index);
		g.computeVertexNormals();
	}
	return g;
}

export function paintTexture(width, height, draw, repeat = false) {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	draw(canvas.getContext('2d'), width, height);
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 8;
	if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
	return texture;
}

/** Cheap repeatable value noise in 0..1. */
export function noise2(x, z) {
	const xi = Math.floor(x);
	const zi = Math.floor(z);
	const hash = (a, b) => {
		const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
		return v - Math.floor(v);
	};
	const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
	const v = (z - zi) ** 2 * (3 - 2 * (z - zi));
	const top = hash(xi, zi) + (hash(xi + 1, zi) - hash(xi, zi)) * u;
	const low = hash(xi, zi + 1) + (hash(xi + 1, zi + 1) - hash(xi, zi + 1)) * u;
	return top + (low - top) * v;
}

export function smooth(low, high, value) {
	const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
	return t * t * (3 - 2 * t);
}

/** Matte materials: one flat colour, or the colours painted into the geometry. */
export const plain = (color, roughness) => new MeshStandardMaterial({ color, roughness });
export const dyed = (roughness) => new MeshStandardMaterial({ vertexColors: true, roughness });
