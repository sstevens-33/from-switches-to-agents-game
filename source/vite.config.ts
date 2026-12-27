import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The release must be one HTML file that works from a double-click (file://).
export default defineConfig({
  plugins: [viteSingleFile()],
});
