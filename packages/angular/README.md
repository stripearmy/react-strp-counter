# ngx-strp-counter

<img src="https://raw.githubusercontent.com/stripearmy/strp-counter-demo/refs/heads/main/assets/strp-counter.gif" width="540" style="max-width: 100%; height: auto;" />

A high-performance, CSS-driven animated counter for Angular 17+. JavaScript only writes a CSS variable on the
digits that changed; the animation runs in CSS, outside Angular's change detection.

Same counter as [`react-strp-counter`](https://www.npmjs.com/package/react-strp-counter) and
[`strp-counter`](https://www.npmjs.com/package/strp-counter) (vanilla JS).

### Demo: [https://stripearmy.github.io/strp-counter-demo/](https://stripearmy.github.io/strp-counter-demo/)

---

## 📦 Installation

```bash
npm install ngx-strp-counter
```

The styles come with the component: there is no stylesheet to add.

---

## 🚀 Usage

```ts
import {Component} from '@angular/core';
import {STRPCounterComponent} from 'ngx-strp-counter';

@Component({
    selector: 'app-price',
    standalone: true,
    imports: [STRPCounterComponent],
    template: `
        <strp-counter
            [value]="price"
            fontSize="48px"
            [minLength]="9"
            delimiter=","
            decimalSeparator="."
            unitLabel="USD"
            unitLabelPosition="left"
            [rollingMode]="true"
            [stepDuration]="0.05"
            easing="cubic-bezier(0.33,0.81,0.1,1.02)"
        />
    `,
})
export class PriceComponent {
    price = 1234567.89;
}
```

For a rich unit label (an icon, an `<svg>`), pass an `<ng-template>`:

```html
<ng-template #euro><svg>...</svg></ng-template>
<strp-counter [value]="total" [unitLabel]="euro" />
```

---

## 🧩 Inputs

| Input               | Type                            | Required | Default                                 | Description |
|---------------------|---------------------------------|----------|-----------------------------------------|-------------|
| `value`             | `number \| string`              | ✅        | —                                       | The number, or a formatted string (`"1,234,567.89"`, `"1.234.567,89"`, `"$1,234"`). Plain numeric strings (e.g. `amount.toFixed(2)`) always use `.` as the decimal point. `NaN`/`Infinity` render as `0` |
| `fontSize`          | `string`                        | ❌        | `"28px"`                                | Font size (the `--strp_fontsize` CSS variable) |
| `minLength`         | `number`                        | ❌        | —                                       | Pads with zeroes on the left, to avoid layout shifts when the number grows a digit |
| `rollingMode`       | `boolean`                       | ❌        | `false`                                 | Jackpot-style rolling animation |
| `stepDuration`      | `number`                        | ❌        | `0.05`                                  | Rolling mode: the roll takes `stepDuration * 10` seconds; each digit to the left waits `stepDuration` seconds longer |
| `delimiter`         | `string \| false`               | ❌        | `false`                                 | Thousands delimiter (e.g. `","`, `" "`) |
| `decimalSeparator`  | `string \| false`               | ❌        | `false`                                 | Decimal point (e.g. `"."`); always shows 2 decimals |
| `unitLabel`         | `string \| TemplateRef`         | ❌        | —                                       | Unit text, or an `<ng-template>` |
| `unitLabelPosition` | `'left' \| 'right'`             | ❌        | `"left"`                                | Where the unit label goes |
| `easing`            | `string \| false`               | ❌        | `"cubic-bezier(0.33, 0.81, 0.1, 1.02)"` | Any CSS easing; `false` means `linear` |

An input bound to `undefined` uses its default.

---

## 🎨 Styling

Bring your own font (a tabular one aligns best, e.g. Roboto Mono, JetBrains Mono, Menlo, SF Mono), in your
global styles:

```css
:root {
    --strp_fontfamily: 'YOUR CUSTOM FONT FAMILY';
}
```

The `<strp-counter>` element itself is the counter's root (`.strp_counter_wrap`).

---

## Server rendering

The digits present on the first render are written inline, so server-rendered pages show the right number before
the app hydrates. Animation code only runs in the browser.

---

## License

MIT
