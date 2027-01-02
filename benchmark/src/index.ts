import {LIBS} from './libs.mjs';

declare const SIZES: Record<string, {gzip: number}>;
const $ = (id: string) => document.getElementById(id)!;

$('go').onclick = () => {
    sessionStorage.removeItem('bench');
    sessionStorage.removeItem('bench-refresh');
    const ids = LIBS.map((l) => l.id);
    const n = ($('n') as HTMLSelectElement).value;
    location.href = `run.html?lib=${ids[0]}&n=${n}&queue=${ids.join(',')}`;
};
$('demos').innerHTML = LIBS.map((l) => `<li><a href="run.html?lib=${l.id}&n=100&demo=1">${l.name}</a></li>`).join('');

const done = sessionStorage.getItem('bench-done');
if (location.hash === '#results' && done) {
    const {n, results} = JSON.parse(done);
    const f = (x: number, d = 1) => x.toFixed(d);
    const bad = results.some((r: any) => r.env.wasHidden || !r.env.fitsViewport);
    $('out').innerHTML = `<h2>Results, ${n} counters</h2>
${bad ? '<p class="warn">The window was hidden or too small during the run, so these numbers are not reliable.</p>' : ''}
<table><tr><th>Library</th><th>Size, KB gzip</th><th>DOM nodes per counter, at rest / animating</th><th>React update, ms</th><th>Update to first frame, ms</th>
<th>JS during animation, ms</th><th>Layout reads</th><th>fps</th><th>Worst frame, ms</th></tr>
${results.map((r: any) => `<tr><td>${LIBS.find((l) => l.id === r.id)!.name}</td><td>${f(SIZES[r.id].gzip / 1024)}</td>
<td>${r.nodesAtRest} / ${r.nodesAnimating}</td><td>${f(r.commitMs)}</td><td>${f(r.firstFrameMs)}</td><td>${f(r.animationJsMs)}</td>
<td>${r.layoutReads}</td><td>${f(r.fps, 0)}</td><td>${f(r.worstFrameMs, 0)}</td></tr>`).join('')}</table>`;
}
