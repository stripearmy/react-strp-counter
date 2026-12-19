import React, {memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import './css/styles.css';

export interface STRPCounterProps {
    value: number | string;
    fontSize?: string;
    minLength?: number;
    rollingMode?: boolean;
    delimiter?: string | false;
    decimalSeparator?: string | false;
    unitLabel?: string | React.ReactNode;
    unitLabelPosition?: 'left' | 'right';
    stepDuration?: number;
    easing?: string | false,
}

interface Char {
    char: string;
    /** Stable React key, counted from the RIGHT so adding a digit on the left never shifts existing keys. */
    key: string;
    digit: number | null;
    /** Digit position from the right (0 = rightmost digit), -1 for separators. */
    pos: number;
}

interface DigitState {
    /** Last --strp_index written to the element. */
    idx: number;
    /** A rolling-mode transition is in flight and still needs its snap-back. */
    rolling: boolean;
}

// useLayoutEffect warns during SSR on older React versions.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

let plainFormatter: Intl.NumberFormat | null = null;

// Number -> plain decimal string, never exponent notation (1e21, 5e-7).
const numberToPlain = (n: number): string => {
    if (!isFinite(n)) return '0';
    const s = String(n);
    if (s.indexOf('e') === -1) return s;
    plainFormatter = plainFormatter || new Intl.NumberFormat('en-US', {useGrouping: false, maximumFractionDigits: 20});
    return plainFormatter.format(n);
};

const onlyDigits = (s: string) => s.replace(/\D/g, '');

// Splits the value into [sign, integer digits, decimal digits].
// Strings may already be formatted ("1,234,567.89", "1.234.567,89", "$ 1 234"): grouping characters are
// dropped and the decimal point is '.' or the configured decimalSeparator, whichever occurs exactly once
// and furthest to the right.
const splitValue = (
    value: number | string,
    delimiter: string | false,
    decimalSeparator: string | false
): [string, string, string] => {
    const isNumber = typeof value === 'number';
    let s = isNumber ? numberToPlain(value as number) : String(value).trim();
    let sign = '';
    if (s.charAt(0) === '-') {
        sign = '-';
        s = s.slice(1);
    }

    // Numbers, and plain numeric strings such as amount.toFixed(2), always use '.' as the decimal point,
    // whatever delimiter is configured for display.
    if (isNumber || /^\d*(\.\d*)?$/.test(s)) {
        const parts = s.split('.');
        return [sign, parts[0], parts[1] || ''];
    }

    if (delimiter && delimiter !== decimalSeparator) {
        s = s.split(delimiter).join('');
    }

    const candidates = decimalSeparator && decimalSeparator !== '.' ? ['.', decimalSeparator] : ['.'];
    let decIdx = -1;
    let decLen = 0;
    for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const at = s.lastIndexOf(c);
        if (at > decIdx && s.indexOf(c) === at) {
            decIdx = at;
            decLen = c.length;
        }
    }

    if (decIdx === -1) return [sign, onlyDigits(s), ''];
    return [sign, onlyDigits(s.slice(0, decIdx)), onlyDigits(s.slice(decIdx + decLen))];
};

const formatNumber = (
    value: number | string,
    minLength: number | undefined,
    delimiter: string | false,
    decimalSeparator: string | false
): Char[] => {
    const decSep = decimalSeparator === '' ? false : decimalSeparator;
    const [sign, intRaw, decRaw] = splitValue(value, delimiter, decSep);

    let integer = intRaw || '0';
    if (minLength) integer = integer.padStart(minLength, '0');

    const chars: string[] = [];
    if (sign) chars.push(sign);
    for (let i = 0; i < integer.length; i++) {
        if (delimiter && i > 0 && (integer.length - i) % 3 === 0) chars.push(delimiter);
        chars.push(integer[i]);
    }
    if (decSep !== false) {
        chars.push(decSep || '.', decRaw[0] || '0', decRaw[1] || '0');
    }

    const out: Char[] = new Array(chars.length);
    let digitPos = 0;
    for (let i = chars.length - 1; i >= 0; i--) {
        const c = chars[i];
        out[i] = /^\d$/.test(c)
            ? {char: c, key: 'd' + digitPos, digit: Number(c), pos: digitPos++}
            : {char: c, key: 's' + (chars.length - 1 - i), digit: null, pos: -1};
    }
    return out;
};

