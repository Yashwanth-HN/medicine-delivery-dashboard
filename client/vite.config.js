import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Same-origin in dev too, so the httpOnly session cookie just works.
    proxy: { '/api': 'http://localhost:4000' },
    // Allow importing ../shared/validation.js
    fs: { allow: ['..'] },
  },
});
