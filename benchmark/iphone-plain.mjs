// Speed test of our counter on a phone. You open the page by hand, so no remote control is attached.
//   node iphone-plain.mjs <mac-ip>     then open http://<mac-ip>:4179/go on the phone
import {createServer} from 'node:http';
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const [ip] = process.argv.slice(2);
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json'};
const queue = ['strp', 'strp-rolling'];
const done = new Set();
const runUrl = (n) => `/run.html?${new URLSearchParams({lib: queue[0], n, updates: '5', queue: queue.join(','), label: `plain-n${n}`})}`;
const freezePage = `<!doctype html><meta name="viewport" content="width=device-width"><body style="font:22px/1.5 system-ui;padding:20px">
<b>Speed test done.</b><p>Freeze check: while the bar is <b>red</b>, do the digits keep rolling smoothly or stand still?
<p><a href="/run.html?lib=strp&n=10&demo=block">Start</a>`;
function onResult(data) {
    data.results = data.results.slice(-queue.length);
    writeFileSync(join(root, 'results/iphone-usb', `${data.label}.json`), JSON.stringify(data, null, 1));
    done.add(data.n);
    const e = data.results[0].env;
    console.log(`\n${data.label} refresh=${e.refreshMs} hidden=${data.results.some((x) => x.env.wasHidden)} viewport=${e.viewport}`);
    for (const x of data.results) console.log(x.id.padEnd(20), 'commit', x.commitMs, 'first', x.firstFrameMs, 'fps', x.fps.toFixed(1), 'dropped', x.droppedFrames, 'worst', x.worstFrameMs, 'later', x.worstAnimationFrameMs, 'cpu', x.env.cpuMs);
}
const server = createServer((req, res) => {
    const path = normalize(new URL(req.url, 'http://localhost').pathname);
    if (req.method === 'POST') {
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => { res.writeHead(204).end(); onResult(JSON.parse(body)); });
        return;
    }
    if (extname(path) === '.html') console.log('opened', req.url);
    if (path === '/go') return res.writeHead(302, {Location: runUrl(100), 'Cache-Control': 'no-store'}).end();
    if (path === '/index.html') {
        if (!done.has(10)) return res.writeHead(302, {Location: runUrl(10), 'Cache-Control': 'no-store'}).end();
        return res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}).end(freezePage);
    }
    try {
        const data = readFileSync(join(dist, path));
        res.writeHead(200, {'Cache-Control': 'no-store', 'Content-Type': types[extname(path)] ?? 'application/octet-stream'}).end(data);
    } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(4179, ip, r));

console.log(`Open http://${ip}:4179/go on the phone`);
