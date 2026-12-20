import React, {memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import {
    DEFAULT_EASING,
    DEFAULT_FONT_SIZE,
    DEFAULT_STEP_DURATION,
    DIGIT_CLASS,
    DIGIT_INNER_CLASS,
    DigitAnimator,
    formatNumber,
    getAriaLabel,
    KEY_ATTR,
    SEPARATOR_CLASS,
    unitLabelClassName,
    wrapClassName,
} from 'strp-counter';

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

// useLayoutEffect warns during SSR on older React versions.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// React renders the markup (so server rendering and React-node unit labels work); the shared core
// (strp-counter, bundled into this package) formats the value and animates the digits.
const STRPCounterBase: React.FC<STRPCounterProps> = ({
                                                         value,
                                                         fontSize = DEFAULT_FONT_SIZE,
                                                         minLength,
                                                         rollingMode = false,
                                                         delimiter = false,
                                                         decimalSeparator = false,
                                                         unitLabel,
                                                         unitLabelPosition = 'left',
                                                         stepDuration = DEFAULT_STEP_DURATION,
                                                         easing = DEFAULT_EASING,
                                                     }) => {

    const formatted = useMemo(
        () => formatNumber(value, minLength, delimiter, decimalSeparator),
        [value, minLength, delimiter, decimalSeparator]
    );

    const wrapRef = useRef<HTMLDivElement | null>(null);
    const els = useRef(new Map<string, HTMLDivElement>());
    const refCallbacks = useRef(new Map<string, (el: HTMLDivElement | null) => void>());
    const animator = useRef<DigitAnimator | null>(null);
    if (!animator.current) animator.current = new DigitAnimator();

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
        animator.current!.apply(formatted, els.current, wrapRef.current, rollingMode, stepDuration);
    }, [formatted, rollingMode, stepDuration]);

    const onTransitionEnd = useCallback((e: React.TransitionEvent<HTMLDivElement>) => {
        animator.current!.transitionEnd(e.propertyName, e.target);
    }, []);

    const unitText = typeof unitLabel === 'string' || typeof unitLabel === 'number' ? String(unitLabel) : '';

    return (
        <div
            ref={wrapRef}
            className={wrapClassName(rollingMode)}
            style={{
                ['--strp_fontsize' as any]: fontSize,
                ['--strp_easing' as any]: easing === false ? 'linear' : easing,
            }}
            role='img'
            aria-label={getAriaLabel(formatted, unitText, unitLabelPosition)}
            onTransitionEnd={onTransitionEnd}
        >
            {unitLabel && (
                <div className={unitLabelClassName(unitLabelPosition)}>
                    {unitLabel}
                </div>
            )}

            {formatted.map((c) => {
                if (c.digit === null) {
                    return (
                        <div key={c.key} className={SEPARATOR_CLASS} aria-hidden='true'>
                            {c.char}
                        </div>
                    );
                }
                const init = initial.current![c.key];
                return (
                    <div
                        key={c.key}
                        {...{[KEY_ATTR]: c.key}}
                        className={DIGIT_CLASS}
                        ref={refFor(c.key)}
                        style={init === undefined
                            ? undefined
                            : {['--strp_index' as any]: init, ['--strp_count' as any]: c.pos}}
                    >
                        <div className={DIGIT_INNER_CLASS}/>
                    </div>
                );
            })}
        </div>
    );
};

const STRPCounter = memo(STRPCounterBase);
STRPCounter.displayName = 'STRPCounter';

export default STRPCounter;
