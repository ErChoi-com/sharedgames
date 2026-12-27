import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // The gallery offers the kit's files for download, so they must stay files, also the small ones.
    assetsInlineLimit: 0,
    rolldownOptions: { input: ['index.html', 'assets.html', 'nodes.html', 'bench.html'] },
  },
});
