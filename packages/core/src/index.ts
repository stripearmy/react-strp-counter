import {STRPCounter} from './STRPCounter';

export default STRPCounter;
export {STRPCounter};
export type {STRPCounterOptions} from './STRPCounter';

// Building blocks for framework wrappers (react-strp-counter, ngx-strp-counter).
export {DigitAnimator} from './animator';
export type {DigitElements} from './animator';
export {
    formatNumber,
    getAriaLabel,
    wrapClassName,
    unitLabelClassName,
    DIGIT_CLASS,
    DIGIT_INNER_CLASS,
    SEPARATOR_CLASS,
    KEY_ATTR,
    DEFAULT_FONT_SIZE,
    DEFAULT_STEP_DURATION,
    DEFAULT_EASING,
} from './format';
export type {Char, UnitLabelPosition} from './format';
