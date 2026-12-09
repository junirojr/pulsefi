import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function resolveSupabaseConnectOrigin(supabaseUrl) {
  if (!supabaseUrl) return 'https://*.supabase.co';
  try {
    return new URL(supabaseUrl).origin;
  } catch {
    return 'https://*.supabase.co';
  }
}

function buildProductionCsp(env) {
  const configuredSupabaseUrl = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseOrigin = resolveSupabaseConnectOrigin(configuredSupabaseUrl);
  const connectSources = [
    "'self'",
    supabaseOrigin,
    'https://economia.awesomeapi.com.br',
    'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com',
    'https://firestore.googleapis.com',
    'https://api.emailjs.com',
    'https://api.coingecko.com',
    'https://brapi.dev',
  ];

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    "script-src 'self'",
    "worker-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    `connect-src ${connectSources.join(' ')}`,
    'upgrade-insecure-requests',
  ].join('; ');
}

function createProductionCspPlugin(env) {
  return {
    name: 'pulsefi-production-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: buildProductionCsp(env),
          },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  return {
    plugins: [react(), createProductionCspPlugin(env)],
    base: './',
    build: {
      rollupOptions: {
        output: {
          manualChunks(moduleId) {
            if (
              moduleId.includes('node_modules/recharts') ||
              moduleId.includes('node_modules/d3-')
            ) {
              return 'charts-vendor';
            }
            if (moduleId.includes('node_modules/lucide-react')) {
              return 'icons-vendor';
            }
            if (moduleId.includes('node_modules/react')) {
              return 'react-vendor';
            }
            return undefined;
          },
        },
      },
    },
    test: {
      environment: 'node',
      exclude: ['node_modules/**', 'dist/**', 'e2e/**'],
    },
  };
});
