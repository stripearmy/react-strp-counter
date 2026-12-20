# react-strp-counter

<img src="https://raw.githubusercontent.com/stripearmy/strp-counter-demo/refs/heads/main/assets/strp-counter.gif" width="540" style="max-width: 100%; height: auto;" />

A high-performance, CSS-only animated counter for React that never re-renders on value updates.

Ideal for dashboards, KPIs, and animated counters where performance and visual smoothness matter.

Not using React? The same counter is available for Angular ([`ngx-strp-counter`](https://www.npmjs.com/package/ngx-strp-counter))
and vanilla JS ([`strp-counter`](https://www.npmjs.com/package/strp-counter)).

_LIGHT Package Size:_

[![minzip size](https://badgen.net/bundlephobia/minzip/react-strp-counter?color=blue)](https://badgen.net/bundlephobia/minzip/react-strp-counter?color=blue)

### Demo: [https://stripearmy.github.io/strp-counter-demo/](https://stripearmy.github.io/strp-counter-demo/)

---

## ✨ Features

- ⚡ Memoized, no DOM re-creation — existing digit elements are reused and only changed digits are touched
- 🔁 2 modes:
    - **Static**: Only changed digits animate
    - **Rolling**: Seamless jackpot-style rolling using duplicated digit strings
- 🧩 Accepts numbers or formatted strings (`"1,234,567.89"`, `"1.234.567,89"`, `"$1,234"`)
- 🏷 Optional unit label with positioning
- 🧠 Ripple-style animation with dynamic delay per digit
- 🦻 `aria-label` with the formatted value (and string unit label)
- 🖥 SSR-friendly — server markup already shows the correct digits

---

## How It Works

The component is memoized, and all animation is driven by CSS variables written directly to the DOM.
Every digit is pre-rendered via CSS content (:before) and animated with transform. A value change causes one cheap
React render; digit elements are keyed from the right, so they are never re-created, even when the number grows a
digit on the left.

In rolling mode, changed digits animate smoothly from their current index to index + 10 (which wraps visually), and
snap back when the transition ends (`transitionend`). If a new value arrives mid-roll, the digit continues forward from
where it currently is on screen.

---

## 📦 Installation

```bash
npm install react-strp-counter
```

or

```bash
yarn add react-strp-counter
```

---

## 🚀 Usage

```tsx
// import STRPCounter
import {STRPCounter} from 'react-strp-counter';
// import CSS
import 'react-strp-counter/css';

<STRPCounter
    value={1234567.89} // REQUIRED
    fontSize="48px" // optional
    minLength={9} // optional
    delimiter="," // optional
    decimalSeparator="." // optional
    unitLabel="USD" // optional
    unitLabelPosition="left" // optional
    rollingMode={true} // optional
    stepDuration={0.05} // optional
    easing={"cubic-bezier(0.33,0.81,0.1,1.02)"} // optional
/>
```

---

## 🧩 Props

| Prop                | Type                        | Required | Default                                 | Description                                                                                                                                                                                          |
|---------------------|-----------------------------|----------|-----------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `value`             | `number \| string`          | ✅        | —                                       | The numeric value or formatted string to render. Plain numeric strings (e.g. `amount.toFixed(2)`) always use `.` as the decimal point. In pre-formatted strings, grouping characters are ignored; the decimal point is `.` or your `decimalSeparator`, whichever appears once and last. `NaN`/`Infinity` render as `0` |
| `fontSize`          | `string`                    | ❌        | `"28px"`                                | Font size (used as `--strp_fontsize` CSS variable)                                                                                                                                                   |
| `minLength`         | `number`                    | ❌        | —                                       | Pad with zeroes on the left to reach minimum character length, used to avoid layout shifts when your number has to add a digit from the left side, optional, but I highly suggest to always use this |
| `rollingMode`       | `boolean`                   | ❌        | `false`                                 | If true, enables jackpot-style rolling animation                                                                                                                                                     |
| `stepDuration`      | `number`                    | ❌        | 0.05                                    | Optional, used with <b>rollingMode</b>. Roll duration is `stepDuration * 10` seconds; each digit to the left waits `stepDuration` seconds longer (ripple)                                            |
| `delimiter`         | `string \| false`           | ❌        | `false`                                 | Thousands delimiter (e.g. ",", " ")                                                                                                                                                                  |
| `decimalSeparator`  | `string \| false`           | ❌        | `false`                                 | Decimal point (e.g. "."), always add 2 decimals if you use this                                                                                                                                      |
| `unitLabel`         | `string \| React.ReactNode` | ❌        | —                                       | Optional unit (e.g. "$", "kg", "`<div />`", "`<svg />`" etc.)                                                                                                                                        |
| `unitLabelPosition` | `'left' \| 'right'`         | ❌        | `"left"`                                | Where to place the unit label                                                                                                                                                                        |
| `easing`            | `string \| false`           | ❌        | `"cubic-bezier(0.33, 0.81, 0.1, 1.02)"` | If set to "false" component will use "linear" instead. Feel free to pass your custom easing                                                                                                          |

---

## 🧠 Best Practices

Use tabular fonts (e.g. <b>Roboto Mono, JetBrains Mono, Menlo, SF Mono</b>) for perfect alignment.

Font used in demo is <b>Big Shoulders Stencil</b>

---

## 🎨 Styling (Bring Your Own FONT)

You are required to supply your own FONT.

The package does not include any fonts to make it as lightweight as possible.

Code below:

```css
.strp_counter_wrap {
    --strp_fontfamily: 'YOUR CUSTOM FONT FAMILY';
}
```

or

```css
:root {
    --strp_fontfamily: 'YOUR CUSTOM FONT FAMILY';
}
```

---

## 🎨 Styling (for RTL users)

Everything inside the component is forced to render in <b>LTR</b> state, if you supply a <b>RTL unitLabel</b> please
force it to be rendered as RTL

```css
.strp_counter_wrap .YOUR_CUSTOM_UNITLABEL {
    direction: rtl !important;
}
```

---

## Animation Modes

### 1. Default Mode (rollingMode: false)

- Digits animate directly to the new value using CSS transitions.
- No infinite-roll illusion; transitions go straight to the next index.
- Transitions are smooth but not "slot machine style".
- Ideal for standard animated counters and real-time updates.

### 2. Rolling Mode (rollingMode: true)

- The leftmost changed digit moves straight to its new value (like an odometer: `1299 → 1300` moves the `2` one step).
- Every changed digit to its right rolls upward through a full cycle to reach its new value.
- Designed to mimic a jackpot / slot machine animation.
- Digits on the right change first; left digits delay proportionally (`stepDuration` per digit).
- After rolling, digits snap back to correct value without transition (visually seamless).
- Ideal for flashy counters, jackpots, or game-like UIs.

---

## Ripple Effect Explained

Digits that change closer to the right animate first. Those to the left wait slightly longer.

This creates a smooth ripple reminiscent of jackpot reels or odometers.

If a digit doesn’t change, it doesn't animate.

---

## Performance

This package is designed to animate without layout thrashing. The component is memoized, so unrelated parent
re-renders are skipped, and a value change only writes CSS variables on the digits that changed. No layout is forced
during a normal update (one batched read only when a roll is interrupted by a new value). No animations are handled
via JavaScript; all transitions are GPU-accelerated and run purely via CSS variables.

---

## Contributing

Pull requests are welcome. For major changes, please open an issue first
to discuss what you would like to change.

## License

MIT
