import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/cnf_2k27_trip/',
  plugins: [react(), tailwindcss()],
});
