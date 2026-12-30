// Two pages: index.html (the choice and the locals) and metro.html (the metro). They share no code of ours.
import { defineConfig } from 'vite';

export default defineConfig({
  build: { rollupOptions: { input: { index: 'index.html', metro: 'metro.html' } } },
});
