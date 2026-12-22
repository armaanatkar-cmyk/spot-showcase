import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 3005,
      proxy: {
        '/api': {
          target: 'http://localhost:8787',
          changeOrigin: true,
          // Ideas/scripts can take 60–120s on Sonnet-class models.
          timeout: 180000,
          proxyTimeout: 180000,
        },
      },
      watch: {
        // The Express server persists workspace state into .spot-data during dev.
        // Ignore those writes so Vite doesn't full-reload the app on every save.
        ignored: ['**/.spot-data/**'],
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('pdfjs-dist')) {
              return 'pdf-reader';
            }
            if (id.includes('/xlsx/')) {
              return 'spreadsheet';
            }
            if (id.includes('react-dom') || id.includes('/react/')) {
              return 'react';
            }
            if (id.includes('@radix-ui/')) {
              return 'radix';
            }
            return undefined;
          },
        },
      },
    },
    define: {
      __OPENROUTER_MODEL_EXTRACT__: JSON.stringify(
        env.OPENROUTER_MODEL_EXTRACT?.trim() || 'anthropic/claude-sonnet-4.6',
      ),
      __OPENROUTER_MODEL_RESEARCH__: JSON.stringify(
        env.OPENROUTER_MODEL_RESEARCH?.trim() || 'perplexity/sonar',
      ),
      __OPENROUTER_MODEL_SCRIPT__: JSON.stringify(
        env.OPENROUTER_MODEL_SCRIPT?.trim() || 'anthropic/claude-sonnet-4.6',
      ),
      __OPENROUTER_MODEL_THUMBNAIL__: JSON.stringify(
        env.OPENROUTER_MODEL_THUMBNAIL?.trim() || 'google/gemini-3-pro-image-preview',
      ),
      __OPENROUTER_MODEL_ASSISTANT__: JSON.stringify(
        env.OPENROUTER_MODEL_ASSISTANT?.trim() || 'anthropic/claude-sonnet-4.6',
      ),
    },
  };
});
