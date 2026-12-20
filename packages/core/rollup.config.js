import {copyFileSync} from 'fs';
import typescript from '@rollup/plugin-typescript';
import terser from '@rollup/plugin-terser';
import {dts} from 'rollup-plugin-dts';

export default [
    {
        input: 'src/index.ts',
        output: [
            {file: 'dist/strp-counter.cjs', format: 'cjs', exports: 'named', sourcemap: false},
            {file: 'dist/strp-counter.esm.js', format: 'esm', exports: 'named', sourcemap: false},
        ],
        plugins: [typescript({tsconfig: './tsconfig.json', declaration: false}), terser()],
    },
    // One self-contained declaration file, with a .d.cts twin so `require` gets CJS types.
    {
        input: 'src/index.ts',
        output: {file: 'dist/types/index.d.ts', format: 'es'},
        plugins: [
            dts(),
            {
                name: 'cts-twin',
                writeBundle() {
                    copyFileSync('dist/types/index.d.ts', 'dist/types/index.d.cts');
                },
            },
        ],
    },
];
