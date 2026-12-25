// Stops npm run build if the city in public/world/ was last built with --near: most of its tiles may then be from older code.
import { existsSync, readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
/** there as long as the city is only partly up to date */ export const NEAR_ONLY = new URL('../node_modules/.cache/near-only', import.meta.url);
if (process.argv[1] === fileURLToPath(import.meta.url) && existsSync(NEAR_ONLY)) { console.error(`Only the tiles ${readFileSync(NEAR_ONLY, 'utf8')} of the city are up to date. Run npm run cities first.`); process.exit(1); }
