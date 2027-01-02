# strp-counter

<img src="https://raw.githubusercontent.com/stripearmy/strp-counter-demo/refs/heads/main/assets/strp-counter.gif" width="540" style="max-width: 100%; height: auto;" />

A high-performance animated number counter where CSS moves the digits. JavaScript only writes a CSS variable on
the digits that changed; no JavaScript runs while the animation plays.

### Demo: [https://stripearmy.github.io/strp-counter-demo/](https://stripearmy.github.io/strp-counter-demo/)

## Packages

| Package | For | Install |
|---|---|---|
| [`react-strp-counter`](packages/react) | React 16.8+ | `npm install react-strp-counter` |
| [`ngx-strp-counter`](packages/angular) | Angular 17+ | `npm install ngx-strp-counter` |
| [`strp-counter`](packages/core) | Vanilla JS, or any other framework | `npm install strp-counter` |

All three render the same markup, use the same stylesheet and animate exactly the same way: the formatting and
animation logic lives in `strp-counter`, and the React and Angular packages are thin wrappers around it.

## Repository layout

```
packages/core      strp-counter: formatting, digit animator, vanilla class, stylesheet
packages/react     react-strp-counter (the core is bundled in: no extra dependency)
packages/angular   ngx-strp-counter (standalone component, depends on strp-counter)
test/              behaviour suite every package runs
examples/          vanilla.html
```

## Development

```bash
npm install
npm run build   # core first, then react and angular
npm test        # runs the same behaviour suite against all three packages
```

To try the vanilla example, build, serve the repository root (for example `npx serve .`) and open
`/examples/vanilla.html`.

Publishing: `npm publish` from `packages/core` and `packages/react`; for Angular, `npm publish packages/angular/dist`.
Publish `strp-counter` before `ngx-strp-counter`, which depends on it.

## License

MIT
