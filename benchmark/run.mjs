// Serves the benchmark and runs it in real, visible browsers (macOS).
//   node run.mjs --serve                                 just serve the page
//   node run.mjs --browsers ios-sim [--udid ...]          Safari in a booted iOS Simulator (checks behaviour, not iPhone speed)
//   node run.mjs --browsers iphone                       prints a URL to open on a phone on the same Wi-Fi, then waits
//   node run.mjs --browsers chrome,firefox,safari --n 100 [--cpu 4] [--updates 5] [--libs strp,countup]
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {cpus, networkInterfaces, tmpdir} from 'node:os';
import {dirname, extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {LIBS} from './src/libs.mjs';

const {values: opt} = parseArgs({
    options: {
        serve: {type: 'boolean'},
        browsers: {type: 'string', default: 'chrome'},
        n: {type: 'string', default: '100'},
        updates: {type: 'string', default: '5'},
        cpu: {type: 'string', default: '1'},
        libs: {type: 'string', default: LIBS.map((l) => l.id).join(',')},
        tag: {type: 'string', default: ''}, // suffix for the results file, to keep an experiment separate
        port: {type: 'string', default: '4178'},
        udid: {type: 'string', default: 'booted'}, // which simulator, for --browsers ios-sim
    },
});

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json'};
let onResult = () => {};

const server = createServer((req, res) => {
    // Cross-origin isolation gives performance.now() its best resolution in every browser.
    const headers = {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
        'Cache-Control': 'no-store',
    };
    const path = normalize(new URL(req.url, 'http://localhost').pathname);
    if (req.method === 'POST' && path === '/results') {
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
            res.writeHead(204, headers).end();
            onResult(JSON.parse(body));
        });
        return;
    }
    try {
        const file = join(dist, path === '/' ? 'index.html' : path);
        const data = readFileSync(file);
        res.writeHead(200, {...headers, 'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(data);
    } catch {
        res.writeHead(404, headers).end();
    }
});
// Reachable from the local network only when a phone has to connect.
const phone = opt.browsers.split(',').includes('iphone');
await new Promise((r) => server.listen(Number(opt.port), phone ? '0.0.0.0' : '127.0.0.1', r));
const origin = `http://127.0.0.1:${opt.port}`;

const launch = {
    async chrome(url) {
        const {chromium} = await import('playwright-core');
        const browser = await chromium.launch({
            channel: 'chrome',
            headless: false,
            args: ['--window-size=1200,900', '--window-position=40,40'],
        });
        const page = await (await browser.newContext({viewport: null})).newPage();
        page.on('pageerror', (e) => console.error('page error:', e.message));
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Performance.enable');
        if (opt.cpu !== '1') await cdp.send('Emulation.setCPUThrottlingRate', {rate: Number(opt.cpu)});
        await page.exposeFunction('__chromeMetrics', async () => {
            const {metrics} = await cdp.send('Performance.getMetrics');
            const get = (k) => metrics.find((m) => m.name === k)?.value ?? 0;
            return {
                scriptMs: get('ScriptDuration') * 1000,
                styleMs: get('RecalcStyleDuration') * 1000,
                layoutMs: get('LayoutDuration') * 1000,
                taskMs: get('TaskDuration') * 1000,
                layoutCount: get('LayoutCount'),
            };
        });
        await page.goto(url);
        return () => browser.close();
    },
    async firefox(url) {
        const profile = mkdtempSync(join(tmpdir(), 'bench-firefox-'));
        writeFileSync(join(profile, 'user.js'), [
            'user_pref("browser.shell.checkDefaultBrowser", false);',
            'user_pref("browser.aboutwelcome.enabled", false);',
            'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
            'user_pref("app.update.enabled", false);',
        ].join('\n'));
        const child = spawn('/Applications/Firefox.app/Contents/MacOS/firefox',
            ['--new-instance', '--profile', profile, '--width', '1200', '--height', '900', url], {stdio: 'ignore'});
        return async () => {
            child.kill();
            await new Promise((r) => child.once('exit', r));
            rmSync(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 200});
        };
    },
    async safari(url) {
        spawn('open', ['-a', 'Safari', url], {stdio: 'ignore'});
        return async () => {}; // leaves its tab open, showing the results
    },
    async 'ios-sim'(url) {
        spawn('xcrun', ['simctl', 'openurl', opt.udid, url], {stdio: 'inherit'});
        return async () => {};
    },
    async iphone(url) {
        const ip = Object.values(networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal)?.address;
        console.log(`Open this on the phone and keep the screen on:\n${url.replace('127.0.0.1', ip)}`);
        return async () => {};
    },
};

if (opt.serve) {
    console.log(`Open ${origin} (Ctrl+C to stop)`);
} else {
    const build = JSON.parse(readFileSync(join(dist, 'sizes.json'), 'utf8'));
    mkdirSync(join(root, 'results'), {recursive: true});
    const failed = [];
    for (const browser of opt.browsers.split(',')) {
        if (opt.cpu !== '1' && browser !== 'chrome') throw new Error('--cpu only works in Chrome');
        const label = `${browser}-n${opt.n}${opt.cpu === '1' ? '' : `-cpu${opt.cpu}x`}${opt.tag && `-${opt.tag}`}`;
        const ids = opt.libs.split(',');
        const q = new URLSearchParams({lib: ids[0], n: opt.n, updates: opt.updates, queue: opt.libs, label});
        const started = Date.now();
        let timer;
        const result = new Promise((resolve, reject) => {
            onResult = (r) => r.label === label && resolve(r);
            timer = setTimeout(() => reject(new Error(`${label}: no result in time`)), browser === 'iphone' ? 3_600_000 : 480_000);
        });
        result.catch(() => {});
        let close;
        try {
            close = await launch[browser](`${origin}/run.html?${q}`);
            const data = await result;
            const out = {date: new Date().toISOString(), cpu: cpus()[0].model, cpuSlowdown: Number(opt.cpu), ...build, ...data};
            writeFileSync(join(root, 'results', `${label}.json`), JSON.stringify(out, null, 2));
            const suspect = data.results.filter((r) => r.env.wasHidden || !r.env.fitsViewport).map((r) => r.id);
            console.log(`${label}: done in ${Math.round((Date.now() - started) / 1000)} s${suspect.length ? `, UNRELIABLE (hidden or clipped): ${suspect}` : ''}`);
        } catch (e) {
            failed.push(label);
            console.error(e.message);
        } finally {
            clearTimeout(timer);
            await close?.();
        }
    }
    server.close();
    server.closeAllConnections();
    process.exitCode = failed.length ? 1 : 0;
}
