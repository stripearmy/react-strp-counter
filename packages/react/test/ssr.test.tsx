// @vitest-environment node
import {describe, expect, it} from 'vitest';
import {renderToString} from 'react-dom/server';
import {STRPCounter} from '../src';

describe('react-strp-counter on the server', () => {
    it('server markup already carries the digit indexes and positions', () => {
        const html = renderToString(<STRPCounter value={1234} delimiter=',' unitLabel='$' />);
        expect(html).toContain('aria-label="$ 1,234"');
        const styles = [...html.matchAll(/data-strp-key="(d\d)"[^>]*style="([^"]*)"/g)].map((m) => [m[1], m[2]]);
        expect(styles).toEqual([
            ['d3', '--strp_index:1;--strp_count:3'],
            ['d2', '--strp_index:2;--strp_count:2'],
            ['d1', '--strp_index:3;--strp_count:1'],
            ['d0', '--strp_index:4;--strp_count:0'],
        ]);
    });
});
