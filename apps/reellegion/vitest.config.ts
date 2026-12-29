import { defineConfig } from 'vitest/config'
export default defineConfig({
  define: { __PLAYGAMA__: false },
  test: { environment: 'node', testTimeout: 180000 },
})
