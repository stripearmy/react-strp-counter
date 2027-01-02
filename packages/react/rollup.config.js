import commonjs from '@rollup/plugin-commonjs';
import resolve from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';
import terser from '@rollup/plugin-terser';
import copy from 'rollup-plugin-copy';

// The core (strp-counter) is bundled in, so this package has no runtime dependencies besides React.
// Build packages/core first (npm run build at the repo root does).
export default {
    input: 'src/index.ts',
    output: [
        {
            file: 'dist/react-strp-counter.cjs',
            format: 'cjs',
            exports: 'named',
            sourcemap: false
        },
        {
            file: 'dist/react-strp-counter.esm.js',
            format: 'esm',
            exports: 'named',
            sourcemap: false
        }
    ],
    plugins: [
        resolve(),
        commonjs(),
        typescript({
            tsconfig: './tsconfig.json',
            jsx: 'react',
            declaration: true,
            declarationDir: 'dist/types'
        }),
        copy({
            targets: [
                {src: 'src/css/index.js', dest: 'dist/css'},
                {src: '../core/dist/css/styles.css', dest: 'dist/css'}
            ]
        }),
        terser()
    ],
    external: ['react', 'react-dom', 'react/jsx-runtime']
};
