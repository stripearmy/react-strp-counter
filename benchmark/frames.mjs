// Counts the frames Chrome really draws in the 1.3 s after an update, from its own trace. JS frame callbacks (the
// other runs) can't see frames the compositor draws while the main thread is busy.
//   node frames.mjs [--n 100]      needs `node run.mjs --serve` running
import {readFileSync, writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {chromium} from 'playwright-core';
import {LIBS} from './src/libs.mjs';

const {values: opt} = parseArgs({options: {n: {type: 'string', default: '100'}, updates: {type: 'string', default: '5'}}});
const WINDOW_US = 1_300_000;
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

const file = new URL(`./results/chrome-n${opt.n}.json`, import.meta.url);
const results = JSON.parse(readFileSync(file, 'utf8'));
for (const {id} of LIBS) {
    const entry = results.results.find((r) => r.id === id);
    if (!entry) continue;
    const browser = await chromium.launch({channel: 'chrome', headless: false, args: ['--window-size=1200,900', '--window-position=40,40']});
    try {
        const page = await (await browser.newContext({viewport: null})).newPage();
        await page.goto(`http://127.0.0.1:4178/run.html?lib=${id}&n=${opt.n}&demo=manual`);
        await page.waitForFunction(() => window.__next, null, {timeout: 60_000});
        const updates = Math.min(Number(opt.updates), entry.updates);
        const counts = [];
        for (let i = 0; i <= updates; i++) {
            await browser.startTracing(page, {categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'devtools.timeline.frame', 'blink.user_timing']});
            await page.evaluate(() => { performance.mark('bench-update'); window.__next(); });
            await page.waitForTimeout(entry.firstFrameMs + 2500);
            const {traceEvents} = JSON.parse((await browser.stopTracing()).toString());
            const mark = traceEvents.find((e) => e.name === 'bench-update');
            const drawn = traceEvents.filter((e) => e.name === 'DrawFrame' && e.pid === mark.pid && e.ts >= mark.ts && e.ts < mark.ts + WINDOW_US);
            if (i) counts.push(drawn.length); // the first is a warm-up
        }
        entry.framesDrawn = median(counts);
        console.log(id, entry.framesDrawn, `(${counts})`);
    } catch (e) {
        console.log(id, 'FAILED', e.message.split('\n')[0]);
    } finally {
        await browser.close();
    }
}
writeFileSync(file, JSON.stringify(results, null, 2));
