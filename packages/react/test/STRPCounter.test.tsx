import {describe, expect, it} from 'vitest';
import {createRoot, Root} from 'react-dom/client';
import {act} from 'react';
import DefaultExport, {STRPCounter} from '../src';
import {CounterDriver, describeCounterBehaviour, recordStyleWrites} from '../../../test/counter-behaviour';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const reactDriver = (): CounterDriver => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root: Root = createRoot(container);
    return {
        render: (props) => act(() => root.render(<STRPCounter {...props} />)),
        wrap: () => container.firstElementChild as HTMLElement,
        fire: (target, event) => act(() => {
            target.dispatchEvent(event);
        }),
        cleanup: () => {
            act(() => root.unmount());
            container.remove();
        },
    };
};

describe('react-strp-counter', () => {
    describeCounterBehaviour(reactDriver);

    describe('React specifics', () => {
        const log = recordStyleWrites();

        it('has the same component as default and named export', () => {
            expect(DefaultExport).toBe(STRPCounter);
        });

        it('renders a React node unit label; it is not part of the aria-label', () => {
            const d = reactDriver();
            act(() => {
                // @ts-expect-error the shared driver only takes text labels
                d.render({value: 7, unitLabel: <svg data-testid='icon' />, unitLabelPosition: 'right'});
            });
            const holder = d.wrap().firstElementChild as HTMLElement;
            expect(holder.className).toBe('strp_counter_unitLabel_holder strp_counter_unitLabel_holder--right');
            expect(holder.querySelector('[data-testid="icon"]')).not.toBeNull();
            expect(d.wrap().getAttribute('aria-label')).toBe('7');
            d.cleanup();
        });

        it('skips re-rendering when the parent re-renders with the same props (memo)', () => {
            const d = reactDriver();
            const label = <b>$</b>;
            // @ts-expect-error the shared driver only takes text labels
            d.render({value: 5, unitLabel: label});
            const html = d.wrap().outerHTML;
            log.writes = [];
            // @ts-expect-error the shared driver only takes text labels
            d.render({value: 5, unitLabel: label});
            expect(log.writes).toHaveLength(0);
            expect(d.wrap().outerHTML).toBe(html);
            d.cleanup();
        });
    });
});
