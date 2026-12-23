// The painted pictures in game/art: loaded once before the first frame, then handed out as textures or icons.
import { RepeatWrapping, SRGBColorSpace, Texture } from '../vendor/three.module.min.js';
import { ITEMS } from './items.js';

const SURFACES = ['barrier', 'boost-pad', 'bridge-arrows', 'checks', 'cracks', 'crate', 'danger', 'finish-banner'];
const pictures = new Map();

export function loadArt() {
	return Promise.all([...SURFACES, ...Object.keys(ITEMS)].map((name) => {
		const image = new Image();
		image.src = `art/${name}.png`;
		pictures.set(name, image);
		return image.decode();
	}));
}

/** A painted surface as a repeating texture. */
export function artTexture(name) {
	const texture = new Texture(pictures.get(name));
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 8;
	texture.wrapS = texture.wrapT = RepeatWrapping;
	texture.needsUpdate = true;
	return texture;
}

/** The picture of an item, for the screen. */
export const itemIcon = (id) => `<img src="art/${id}.png" alt="">`;
