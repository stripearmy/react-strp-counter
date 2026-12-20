import {Char, KEY_ATTR} from './format';

interface DigitState {
    /** Last --strp_index written to the element. */
    idx: number;
    /** A rolling-mode transition is in flight and still needs its snap-back. */
    rolling: boolean;
}

/** Looks up a rendered digit element by its key. A Map works. */
export interface DigitElements {
    get(key: string): HTMLElement | undefined;
    has(key: string): boolean;
}

/**
 * Drives the animation of already-rendered digit elements by writing CSS variables on them.
 * Rendering is left to the caller (vanilla DOM, React, Angular...): after every render, call apply()
 * with the new characters, and forward the wrapper's transitionend events to transitionEnd().
 */
export class DigitAnimator {
    private states = new Map<string, DigitState>();
    private prevDigits: Map<string, number> | null = null;
    private prevRolling: boolean | null = null;

    apply(
        formatted: Char[],
        els: DigitElements,
        root: HTMLElement | null,
        rollingMode: boolean,
        stepDuration: number
    ): void {
        const states = this.states;
        const prev = this.prevDigits;
        const modeChanged = this.prevRolling !== null && this.prevRolling !== rollingMode;
        this.prevRolling = rollingMode;
        const animate = prev !== null && !modeChanged;

        const digits = formatted.filter((c) => c.digit !== null);
        const changed: Char[] = [];
        let leftmostChanged = -1;
        let rightmostChanged = Infinity;
        digits.forEach((c) => {
            if (!prev || prev.get(c.key) !== c.digit) {
                changed.push(c);
                if (c.pos > leftmostChanged) leftmostChanged = c.pos;
                if (c.pos < rightmostChanged) rightmostChanged = c.pos;
            }
        });

        const set = (el: HTMLElement, name: string, v: string) => el.style.setProperty(name, v);
        const setStatic = (el: HTMLElement, c: Char) => {
            set(el, '--strp_count', String(c.pos));
            set(el, '--strp_index', String(c.digit));
            el.style.removeProperty('--strp_transition');
            el.style.removeProperty('--strp_delay');
            states.set(c.key, {idx: c.digit as number, rolling: false});
        };

        // Only digits whose value changed (or that just appeared) are touched. Digits that are still
        // mid-roll from a previous update keep going and snap back on their own transitionend.
        const list = animate ? changed : digits;

        if (!rollingMode && animate) {
            // Digits that just appeared (e.g. 999 -> 1,000) start at 0 and animate up to their value.
            // Their 0 state has to be committed first: one style flush, and only when new digits appear.
            const fresh = list.filter((c) => !states.has(c.key) && els.has(c.key));
            if (fresh.length) {
                fresh.forEach((c) => {
                    const el = els.get(c.key)!;
                    set(el, '--strp_count', String(c.pos));
                    set(el, '--strp_index', '0');
                });
                void root?.offsetWidth;
            }
            list.forEach((c) => {
                const el = els.get(c.key);
                if (el) setStatic(el, c);
            });
        } else if (!rollingMode || !animate) {
            list.forEach((c) => {
                const el = els.get(c.key);
                if (el) setStatic(el, c);
            });
        } else {
            const duration = stepDuration * 10;

            // Read phase (all reads before any write: at most one layout flush). Digits interrupted
            // mid-roll are frozen at their current on-screen position so they keep rolling forward
            // instead of jumping or spinning backwards.
            const frozen = new Map<string, number>();
            list.forEach((c) => {
                const st = states.get(c.key);
                const el = els.get(c.key);
                const inner = el && (el.firstElementChild as HTMLElement | null);
                if (!st || !st.rolling || !inner) return;
                let p = st.idx;
                const h = inner.offsetHeight;
                if (h > 0) {
                    const m = new DOMMatrixReadOnly(getComputedStyle(inner).transform);
                    p = -m.m42 / (h * 0.05);
                }
                frozen.set(c.key, Math.max(0, p % 10));
            });

            if (frozen.size) {
                frozen.forEach((p, key) => {
                    const el = els.get(key)!;
                    set(el, '--strp_transition', 'none');
                    set(el, '--strp_delay', '0s');
                    set(el, '--strp_index', String(p));
                });
                // Commit the frozen positions so the next transition starts from them.
                void root?.offsetWidth;
            }

            list.forEach((c) => {
                const el = els.get(c.key);
                if (!el) return;
                const st = states.get(c.key);
                if (!st || duration <= 0) {
                    // Freshly mounted digit (or animation disabled): just show it.
                    setStatic(el, c);
                    return;
                }
                const digit = c.digit as number;
                // Leftmost changed digit moves straight to its value; changed digits to its right roll
                // a full turn (index + 10 shows the same glyph in the doubled strip).
                const target = c.pos < leftmostChanged ? digit + 10 : digit;
                const delay = stepDuration * (c.pos - rightmostChanged);
                set(el, '--strp_count', String(c.pos));
                set(el, '--strp_transition', `transform ${duration}s var(--strp_easing)`);
                set(el, '--strp_delay', `${delay}s`);
                set(el, '--strp_index', String(target));
                states.set(c.key, {idx: target, rolling: true});
            });
        }

        const next = new Map<string, number>();
        digits.forEach((c) => next.set(c.key, c.digit as number));
        states.forEach((_, key) => {
            if (!next.has(key)) states.delete(key);
        });
        this.prevDigits = next;
    }

    /** Rolling mode: once a roll finishes, snap index + 10 back to index without a transition. */
    transitionEnd(propertyName: string, target: EventTarget | null): void {
        if (propertyName !== 'transform' || !target) return;
        const el = (target as HTMLElement).parentElement;
        const key = el && el.getAttribute(KEY_ATTR);
        const st = key ? this.states.get(key) : undefined;
        if (!el || !st || !st.rolling || el.firstElementChild !== target) return;
        st.rolling = false;
        if (st.idx >= 10) st.idx -= 10;
        el.style.setProperty('--strp_transition', 'none');
        el.style.setProperty('--strp_delay', '0s');
        el.style.setProperty('--strp_index', String(st.idx));
    }
}
