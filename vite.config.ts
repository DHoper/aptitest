import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

// base './'：用相對路徑，部署在任何網址（GitHub Pages 子路徑、自有網域）都能用
export default defineConfig({ base: './', plugins: [react(), tailwind()] });
