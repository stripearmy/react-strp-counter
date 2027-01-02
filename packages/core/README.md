# strp-counter

<img src="https://raw.githubusercontent.com/stripearmy/strp-counter-demo/refs/heads/main/assets/strp-counter.gif" width="540" style="max-width: 100%; height: auto;" />

A high-performance, CSS-driven animated counter in plain JavaScript, with no dependencies. JavaScript only writes
a CSS variable on the digits that changed; the animation itself runs in CSS.

Using React or Angular? Use [`react-strp-counter`](https://www.npmjs.com/package/react-strp-counter) or
[`ngx-strp-counter`](https://www.npmjs.com/package/ngx-strp-counter): same counter, with a component API.

### Demo: [https://stripearmy.github.io/strp-counter-demo/](https://stripearmy.github.io/strp-counter-demo/)

---

## 📦 Installation

```bash
npm install strp-counter
```

---

## 🚀 Usage

```js
import {STRPCounter} from 'strp-counter';
import 'strp-counter/css'; // or link strp-counter/styles.css in your HTML

const counter = new STRPCounter(document.querySelector('#price'), {
    value: 1234567.89, // REQUIRED
    fontSize: '48px',
    minLength: 9,
    delimiter: ',',
    decimalSeparator: '.',
    unitLabel: 'USD', // text, or a DOM node such as an <svg>
    unitLabelPosition: 'left',
    rollingMode: true,
    stepDuration: 0.05,
    easing: 'cubic-bezier(0.33,0.81,0.1,1.02)',
});

counter.update(1250000);                  // show a new value
counter.setOptions({rollingMode: false}); // change any option, the others are kept
counter.destroy();                        // remove it from the page
```

The counter is appended to the element you pass. `counter.element` is its root (`.strp_counter_wrap`).

---

## 🧩 Options

| Option              | Type                 | Required | Default                                 | Description |
|---------------------|----------------------|----------|-----------------------------------------|-------------|
| `value`             | `number \| string`   | ✅        | —                                       | The number, or a formatted string (`"1,234,567.89"`, `"1.234.567,89"`, `"$1,234"`). Plain numeric strings (e.g. `amount.toFixed(2)`) always use `.` as the decimal point. `NaN`/`Infinity` render as `0` |
| `fontSize`          | `string`             | ❌        | `"28px"`                                | Font size (the `--strp_fontsize` CSS variable) |
| `minLength`         | `number`             | ❌        | —                                       | Pads with zeroes on the left, to avoid layout shifts when the number grows a digit |
| `rollingMode`       | `boolean`            | ❌        | `false`                                 | Jackpot-style rolling animation |
| `stepDuration`      | `number`             | ❌        | `0.05`                                  | Rolling mode: the roll takes `stepDuration * 10` seconds; each digit to the left waits `stepDuration` seconds longer |
| `delimiter`         | `string \| false`    | ❌        | `false`                                 | Thousands delimiter (e.g. `","`, `" "`) |
| `decimalSeparator`  | `string \| false`    | ❌        | `false`                                 | Decimal point (e.g. `"."`); always shows 2 decimals |
| `unitLabel`         | `string \| Node`     | ❌        | —                                       | Unit (e.g. `"$"`, `"kg"`, or an element). A node is moved into the counter |
| `unitLabelPosition` | `'left' \| 'right'`  | ❌        | `"left"`                                | Where the unit label goes |
| `easing`            | `string \| false`    | ❌        | `"cubic-bezier(0.33, 0.81, 0.1, 1.02)"` | Any CSS easing; `false` means `linear` |

---

## 🎨 Styling

Bring your own font (a tabular one aligns best, e.g. Roboto Mono, JetBrains Mono, Menlo, SF Mono):

```css
:root {
    --strp_fontfamily: 'YOUR CUSTOM FONT FAMILY';
}
```

Everything inside the counter renders LTR. For an RTL unit label, force it back:
`.strp_counter_wrap .YOUR_UNIT_LABEL { direction: rtl !important; }`

---

## For framework authors

Besides the `STRPCounter` class, the package exports its building blocks, which the React and Angular packages use:
`formatNumber` (value to keyed characters), `DigitAnimator` (writes the CSS variables on rendered digit elements),
`getAriaLabel` and the class name constants. Render the markup your framework's way, then call
`animator.apply(chars, elementsByKey, root, rollingMode, stepDuration)` after each render and forward the root's
`transitionend` events to `animator.transitionEnd(e.propertyName, e.target)`.

---

## License

MIT
