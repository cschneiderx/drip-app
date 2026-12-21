import { defineConfig } from 'vitest/config'

const env = {
  VITE_USE_EMULATORS: 'true',
  VITE_FIREBASE_API_KEY: 'demo',
  VITE_FIREBASE_AUTH_DOMAIN: 'localhost',
  VITE_FIREBASE_PROJECT_ID: 'demo-drip',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '1',
  VITE_FIREBASE_APP_ID: '1:1:web:1',
  VITE_FIREBASE_MEASUREMENT_ID: '',
}

// Precisam dos emuladores do Firebase (que precisam de Java). Use `npm run test:rules`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env,
    fileParallelism: false, // os arquivos dividem o mesmo emulador
    testTimeout: 60_000,
    hookTimeout: 30_000,
  },
})
