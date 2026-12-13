import {Surface as Base} from '../v4.1/surface.js';
export class Surface extends Base {
  static index = new URL('./assets/runtime/index.json',import.meta.url);
  static geometry = new URL('./assets/runtime/geometry.gz',import.meta.url);
  static paint = new URL('./assets/runtime/paint.gz',import.meta.url);
}
