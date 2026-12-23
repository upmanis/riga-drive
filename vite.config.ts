import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'es2022' } }); // relative paths: the build works from any folder or host
