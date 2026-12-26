// The types of aircraft on the apron by their short names.
import a220 from './a220.mjs';
import { heli } from './heli.mjs';
import { a320, b738, bizjet, tu134 } from './jets.mjs';
import { an24, atr72 } from './props.mjs';

export const SPECS = Object.fromEntries([a220, b738, a320, atr72, bizjet, tu134, an24, heli].map(t => [t.id, t]));
