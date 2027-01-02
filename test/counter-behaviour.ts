import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

// One behaviour suite for every package (vanilla, React, Angular). It pins down the DOM the counter
// renders and exactly which CSS variables each update writes, so all three stay identical.

export interface CounterProps {
    value: number | string;
    fontSize?: string;
    minLength?: number;
    rollingMode?: boolean;
    delimiter?: string | false;
    decimalSeparator?: string | false;
    unitLabel?: string;
    unitLabelPosition?: 'left' | 'right';
    stepDuration?: number;
    easing?: string | false;
}

export interface CounterDriver {
    /** Renders (first call) or re-renders the counter with exactly these props; unset props are defaults. */
    render(props: CounterProps): void;
    /** The .strp_counter_wrap element. */
    wrap(): HTMLElement;
    /** Fires transitionend on an element inside the counter. */
    fire(target: Element, event: Event): void;
    cleanup(): void;
}

export interface WriteLog {
    writes: Array<{style: CSSStyleDeclaration; name: string; value: string}>;
}

/** Records every style.setProperty call made while the tests run. */
export const recordStyleWrites = (): WriteLog => {
    const log: WriteLog = {writes: []};
    beforeEach(() => {
        log.writes = [];
        const original = CSSStyleDeclaration.prototype.setProperty;
        vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty').mockImplementation(function (
            this: CSSStyleDeclaration,
            name: string,
            value: string | null,
            priority?: string
        ) {
            log.writes.push({style: this, name, value: String(value)});
            return original.call(this, name, value, priority);
        });
    });
    return log;
};

