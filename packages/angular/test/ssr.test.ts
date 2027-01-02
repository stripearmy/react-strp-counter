// Server rendering, then hydration of that markup in a browser-like document.
import 'zone.js';
import '@angular/compiler';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Component} from '@angular/core';
import {bootstrapApplication, provideClientHydration} from '@angular/platform-browser';
import {provideServerRendering, renderApplication} from '@angular/platform-server';
import {filter, firstValueFrom} from 'rxjs';
import {STRPCounterComponent} from '../src/public-api';

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [STRPCounterComponent],
    template: `<strp-counter [value]="value" delimiter="," unitLabel="$" [rollingMode]="rolling" />`,
})
class AppComponent {
    value = 1234;
    rolling = true;
}

const DOCUMENT_HTML = '<!doctype html><html><head></head><body><app-root></app-root></body></html>';

const renderOnServer = () =>
    renderApplication(
        () => bootstrapApplication(AppComponent, {providers: [provideServerRendering(), provideClientHydration()]}),
        {document: DOCUMENT_HTML, url: '/'}
    );

const digitsIn = (root: ParentNode) =>
    Array.from(root.querySelectorAll<HTMLElement>('.strp_counter_num:not(.strp_counter_num--delimeter)'));

describe('ngx-strp-counter server rendering', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('renders markup that already shows the right digits', async () => {
        const html = await renderOnServer();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const wrap = doc.querySelector('strp-counter') as HTMLElement;

        expect(wrap.className).toContain('strp_counter_wrap');
        expect(wrap.className).toContain('strp_counter_wrap--rolling');
        expect(wrap.getAttribute('role')).toBe('img');
        expect(wrap.getAttribute('aria-label')).toBe('$ 1,234');
        expect(wrap.style.getPropertyValue('--strp_fontsize')).toBe('28px');
        expect(wrap.style.getPropertyValue('--strp_easing')).toBe('cubic-bezier(0.33,0.81,0.1,1.02)');

        const ds = digitsIn(wrap);
        expect(ds.map((d) => d.style.getPropertyValue('--strp_index'))).toEqual(['1', '2', '3', '4']);
        expect(ds.map((d) => d.style.getPropertyValue('--strp_count'))).toEqual(['3', '2', '1', '0']);
        // The animator never ran on the server: no transition variables were written.
        ds.forEach((d) => expect(d.style.getPropertyValue('--strp_transition')).toBe(''));
        // Styles are in the page, so it is styled before the app loads.
        expect(doc.head.innerHTML).toContain('.strp_counter_num_in');
    });

    it('hydrates the server markup without re-creating it, then animates', async () => {
        const html = await renderOnServer();
        const server = new DOMParser().parseFromString(html, 'text/html');
        document.head.innerHTML = server.head.innerHTML;
        document.body.innerHTML = server.body.innerHTML;
        const serverWrap = document.querySelector('strp-counter')!;
        const serverDigits = digitsIn(document);

        const errors = vi.spyOn(console, 'error');
        const warnings = vi.spyOn(console, 'warn');
        const logs = vi.spyOn(console, 'log').mockImplementation(() => {});
        const appRef = await bootstrapApplication(AppComponent, {providers: [provideClientHydration()]});
        await firstValueFrom(appRef.isStable.pipe(filter(Boolean)));

        expect(errors).not.toHaveBeenCalled();
        expect(warnings).not.toHaveBeenCalled();
        // The app and the counter were both hydrated; none fell back to client rendering.
        const log = logs.mock.calls.flat().join(' ');
        expect(log).toMatch(/hydrated 2 component\(s\)/);
        expect(log).toMatch(/0 component\(s\) were skipped/);
        expect(document.querySelector('strp-counter')).toBe(serverWrap);
        expect(digitsIn(document)).toEqual(serverDigits);
        expect(serverDigits.map((d) => d.style.getPropertyValue('--strp_index'))).toEqual(['1', '2', '3', '4']);

        // After hydration the counter animates like a client-rendered one: 1234 -> 1240 in rolling mode.
        const root = appRef.components[0].instance as AppComponent;
        root.value = 1240;
        appRef.tick();
        expect(digitsIn(document)).toEqual(serverDigits);
        expect(serverDigits.map((d) => d.style.getPropertyValue('--strp_index'))).toEqual(['1', '2', '4', '10']);
        expect(serverWrap.getAttribute('aria-label')).toBe('$ 1,240');

        appRef.destroy();
    });
});
