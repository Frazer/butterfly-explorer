import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` writes one self-contained dist/index.html that opens with a double-click.
export default defineConfig({
  plugins: [viteSingleFile()],
  server: { port: 5173, strictPort: false },
  build: { chunkSizeWarningLimit: 2000 },
});
