// Bundles one page script per library (so no library's code or CSS affects another) and measures bundle sizes.
// --local benchmarks the counter from this repo's source instead of the published npm version.
import {build} from 'esbuild';
import {copyFileSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LIBS} from './src/libs.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const local = process.argv.includes('--local');
const packages = join(root, '../packages');

const common = {
    bundle: true,
    minify: true,
    jsx: 'automatic',
    absWorkingDir: root,
    logLevel: 'warning',
    // Old IE hacks in the odometer theme, and the optional Wrapper export.
    logOverride: {'css-syntax-error': 'silent', 'import-is-undefined': 'silent'},
    define: {'process.env.NODE_ENV': '"production"'},
    nodePaths: [join(root, 'node_modules')],
    alias: local ? {
        'react-strp-counter/css': join(packages, 'core/src/css/styles.css'),
        'react-strp-counter': join(packages, 'react/src/index.ts'),
        'strp-counter': join(packages, 'core/src/index.ts'),
    } : {},
};

rmSync(dist, {recursive: true, force: true});
mkdirSync(join(dist, 'libs'), {recursive: true});

const sizes = {};
for (const {id} of LIBS) {
    const stdin = (contents) => ({contents, resolveDir: join(root, 'src'), loader: 'tsx'});
    await build({
        ...common,
        stdin: stdin(`import * as lib from './libs/${id}'; import {start} from './main'; start('${id}', lib.default, (lib as any).Wrapper);`),
        outfile: join(dist, 'libs', `${id}.js`),
    });
    // Size of what the library adds to an app that already has React, CSS included.
    const {outputFiles} = await build({
        ...common,
        entryPoints: [join(root, 'src/libs', `${id}.tsx`)],
        external: ['react', 'react-dom', 'react/jsx-runtime'],
        format: 'esm',
        outdir: join(dist, 'size'),
        write: false,
    });
    sizes[id] = {gzip: outputFiles.reduce((s, f) => s + gzipSync(f.contents, {level: 9}).length, 0)};
}

await build({...common, entryPoints: ['src/probe.ts'], outfile: join(dist, 'probe.js')});
await build({...common, entryPoints: ['src/index.ts'], format: 'esm', outfile: join(dist, 'index.js'), define: {SIZES: JSON.stringify(sizes)}});
writeFileSync(join(dist, 'sizes.json'), JSON.stringify({local, sizes}, null, 2));
for (const f of ['index.html', 'run.html']) copyFileSync(join(root, 'src', f), join(dist, f));
console.log(Object.entries(sizes).map(([k, v]) => `${k}: ${(v.gzip / 1024).toFixed(1)} KB`).join('\n'));