export const describeCounterBehaviour = (makeDriver: () => CounterDriver) => {
    let d: CounterDriver;
    const log = recordStyleWrites();

    beforeEach(() => {
        d = makeDriver();
    });
    afterEach(() => d.cleanup());

    const render = (props: CounterProps) => d.render(props);
    const wrap = () => d.wrap();
    const digits = () =>
        Array.from(wrap().querySelectorAll<HTMLElement>('.strp_counter_num:not(.strp_counter_num--delimeter)'));
    const separators = () => Array.from(wrap().querySelectorAll<HTMLElement>('.strp_counter_num--delimeter'));
    const prop = (el: HTMLElement, name: string) => el.style.getPropertyValue(name);
    const indexes = () => digits().map((el) => prop(el, '--strp_index'));
    const writesTo = (el: HTMLElement) => log.writes.filter((w) => w.style === el.style);
    const label = () => wrap().getAttribute('aria-label');
    const transitionEnd = (digit: HTMLElement, propertyName = 'transform') => {
        const ev = new Event('transitionend', {bubbles: true});
        Object.defineProperty(ev, 'propertyName', {value: propertyName});
        d.fire(digit.firstElementChild!, ev);
    };

    describe('formatting (aria-label)', () => {
        const cases: Array<[string, CounterProps, string]> = [
            ['plain integer', {value: 1234}, '1234'],
            ['delimiter + decimals', {value: 1234567.89, delimiter: ',', decimalSeparator: '.'}, '1,234,567.89'],
            [
                'european pre-formatted string',
                {value: '1.234.567,89', delimiter: '.', decimalSeparator: ','},
                '1.234.567,89',
            ],
            ['currency string', {value: '$1,234', delimiter: ','}, '1,234'],
            ['spaces as grouping', {value: '$ 1 234', delimiter: ' '}, '1 234'],
            ['plain numeric string uses . as decimal point', {value: '12.5', decimalSeparator: ','}, '12,50'],
            ['huge number without exponent', {value: 1e21}, '1000000000000000000000'],
            ['tiny number without exponent', {value: 5e-7, decimalSeparator: '.'}, '0.00'],
            ['NaN renders as 0', {value: NaN}, '0'],
            ['Infinity renders as 0', {value: Infinity}, '0'],
            ['minLength pads with zeroes', {value: 42, minLength: 6}, '000042'],
            ['minLength with delimiter', {value: 42, minLength: 6, delimiter: ','}, '000,042'],
            ['negative', {value: '-12', delimiter: ','}, '-12'],
            ['empty string', {value: ''}, '0'],
            ['empty decimal separator means none', {value: 1.5, decimalSeparator: ''}, '1'],
            ['unit label left', {value: 5, unitLabel: 'USD'}, 'USD 5'],
            ['unit label right', {value: 5, unitLabel: 'kg', unitLabelPosition: 'right'}, '5 kg'],
        ];
        it.each(cases)('%s', (_, props, expected) => {
            render(props);
            expect(label()).toBe(expected);
        });
    });

    describe('markup', () => {
        it('renders wrapper, digits and separators', () => {
            render({value: 1234567.89, delimiter: ',', decimalSeparator: '.', fontSize: '40px'});
            const w = wrap();
            expect(w.className).toBe('strp_counter_wrap');
            expect(w.getAttribute('role')).toBe('img');
            expect(prop(w, '--strp_fontsize')).toBe('40px');
            expect(prop(w, '--strp_easing')).toBe('cubic-bezier(0.33,0.81,0.1,1.02)');
            expect(digits()).toHaveLength(9);
            expect(separators().map((s) => s.textContent!.trim())).toEqual([',', ',', '.']);
            separators().forEach((s) => expect(s.getAttribute('aria-hidden')).toBe('true'));
            digits().forEach((el) => {
                expect(el.children).toHaveLength(1);
                expect(el.firstElementChild!.className).toBe('strp_counter_num_in');
            });
            expect(
                Array.from(w.children)
                    .map((c) => (c.classList.contains('strp_counter_num--delimeter') ? c.textContent!.trim() : 'd'))
                    .join('')
            ).toBe('d,ddd,ddd.dd');
        });

        it('writes digit index and position (counted from the right)', () => {
            render({value: 1234});
            expect(indexes()).toEqual(['1', '2', '3', '4']);
            expect(digits().map((el) => prop(el, '--strp_count'))).toEqual(['3', '2', '1', '0']);
        });

        it('defaults: default fontSize, rolling class, easing=false is linear', () => {
            render({value: 1, rollingMode: true, easing: false});
            expect(wrap().className).toBe('strp_counter_wrap strp_counter_wrap--rolling');
            expect(prop(wrap(), '--strp_fontsize')).toBe('28px');
            expect(prop(wrap(), '--strp_easing')).toBe('linear');
        });

        it('renders a text unit label in a positioned holder before the digits', () => {
            render({value: 7, unitLabel: 'kg', unitLabelPosition: 'right'});
            const holder = wrap().firstElementChild as HTMLElement;
            expect(holder.className).toBe('strp_counter_unitLabel_holder strp_counter_unitLabel_holder--right');
            expect(holder.textContent!.trim()).toBe('kg');
            render({value: 7, unitLabel: 'g', unitLabelPosition: 'left'});
            const after = wrap().querySelectorAll('.strp_counter_unitLabel_holder');
            expect(after).toHaveLength(1);
            expect(after[0].className).toBe('strp_counter_unitLabel_holder strp_counter_unitLabel_holder--left');
            expect(after[0].textContent!.trim()).toBe('g');
            render({value: 7});
            expect(wrap().querySelector('.strp_counter_unitLabel_holder')).toBeNull();
        });
    });

    describe('default mode updates', () => {
        it('touches only the digits that changed and reuses elements', () => {
            render({value: 1234});
            const before = digits();
            log.writes = [];
            render({value: 1239});
            expect(digits()).toEqual(before);
            expect(indexes()).toEqual(['1', '2', '3', '9']);
            expect(writesTo(before[0])).toHaveLength(0);
            expect(writesTo(before[1])).toHaveLength(0);
            expect(writesTo(before[2])).toHaveLength(0);
            expect(writesTo(before[3]).map((w) => [w.name, w.value])).toEqual([
                ['--strp_count', '0'],
                ['--strp_index', '9'],
            ]);
        });

        it('writes nothing when re-rendered with the same props', () => {
            render({value: 1234, delimiter: ','});
            const html = wrap().outerHTML;
            log.writes = [];
            render({value: 1234, delimiter: ','});
            expect(log.writes).toHaveLength(0);
            expect(wrap().outerHTML).toBe(html);
        });

        it('keeps existing digits when a digit is added on the left; the new one animates up from 0', () => {
            render({value: 999, delimiter: ','});
            const before = digits();
            log.writes = [];
            render({value: 1000, delimiter: ','});
            const after = digits();
            expect(after).toHaveLength(4);
            expect(after.slice(1)).toEqual(before);
            expect(indexes()).toEqual(['1', '0', '0', '0']);
            expect(after.map((el) => prop(el, '--strp_count'))).toEqual(['3', '2', '1', '0']);
            expect(separators().map((s) => s.textContent!.trim())).toEqual([',']);
            expect(writesTo(after[0]).filter((w) => w.name === '--strp_index').map((w) => w.value)).toEqual([
                '0',
                '1',
            ]);
            expect(label()).toBe('1,000');
        });

        it('removes digits on the left when the number shrinks', () => {
            render({value: 1000, delimiter: ','});
            const before = digits();
            render({value: 999, delimiter: ','});
            expect(digits()).toEqual(before.slice(1));
            expect(indexes()).toEqual(['9', '9', '9']);
            expect(separators()).toHaveLength(0);
        });

        it('re-formats when delimiter or minLength change', () => {
            render({value: 1000, delimiter: ','});
            render({value: 1000, delimiter: false, minLength: 6});
            expect(label()).toBe('001000');
            expect(separators()).toHaveLength(0);
            expect(indexes()).toEqual(['0', '0', '1', '0', '0', '0']);
        });
    });

    describe('rolling mode', () => {
        it('rolls changed digits right of the leftmost change a full turn, with a right-to-left ripple', () => {
            render({value: 1299, rollingMode: true});
            const ds = digits();
            log.writes = [];
            render({value: 1300, rollingMode: true});
            expect(indexes()).toEqual(['1', '3', '10', '10']);
            expect(ds.map((el) => prop(el, '--strp_delay'))).toEqual(['', '0.1s', '0.05s', '0s']);
            expect(prop(ds[3], '--strp_transition')).toBe('transform 0.5s var(--strp_easing)');
            expect(writesTo(ds[0])).toHaveLength(0);
        });

        it('snaps back to the real index when the roll ends', () => {
            render({value: 1299, rollingMode: true});
            render({value: 1300, rollingMode: true});
            const ds = digits();
            transitionEnd(ds[2]);
            expect(prop(ds[2], '--strp_index')).toBe('0');
            expect(prop(ds[2], '--strp_transition')).toBe('none');
            expect(prop(ds[2], '--strp_delay')).toBe('0s');
            // other digits are untouched until their own transition ends
            expect(prop(ds[3], '--strp_index')).toBe('10');
            // non-transform transitions and repeated events are ignored
            transitionEnd(ds[3], 'opacity');
            expect(prop(ds[3], '--strp_index')).toBe('10');
            transitionEnd(ds[1]);
            expect(prop(ds[1], '--strp_index')).toBe('3');
            log.writes = [];
            transitionEnd(ds[1]);
            expect(log.writes).toHaveLength(0);
        });

        it('uses stepDuration for duration and ripple', () => {
            render({value: 19, rollingMode: true, stepDuration: 0.1});
            render({value: 20, rollingMode: true, stepDuration: 0.1});
            const ds = digits();
            expect(prop(ds[1], '--strp_transition')).toBe('transform 1s var(--strp_easing)');
            expect(ds.map((el) => prop(el, '--strp_delay'))).toEqual(['0.1s', '0s']);
        });

        it('an interrupted roll is frozen and continues forward', () => {
            render({value: 1299, rollingMode: true});
            render({value: 1300, rollingMode: true});
            const last = digits()[3];
            log.writes = [];
            render({value: 1301, rollingMode: true});
            expect(writesTo(last).map((w) => [w.name, w.value])).toEqual([
                ['--strp_transition', 'none'],
                ['--strp_delay', '0s'],
                ['--strp_index', '0'],
                ['--strp_count', '0'],
                ['--strp_transition', 'transform 0.5s var(--strp_easing)'],
                ['--strp_delay', '0s'],
                ['--strp_index', '1'],
            ]);
        });

        it('stepDuration 0 shows the value without animation', () => {
            render({value: 19, rollingMode: true, stepDuration: 0});
            render({value: 20, rollingMode: true, stepDuration: 0});
            expect(indexes()).toEqual(['2', '0']);
            digits().forEach((el) => expect(prop(el, '--strp_transition')).toBe(''));
        });

        it('switching mode shows the new value without animating', () => {
            render({value: 1});
            render({value: 2, rollingMode: true});
            expect(indexes()).toEqual(['2']);
            expect(prop(digits()[0], '--strp_transition')).toBe('');
            expect(wrap().classList.contains('strp_counter_wrap--rolling')).toBe(true);
        });
    });
};
