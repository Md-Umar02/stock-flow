import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { STOCKFLOW_API_PROXY_TARGET } = loadEnv(mode, '.', 'STOCKFLOW_API_PROXY_TARGET');

  return {
    plugins: [react()],
    server: {
      proxy: {
        '^/api(?:/|$)': {
          target: STOCKFLOW_API_PROXY_TARGET || 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
  };
});
