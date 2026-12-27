// Visual check: node check.mjs out.png (with `node run.mjs --serve` running). Each library mid-animation, then settled.
import {chromium} from 'playwright-core';
import {LIBS} from './src/libs.mjs';

const out = process.argv[2] ?? 'check.png';
const browser = await chromium.launch({channel: 'chrome'});
const info = await Promise.all(LIBS.map(async ({id}) => {
    // Separate contexts, so no page counts as a background tab.
    const page = await (await browser.newContext({viewport: {width: 930, height: 90}})).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    try {
        await page.goto(`http://127.0.0.1:4178/run.html?lib=${id}&n=10&demo=manual`);
        await page.waitForFunction(() => window.__next, null, {timeout: 6000});
        const values = await page.evaluate(() => window.__next());
        await page.waitForTimeout(250);
        const mid = await page.screenshot();
        await page.waitForTimeout(2000);
        const end = await page.screenshot();
        return {id, mid, end, values, errors};
    } catch (e) {
        return {id, errors: [...errors, e.message.split('\n')[0]]};
    }
}));
const img = (b) => `<img src="data:image/png;base64,${b.toString('base64')}"><br>`;
const sheet = await browser.newPage({viewport: {width: 960, height: 1700}});
await sheet.setContent(info.filter((i) => i.mid).map((i) => `<div style="font:12px sans-serif"><b>${i.id}</b> expected
${i.values.slice(0, 5).map((v) => v.toLocaleString('en-US')).join(' | ')}<br>${img(i.mid)}${img(i.end)}</div>`).join(''));
await sheet.screenshot({path: out});
info.forEach((i) => console.log(i.id, i.errors.length ? i.errors : 'no page errors'));
await browser.close();
