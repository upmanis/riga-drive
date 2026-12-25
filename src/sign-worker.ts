// Paints the advertisements on the trams away from the main thread, so that they hold up neither the start nor the drive. See renderer.ts.
import { lateSigns } from './signs';
for (const [x, y, d] of lateSigns()) postMessage([x, y, d.width, d.height, d.data.buffer], { transfer: [d.data.buffer] });
postMessage(null);
