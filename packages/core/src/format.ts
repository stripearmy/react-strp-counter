export interface Char {
    char: string;
    /** Stable key, counted from the RIGHT so adding a digit on the left never shifts existing keys. */
    key: string;
    digit: number | null;
    /** Digit position from the right (0 = rightmost digit), -1 for separators. */
    pos: number;
}

export type UnitLabelPosition = 'left' | 'right';

export const DEFAULT_FONT_SIZE = '28px';
export const DEFAULT_STEP_DURATION = 0.05;
export const DEFAULT_EASING = 'cubic-bezier(0.33,0.81,0.1,1.02)';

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

/** Turns a value into the list of characters to display, each with a stable key. */
export const formatNumber = (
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

/** The accessible name: the formatted number plus a text unit label, if any. */
export const getAriaLabel = (chars: Char[], unitText: string, position: UnitLabelPosition): string => {
    const numberText = chars.map((c) => c.char).join('');
    if (!unitText) return numberText;
    return position === 'right' ? `${numberText} ${unitText}` : `${unitText} ${numberText}`;
};

/** Class names, so every framework renders exactly the same markup. */
export const wrapClassName = (rollingMode: boolean) =>
    `strp_counter_wrap${rollingMode ? ' strp_counter_wrap--rolling' : ''}`;
export const unitLabelClassName = (position: UnitLabelPosition) =>
    `strp_counter_unitLabel_holder strp_counter_unitLabel_holder--${position}`;
export const DIGIT_CLASS = 'strp_counter_num';
export const DIGIT_INNER_CLASS = 'strp_counter_num_in';
export const SEPARATOR_CLASS = 'strp_counter_num strp_counter_num--delimeter';
/** Attribute on every digit element, holding its key; the animator reads it on transitionend. */
export const KEY_ATTR = 'data-strp-key';
