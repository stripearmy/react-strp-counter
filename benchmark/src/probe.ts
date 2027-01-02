// Loaded before any library, because some capture requestAnimationFrame at import time.
// Everything passes straight through unless `on` is set, so the timing runs are not affected.
const probe = {on: false, reads: 0, jsMs: 0, countJs: false};
(window as any).__probe = probe;

const timed = <A extends any[]>(cb: (...a: A) => any) => function (this: any, ...args: A) {
    if (!probe.on || !probe.countJs) return cb.apply(this, args);
    const t = performance.now();
    try {
        return cb.apply(this, args);
    } finally {
        probe.jsMs += performance.now() - t;
    }
};

const raf = window.requestAnimationFrame.bind(window);
(window as any).__raf = raf; // unwrapped, for the harness itself
window.requestAnimationFrame = (cb) => raf(timed(cb));
for (const name of ['setTimeout', 'setInterval'] as const) {
    const orig = (window as any)[name].bind(window);
    (window as any)[name] = (cb: any, ...rest: any[]) => orig(typeof cb === 'function' ? timed(cb) : cb, ...rest);
}

const countGetter = (proto: any, prop: string) => {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d?.get) return;
    Object.defineProperty(proto, prop, {
        ...d,
        get() {
            if (probe.on) probe.reads++;
            return d.get!.call(this);
        },
    });
};
const countMethod = (obj: any, name: string) => {
    const orig = obj[name];
    obj[name] = function (...args: any[]) {
        if (probe.on) probe.reads++;
        return orig.apply(this, args);
    };
};
['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft'].forEach((p) => countGetter(HTMLElement.prototype, p));
['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight', 'scrollTop'].forEach((p) => countGetter(Element.prototype, p));
['getBoundingClientRect', 'getClientRects'].forEach((m) => countMethod(Element.prototype, m));
