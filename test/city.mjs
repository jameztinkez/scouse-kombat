// Loads the real city for tests.
import { readFileSync } from 'node:fs';
import { Space } from '../src/space.js';
const root = new URL('../public/', import.meta.url), b = readFileSync(new URL('land.bin', root));
export const city = JSON.parse(readFileSync(new URL('city.json', root)));
export const space = new Space(city, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
