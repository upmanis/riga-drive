// Lets node read the TypeScript of the game, whose imports leave out the ending: import this before a dynamic import of src/.
import { registerHooks } from 'node:module';

registerHooks({ resolve: (name, from, next) => next(/^\.{1,2}\/(.*\/)?[^/.]+$/.test(name) ? `${name}.ts` : name, from) });
