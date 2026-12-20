// Angular needs zone.js and the JIT compiler loaded before anything else.
import 'zone.js';
import 'zone.js/testing';
import '@angular/compiler';
import {describe, expect, it} from 'vitest';
import {Component, TemplateRef, ViewChild} from '@angular/core';
import {getTestBed, TestBed} from '@angular/core/testing';
import {BrowserDynamicTestingModule, platformBrowserDynamicTesting} from '@angular/platform-browser-dynamic/testing';
import {STRPCounterComponent} from '../src/public-api';
import {CounterDriver, CounterProps, describeCounterBehaviour} from '../../../test/counter-behaviour';

getTestBed().initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting(), {
    teardown: {destroyAfterEach: true},
});

@Component({
    standalone: true,
    imports: [STRPCounterComponent],
    template: `
        <strp-counter
            [value]="p.value"
            [fontSize]="p.fontSize"
            [minLength]="p.minLength"
            [rollingMode]="p.rollingMode"
            [delimiter]="p.delimiter"
            [decimalSeparator]="p.decimalSeparator"
            [unitLabel]="label ?? p.unitLabel"
            [unitLabelPosition]="p.unitLabelPosition"
            [stepDuration]="p.stepDuration"
            [easing]="p.easing"
        />
        <ng-template #icon><svg class="icon"></svg></ng-template>
    `,
})
class HostComponent {
    p: CounterProps = {value: 0};
    label: TemplateRef<unknown> | null = null;
    @ViewChild('icon', {static: true}) icon!: TemplateRef<unknown>;
}

const angularDriver = (): CounterDriver => {
    const fixture = TestBed.createComponent(HostComponent);
    return {
        render: (props) => {
            fixture.componentInstance.p = props;
            fixture.detectChanges();
        },
        wrap: () => fixture.nativeElement.querySelector('strp-counter'),
        fire: (target, event) => target.dispatchEvent(event),
        cleanup: () => fixture.destroy(),
    };
};

describe('ngx-strp-counter', () => {
    describeCounterBehaviour(angularDriver);

    describe('Angular specifics', () => {
        it('renders an <ng-template> unit label; it is not part of the aria-label', () => {
            const fixture = TestBed.createComponent(HostComponent);
            fixture.componentInstance.p = {value: 7, unitLabelPosition: 'right'};
            fixture.componentInstance.label = fixture.componentInstance.icon;
            fixture.detectChanges();
            const wrap: HTMLElement = fixture.nativeElement.querySelector('strp-counter');
            const holder = wrap.firstElementChild as HTMLElement;
            expect(holder.className).toBe('strp_counter_unitLabel_holder strp_counter_unitLabel_holder--right');
            expect(holder.querySelector('svg.icon')).not.toBeNull();
            expect(wrap.getAttribute('aria-label')).toBe('7');
        });

        it('adds its stylesheet to the document', () => {
            const fixture = TestBed.createComponent(HostComponent);
            fixture.detectChanges();
            const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent).join('');
            expect(css).toContain('.strp_counter_num_in');
        });
    });
});
