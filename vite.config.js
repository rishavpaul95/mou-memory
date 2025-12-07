import { defineConfig } from 'vite';

// allowed host to https://mou.rishav.life

export default defineConfig({
  root: '.',
  publicDir: 'public',
  build: {
    outDir: 'dist',
  },
  server: {
    port: 3000,
    open: true,
    allowedHosts: ['mou.rishav.life']
  }
});