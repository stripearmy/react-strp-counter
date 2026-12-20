import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';

export default defineConfig({
    esbuild: {
        jsx: 'automatic',
    },
    resolve: {
        // Tests run against the core's source, so they never depend on a stale build.
        alias: {
            'strp-counter': fileURLToPath(new URL('./packages/core/src/index.ts', import.meta.url)),
        },
    },
    test: {
        environment: 'jsdom',
        include: ['packages/*/test/**/*.test.{ts,tsx}'],
        restoreMocks: true,
    },
});
