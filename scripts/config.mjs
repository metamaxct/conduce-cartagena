// Shared settings for fetch.mjs and build.mjs.
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RAW = path.join(ROOT, 'raw');
export const OUT = path.join(ROOT, 'data', 'cartagena.json');

export const BBOX = { south: 37.592, west: -0.996, north: 37.608, east: -0.974 };
export const DEM_PAD = 0.001; // degrees of extra relief around the bbox
export const STEP = 5; // terrain grid step, metres
