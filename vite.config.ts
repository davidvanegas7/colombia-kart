import { defineConfig } from 'vite';

export default defineConfig({
  // Puerto poco común y fijo: si está ocupado, Vite falla en vez de cambiar de puerto
  // (así nunca se cruza con otro proyecto en el mismo puerto).
  server: { host: true, port: 5199, strictPort: true },
  preview: { host: true, port: 4173 },
  build: {
    target: 'es2020',
    // Babylon.js pesa bastante; se puede optimizar después con imports profundos.
    chunkSizeWarningLimit: 8000,
  },
});
