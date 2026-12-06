import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

import { URL } from 'node:url';

function validateProductionApiUrl(apiUrl, source) {
  let parsed;
  try {
    parsed = new URL(apiUrl);
  } catch {
    throw new Error(`${source} must be an absolute HTTPS API URL ending in /api.`);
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
    throw new Error(`${source} must be an HTTPS origin ending in /api, with no credentials or query string.`);
  }
  return parsed.toString().replace(/\/$/, '');
}

function getDeploymentApiUrl(env, mode) {
  const apiUrl = process.env.VITE_API_URL || env.VITE_API_URL || '';
  if (mode === 'electron') return validateProductionApiUrl(apiUrl, 'VITE_API_URL for the Electron build');
  if (!process.env.VERCEL && !process.env.VERCEL_ENV) return apiUrl;
  return validateProductionApiUrl(apiUrl, 'VITE_API_URL on Vercel');
}

function emitPwaPrecacheManifest() {
  return {
    name: 'campuspulse-pwa-precache-manifest',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter((fileName) => fileName.startsWith('assets/') && !fileName.endsWith('.map'))
        .map((fileName) => `/${fileName}`);
      this.emitFile({
        type: 'asset',
        fileName: 'precache-manifest.json',
        source: JSON.stringify(assets)
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  getDeploymentApiUrl(loadEnv(mode, process.cwd(), ''), mode);
  return {
    plugins: [react(), emitPwaPrecacheManifest()],
    define: {
      __CAMPUSPULSE_BUILD_ID__: JSON.stringify(Date.now().toString(36))
    },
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
