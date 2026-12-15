import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.resolve(__dirname, '..');
const firebaseMockPath = path.resolve(__dirname, 'firebaseMock.ts');

export default defineConfig({
  root: rootDir,
  plugins: [react()],
  resolve: {
    alias: {
      'firebase/app': firebaseMockPath,
      'firebase/auth': firebaseMockPath,
      'firebase/firestore': firebaseMockPath,
      'firebase/storage': firebaseMockPath
    }
  },
  server: {
    strictPort: false
  },
  build: {
    rollupOptions: {
      input: path.resolve(__dirname, 'tour-harness.html')
    }
  }
});
