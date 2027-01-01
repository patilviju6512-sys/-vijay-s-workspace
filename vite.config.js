import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use React's automatic JSX runtime so components do not need
// to import the React namespace just to render JSX.
export default defineConfig({
  plugins: [react({ jsxRuntime: 'automatic' })],
  esbuild: {
    jsx: 'automatic',
  },
  build: {
    sourcemap: true,
  },
});
