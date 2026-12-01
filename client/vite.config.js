import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

import { URL } from 'node:url';

function getVercelApiUrl(env) {
  const apiUrl = process.env.VITE_API_URL || env.VITE_API_URL || '';
  if (!process.env.VERCEL && !process.env.VERCEL_ENV) return apiUrl;

  let parsed;
  try {
    parsed = new URL(apiUrl);
  } catch {
    throw new Error('VITE_API_URL must be an absolute HTTPS API URL when building on Vercel.');
  }

  if (
    parsed.protocol !== 'https:' ||
    !parsed.hostname ||
    parsed.pathname.replace(/\/$/, '') !== '/api' ||
    parsed.search ||
    parsed.hash ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error('VITE_API_URL on Vercel must be an HTTPS origin ending in /api, with no credentials or query string.');
  }
  return parsed.toString().replace(/\/$/, '');
}

export default defineConfig(({ mode }) => {
  getVercelApiUrl(loadEnv(mode, process.cwd(), ''));
  return {
    plugins: [react()],
    assetsInclude: ['**/*.glb'],
    server: {
      port: 4173,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: 'http://localhost:5001',
          changeOrigin: true
        },
        '/uploads': {
          target: 'http://localhost:5001',
          changeOrigin: true
        },
        '/socket.io': {
          target: 'http://localhost:5001',
          changeOrigin: true,
          ws: true
        }
      }
    }
  };
});
