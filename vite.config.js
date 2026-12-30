import { defineConfig } from 'vite';
// Relative paths, so the build works at any address, including github.io/<repo>/.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1200 } });
