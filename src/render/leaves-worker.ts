// Paints the leaves away from the main thread, so that they do not hold up the start. See programs.ts.
import { paintSprays } from './leaves';
const { sizes, outlines } = paintSprays();
postMessage({ sizes, outlines }, { transfer: sizes.map(a => a.buffer) });
