// Minifies the stylesheet into dist/css (same cssnano preset the earlier Rollup postcss build used).
import {mkdirSync, readFileSync, writeFileSync, copyFileSync} from 'node:fs';
import postcss from 'postcss';
import cssnano from 'cssnano';

mkdirSync('dist/css', {recursive: true});
const css = readFileSync('src/css/styles.css', 'utf8');
const out = await postcss([cssnano()]).process(css, {from: 'src/css/styles.css', to: 'dist/css/styles.css'});
writeFileSync('dist/css/styles.css', out.css);
copyFileSync('src/css/index.js', 'dist/css/index.js');
console.log('css built:', out.css.length, 'chars');
