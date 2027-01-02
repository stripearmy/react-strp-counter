import {useState, Fragment, type ComponentType, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';

type Counter = ComponentType<{value: number}>;
type Wrapper = ComponentType<{children: ReactNode}>;

const WINDOW_MS = 1300; // every library is configured to animate for about this long
const SETTLE_MS = 400;
const probe = (window as any).__probe;
const raf: typeof requestAnimationFrame = (window as any).__raf;

const params = new URLSearchParams(location.search);
const N = Number(params.get('n') ?? 100);
const UPDATES = Number(params.get('updates') ?? 5);

// Seeded, so every library and every browser gets exactly the same values.
let seed = 42;
const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const nextValues = () => Array.from({length: N}, () => 100_000_000 + Math.floor(rand() * 899_999_999));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise<number>((r) => raf(() => r(performance.now())));
const task = () => new Promise<void>((r) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => r();
    c.port2.postMessage(0);
});
const median = (a: number[]) => {
    const s = [...a].sort((x, y) => x - y);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const countNodes = (root: Node): number => {
    let n = 0;
    root.childNodes.forEach((c) => {
        if (c.nodeType === Node.ELEMENT_NODE) n += 1 + countNodes(c);
    });
    const shadow = (root as Element).shadowRoot;
    return shadow ? n + countNodes(shadow) : n;
};

let setValues: (v: number[]) => void;
const App = ({Counter, Wrapper}: {Counter: Counter; Wrapper: Wrapper}) => {
    const [values, set] = useState(nextValues);
    setValues = set;
    return (
        <Wrapper>
            {values.map((v, i) => <div className="cell" key={i}><Counter value={v}/></div>)}
        </Wrapper>
    );
};

async function timedUpdate(refresh: number, onFirstFrame?: () => void) {
    const values = nextValues();
    await frame();
    let last = await frame();
    const t0 = performance.now();
    flushSync(() => setValues(values));
    const commitMs = performance.now() - t0;

    let first = 0;
    const gaps: number[] = [];
    const start = last;
    while (true) {
        const now = await frame();
        gaps.push(now - last);
        last = now;
        if (!first) {
            await task(); // runs after this frame's style, layout and paint
            first = performance.now();
            onFirstFrame?.();
        }
        if (now - first >= WINDOW_MS) break;
    }
    return {
        commitMs,
        firstFrameMs: first - t0,
        fps: (gaps.length * 1000) / (last - start),
        worstFrameMs: Math.max(...gaps),
        worstAnimationFrameMs: Math.max(...gaps.slice(1)),
        droppedFrames: gaps.reduce((s, g) => s + Math.max(0, Math.round(g / refresh) - 1), 0),
    };
}

// Slow libraries are still painting long after their animation should have ended. Wait until frames
// are back to normal, so one update never overlaps the next.
async function quiet(refresh: number) {
    await sleep(SETTLE_MS);
    const deadline = performance.now() + 30_000;
    let calm = 0;
    for (let last = await frame(); calm < 10 && performance.now() < deadline;) {
        const now = await frame();
        calm = now - last < refresh * 1.8 ? calm + 1 : 0;
        last = now;
    }
}

async function probedUpdate() {
    const values = nextValues();
    const metrics = (window as any).__chromeMetrics as undefined | (() => Promise<Record<string, number>>);
    await frame();
    const before = await metrics?.();
    Object.assign(probe, {on: true, reads: 0, jsMs: 0, countJs: false});
    flushSync(() => setValues(values));
    probe.countJs = true;
    // No harness work per frame here, so main-thread totals belong to the library.
    await sleep(WINDOW_MS + 200);
    probe.on = false;
    const after = await metrics?.();
    const chrome = before && after
        ? Object.fromEntries(Object.keys(after).map((k) => [k, after[k] - before[k]]))
        : undefined;
    return {layoutReads: probe.reads as number, animationJsMs: probe.jsMs as number, chrome};
}

const cpuScore = () => {
    const t = performance.now();
    let x = 0;
    for (let i = 0; i < 2e7; i++) x = (x + i * i) % 1000003;
    (window as any).__sink = x;
    return performance.now() - t;
};

const medians = (rows: any[]) =>
    Object.fromEntries(Object.keys(rows[0]).map((k) => [k, median(rows.map((r) => r[k]))]));

export async function start(id: string, Counter: Counter, Wrapper: Wrapper = Fragment as any) {
    const grid = document.getElementById('grid')!;
    const status = document.getElementById('status')!;
    createRoot(grid).render(<App Counter={Counter} Wrapper={Wrapper}/>);
    status.textContent = `${id}, ${N} counters`;
    await sleep(WINDOW_MS + 700); // several libraries animate on mount

    if (params.get('demo') === 'manual') {
        (window as any).__next = () => {
            const v = nextValues();
            flushSync(() => setValues(v));
            return v;
        };
        return;
    }
    // Freezes the main thread mid-animation (red bar). Digits that keep moving run on the compositor.
    if (params.get('demo') === 'block') {
        while (true) {
            status.style.background = 'red';
            flushSync(() => setValues(nextValues()));
            await frame();
            await frame();
            await task();
            for (const end = performance.now() + 900; performance.now() < end;) ;
            status.style.background = 'lime';
            await sleep(1500);
        }
    }
    if (params.has('demo')) {
        while (true) {
            flushSync(() => setValues(nextValues()));
            await sleep(2500);
        }
    }

    let hidden = document.visibilityState !== 'visible';
    document.addEventListener('visibilitychange', () => (hidden = true));

    const idle: number[] = [];
    for (let i = 0, last = await frame(); i < 30; i++) {
        const now = await frame();
        idle.push(now - last);
        last = now;
    }
    // Measured on the first page and reused, because a heavy library can still be busy at this point.
    const refresh = Number(sessionStorage.getItem('bench-refresh')) || median(idle);
    sessionStorage.setItem('bench-refresh', String(refresh));
    const cpuMs = median([cpuScore(), cpuScore(), cpuScore()]);

    const perCounter = () => Math.round(countNodes(grid) / N - 1); // minus the .cell wrapper
    let nodesAnimating = 0;
    const warmStart = performance.now();
    await timedUpdate(refresh, () => (nodesAnimating = perCounter())); // warm-up, discarded
    await quiet(refresh);
    const cost = performance.now() - warmStart;
    // When one update takes many seconds, fewer repeats are enough to show it.
    const updates = cost > 10_000 ? 1 : cost > 5_000 ? Math.min(2, UPDATES) : UPDATES;
    const timed = [];
    for (let i = 0; i < updates; i++) {
        timed.push(await timedUpdate(refresh));
        await quiet(refresh);
    }
    const nodesAtRest = perCounter();
    const probed = [await probedUpdate()];
    if (updates > 1) {
        await quiet(refresh);
        probed.push(await probedUpdate());
    }

    const rect = grid.getBoundingClientRect();
    const chrome = probed.map((p) => p.chrome).filter(Boolean);
    const result = {
        id,
        nodesAtRest,
        nodesAnimating,
        updates,
        ...medians(timed),
        layoutReads: median(probed.map((p) => p.layoutReads)),
        animationJsMs: median(probed.map((p) => p.animationJsMs)),
        chrome: chrome.length ? medians(chrome) : undefined,
        env: {
            refreshMs: refresh,
            cpuMs,
            wasHidden: hidden,
            fitsViewport: rect.bottom <= innerHeight && rect.right <= innerWidth,
            reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
            isolated: window.crossOriginIsolated,
            viewport: [innerWidth, innerHeight, devicePixelRatio],
        },
        raw: timed,
    };

    const queue = (params.get('queue') ?? id).split(',');
    const results = JSON.parse(sessionStorage.getItem('bench') ?? '[]');
    results.push(result);
    sessionStorage.setItem('bench', JSON.stringify(results));
    const next = queue[queue.indexOf(id) + 1];
    if (next) {
        params.set('lib', next);
        location.replace(`run.html?${params}`);
        return;
    }
    const payload = {n: N, updates: UPDATES, label: params.get('label'), userAgent: navigator.userAgent, results};
    sessionStorage.setItem('bench-done', JSON.stringify(payload));
    if (params.has('label')) {
        await fetch('results', {method: 'POST', body: JSON.stringify(payload)});
    }
    location.replace('index.html#results');
}
