import { defineConfig } from 'vitest/config';

// Separate config for live-content checks (`npm run check:selection-contract-live`).
// Kept out of the default suite: these files end in .check.ts, which the
// default vitest include (*.test.ts / *.spec.ts) never matches.
export default defineConfig({
  test: {
    include: ['integration-tests/selection-contract-live.check.ts'],
    testTimeout: 60_000,
  },
});