const STRPCounterBase: React.FC<STRPCounterProps> = ({
                                                         value,
                                                         fontSize = '28px',
                                                         minLength,
                                                         rollingMode = false,
                                                         delimiter = false,
                                                         decimalSeparator = false,
                                                         unitLabel,
                                                         unitLabelPosition = 'left',
                                                         stepDuration = 0.05,
                                                         easing = 'cubic-bezier(0.33,0.81,0.1,1.02)',
                                                     }) => {

    const formatted = useMemo(
        () => formatNumber(value, minLength, delimiter, decimalSeparator),
        [value, minLength, delimiter, decimalSeparator]
    );

    const wrapRef = useRef<HTMLDivElement | null>(null);
    const els = useRef(new Map<string, HTMLDivElement>());
    const refCallbacks = useRef(new Map<string, (el: HTMLDivElement | null) => void>());
    const states = useRef(new Map<string, DigitState>());
    const prevDigits = useRef<Map<string, number> | null>(null);
    const prevRolling = useRef(rollingMode);

    // Digits present on the first render get their index inline, so SSR markup shows the right value
    // before hydration. The values never change afterwards, so React never touches these styles again.
    const initial = useRef<Record<string, number> | null>(null);
    if (!initial.current) {
        initial.current = {};
        formatted.forEach((c) => {
            if (c.digit !== null) initial.current![c.key] = c.digit;
        });
    }

    const refFor = (key: string) => {
        let cb = refCallbacks.current.get(key);
        if (!cb) {
            cb = (el: HTMLDivElement | null) => {
                if (el) els.current.set(key, el);
                else els.current.delete(key);
            };
            refCallbacks.current.set(key, cb);
        }
        return cb;
    };

    useIsoLayoutEffect(() => {
        const prev = prevDigits.current;
        const modeChanged = prevRolling.current !== rollingMode;
        prevRolling.current = rollingMode;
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
            states.current.set(c.key, {idx: c.digit as number, rolling: false});
        };

        // Only digits whose value changed (or that just appeared) are touched. Digits that are still
        // mid-roll from a previous update keep going and snap back on their own transitionend.
        const list = animate ? changed : digits;

        if (!rollingMode && animate) {
            // Digits that just appeared (e.g. 999 -> 1,000) start at 0 and animate up to their value.
            // Their 0 state has to be committed first: one style flush, and only when new digits appear.
            const fresh = list.filter((c) => !states.current.has(c.key) && els.current.has(c.key));
            if (fresh.length) {
                fresh.forEach((c) => {
                    const el = els.current.get(c.key)!;
                    set(el, '--strp_count', String(c.pos));
                    set(el, '--strp_index', '0');
                });
                void wrapRef.current?.offsetWidth;
            }
            list.forEach((c) => {
                const el = els.current.get(c.key);
                if (el) setStatic(el, c);
            });
        } else if (!rollingMode || !animate) {
            list.forEach((c) => {
                const el = els.current.get(c.key);
                if (el) setStatic(el, c);
            });
        } else {
            const duration = stepDuration * 10;

            // Read phase (all reads before any write: at most one layout flush). Digits interrupted
            // mid-roll are frozen at their current on-screen position so they keep rolling forward
            // instead of jumping or spinning backwards.
            const frozen = new Map<string, number>();
            list.forEach((c) => {
                const st = states.current.get(c.key);
                const el = els.current.get(c.key);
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
                    const el = els.current.get(key)!;
                    set(el, '--strp_transition', 'none');
                    set(el, '--strp_delay', '0s');
                    set(el, '--strp_index', String(p));
                });
                // Commit the frozen positions so the next transition starts from them.
                void wrapRef.current?.offsetWidth;
            }

            list.forEach((c) => {
                const el = els.current.get(c.key);
                if (!el) return;
                const st = states.current.get(c.key);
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
                states.current.set(c.key, {idx: target, rolling: true});
            });
        }

        const next = new Map<string, number>();
        digits.forEach((c) => next.set(c.key, c.digit as number));
        states.current.forEach((_, key) => {
            if (!next.has(key)) states.current.delete(key);
        });
        prevDigits.current = next;
    }, [formatted, rollingMode, stepDuration]);

    // Rolling mode: once a roll finishes, snap index + 10 back to index without a transition.
    const onTransitionEnd = useCallback((e: React.TransitionEvent<HTMLDivElement>) => {
        if (e.propertyName !== 'transform') return;
        const el = (e.target as HTMLElement).parentElement as HTMLDivElement | null;
        const key = el && el.getAttribute('data-strp-key');
        const st = key ? states.current.get(key) : undefined;
        if (!el || !st || !st.rolling || el.firstElementChild !== e.target) return;
        st.rolling = false;
        if (st.idx >= 10) st.idx -= 10;
        el.style.setProperty('--strp_transition', 'none');
        el.style.setProperty('--strp_delay', '0s');
        el.style.setProperty('--strp_index', String(st.idx));
    }, []);

    const numberText = formatted.map((c) => c.char).join('');
    const unitText = typeof unitLabel === 'string' || typeof unitLabel === 'number' ? String(unitLabel) : '';
    const ariaLabel = unitText
        ? (unitLabelPosition === 'right' ? `${numberText} ${unitText}` : `${unitText} ${numberText}`)
        : numberText;

    return (
        <div
            ref={wrapRef}
            className={`strp_counter_wrap${rollingMode ? ' strp_counter_wrap--rolling' : ''}`}
            style={{
                ['--strp_fontsize' as any]: fontSize,
                ['--strp_easing' as any]: easing === false ? 'linear' : easing,
            }}
            role='img'
            aria-label={ariaLabel}
            onTransitionEnd={onTransitionEnd}
        >
            {unitLabel && (
                <div
                    className={`strp_counter_unitLabel_holder strp_counter_unitLabel_holder--${unitLabelPosition}`}
                >
                    {unitLabel}
                </div>
            )}

            {formatted.map((c) => {
                if (c.digit === null) {
                    return (
                        <div
                            key={c.key}
                            className='strp_counter_num strp_counter_num--delimeter'
                            aria-hidden='true'
                        >
                            {c.char}
                        </div>
                    );
                }
                const init = initial.current![c.key];
                return (
                    <div
                        key={c.key}
                        data-strp-key={c.key}
                        className='strp_counter_num'
                        ref={refFor(c.key)}
                        style={init === undefined
                            ? undefined
                            : {['--strp_index' as any]: init, ['--strp_count' as any]: c.pos}}
                    >
                        <div className='strp_counter_num_in'/>
                    </div>
                );
            })}
        </div>
    );
};

const STRPCounter = memo(STRPCounterBase);
STRPCounter.displayName = 'STRPCounter';

export default STRPCounter;
