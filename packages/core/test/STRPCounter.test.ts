import {describe, expect, it} from 'vitest';
import DefaultExport, {STRPCounter, STRPCounterOptions} from '../src';
import {CounterDriver, describeCounterBehaviour} from '../../../test/counter-behaviour';

const ALL_UNSET: Omit<Required<STRPCounterOptions>, 'value'> = {
    fontSize: undefined!,
    minLength: undefined!,
    rollingMode: undefined!,
    delimiter: undefined!,
    decimalSeparator: undefined!,
    unitLabel: undefined!,
    unitLabelPosition: undefined!,
    stepDuration: undefined!,
    easing: undefined!,
};

const vanillaDriver = (): CounterDriver => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    let counter: STRPCounter | null = null;
    return {
        render: (props) => {
            if (!counter) counter = new STRPCounter(container, props);
            else counter.setOptions({...ALL_UNSET, ...props});
        },
        wrap: () => counter!.element,
        fire: (target, event) => target.dispatchEvent(event),
        cleanup: () => {
            counter?.destroy();
            container.remove();
        },
    };
};

describe('strp-counter (vanilla)', () => {
    describeCounterBehaviour(vanillaDriver);

    describe('vanilla specifics', () => {
        it('has the same class as default and named export', () => {
            expect(DefaultExport).toBe(STRPCounter);
        });

        it('appends itself to the container and removes itself on destroy', () => {
            const container = document.createElement('div');
            const c = new STRPCounter(container, {value: 1});
            expect(container.firstElementChild).toBe(c.element);
            c.destroy();
            expect(container.children).toHaveLength(0);
        });

        it('update() and setOptions() keep the other options', () => {
            const container = document.createElement('div');
            const c = new STRPCounter(container, {value: 1000, delimiter: ',', unitLabel: 'USD'});
            c.update(2000);
            expect(c.element.getAttribute('aria-label')).toBe('USD 2,000');
            c.setOptions({unitLabelPosition: 'right'});
            expect(c.element.getAttribute('aria-label')).toBe('2,000 USD');
            expect(c.getOptions()).toMatchObject({value: 2000, delimiter: ',', unitLabelPosition: 'right'});
        });

        it('accepts a DOM node as unit label', () => {
            const container = document.createElement('div');
            const icon = document.createElement('svg');
            const c = new STRPCounter(container, {value: 7, unitLabel: icon});
            expect(c.element.firstElementChild!.firstChild).toBe(icon);
            expect(c.element.getAttribute('aria-label')).toBe('7');
        });
    });
});
