import {DigitAnimator} from './animator';
import {
    Char,
    DEFAULT_EASING,
    DEFAULT_FONT_SIZE,
    DEFAULT_STEP_DURATION,
    DIGIT_CLASS,
    DIGIT_INNER_CLASS,
    formatNumber,
    getAriaLabel,
    KEY_ATTR,
    SEPARATOR_CLASS,
    unitLabelClassName,
    UnitLabelPosition,
    wrapClassName,
} from './format';

export interface STRPCounterOptions {
    value: number | string;
    fontSize?: string;
    minLength?: number;
    rollingMode?: boolean;
    delimiter?: string | false;
    decimalSeparator?: string | false;
    /** Text, or a DOM node (an icon, an <svg>...). A node is moved into the counter. */
    unitLabel?: string | Node | null;
    unitLabelPosition?: UnitLabelPosition;
    stepDuration?: number;
    easing?: string | false;
}

/**
 * Framework-free counter.
 *
 *     const counter = new STRPCounter(document.querySelector('#price'), {value: 1234, delimiter: ','});
 *     counter.update(1250);
 *     counter.setOptions({rollingMode: true});
 *     counter.destroy();
 */
export class STRPCounter {
    /** The counter's root element (.strp_counter_wrap), appended to the container. */
    readonly element: HTMLDivElement;

    private options: STRPCounterOptions;
    private animator = new DigitAnimator();
    private nodes = new Map<string, HTMLElement>();
    private digitEls = new Map<string, HTMLElement>();
    private labelEl: HTMLDivElement | null = null;
    private chars: Char[] = [];
    private rendered: STRPCounterOptions | null = null;
    private onTransitionEnd = (e: TransitionEvent) => this.animator.transitionEnd(e.propertyName, e.target);

    constructor(container: HTMLElement, options: STRPCounterOptions) {
        this.options = {...options};
        this.element = document.createElement('div');
        this.element.setAttribute('role', 'img');
        this.element.addEventListener('transitionend', this.onTransitionEnd);
        container.appendChild(this.element);
        this.render();
    }

    /** Shows a new value. */
    update(value: number | string): void {
        this.setOptions({value});
    }

    /** Changes any options; the ones not given keep their current value. */
    setOptions(options: Partial<STRPCounterOptions>): void {
        this.options = {...this.options, ...options};
        this.render();
    }

    getOptions(): STRPCounterOptions {
        return {...this.options};
    }

    /** Removes the counter from the page. */
    destroy(): void {
        this.element.removeEventListener('transitionend', this.onTransitionEnd);
        this.element.remove();
        this.nodes.clear();
        this.digitEls.clear();
        this.labelEl = null;
        this.rendered = null;
    }

    private render(): void {
        const o = this.options;
        const prev = this.rendered;
        const rollingMode = !!o.rollingMode;
        const delimiter = o.delimiter ?? false;
        const decimalSeparator = o.decimalSeparator ?? false;
        const stepDuration = o.stepDuration ?? DEFAULT_STEP_DURATION;
        const position = o.unitLabelPosition ?? 'left';
        const unitLabel = o.unitLabel ?? null;
        const el = this.element;

        const formatChanged =
            !prev ||
            prev.value !== o.value ||
            prev.minLength !== o.minLength ||
            (prev.delimiter ?? false) !== delimiter ||
            (prev.decimalSeparator ?? false) !== decimalSeparator;
        if (formatChanged) this.chars = formatNumber(o.value, o.minLength, delimiter, decimalSeparator);

        el.className = wrapClassName(rollingMode);
        const fontSize = o.fontSize ?? DEFAULT_FONT_SIZE;
        const easing = o.easing === false ? 'linear' : o.easing ?? DEFAULT_EASING;
        if (el.style.getPropertyValue('--strp_fontsize') !== fontSize) el.style.setProperty('--strp_fontsize', fontSize);
        if (el.style.getPropertyValue('--strp_easing') !== easing) el.style.setProperty('--strp_easing', easing);

        if (!prev || prev.unitLabel !== unitLabel || prev.unitLabelPosition !== o.unitLabelPosition) {
            this.renderLabel(unitLabel, position);
        }

        const unitText = typeof unitLabel === 'string' || typeof unitLabel === 'number' ? String(unitLabel) : '';
        el.setAttribute('aria-label', getAriaLabel(this.chars, unitText, position));

        if (formatChanged) this.renderChars();

        if (formatChanged || !!prev!.rollingMode !== rollingMode || (prev!.stepDuration ?? DEFAULT_STEP_DURATION) !== stepDuration) {
            this.animator.apply(this.chars, this.digitEls, el, rollingMode, stepDuration);
        }
        this.rendered = {...o};
    }

    private renderLabel(unitLabel: string | Node | null, position: UnitLabelPosition): void {
        if (this.labelEl) this.labelEl.remove();
        this.labelEl = null;
        if (unitLabel === null || unitLabel === '') return;
        const holder = document.createElement('div');
        holder.className = unitLabelClassName(position);
        if (typeof unitLabel === 'object') holder.appendChild(unitLabel);
        else holder.textContent = String(unitLabel);
        this.element.insertBefore(holder, this.element.firstChild);
        this.labelEl = holder;
    }

    // Keyed update: existing elements are never moved or re-created, so running transitions keep going.
    private renderChars(): void {
        const next = new Map<string, HTMLElement>();
        this.chars.forEach((c) => {
            const existing = this.nodes.get(c.key);
            if (existing) next.set(c.key, existing);
        });
        this.nodes.forEach((node, key) => {
            if (!next.has(key)) {
                node.remove();
                this.digitEls.delete(key);
            }
        });

        let cursor: ChildNode | null = this.labelEl ? this.labelEl.nextSibling : this.element.firstChild;
        this.chars.forEach((c) => {
            let node = next.get(c.key);
            if (!node) {
                node = document.createElement('div');
                if (c.digit === null) {
                    node.className = SEPARATOR_CLASS;
                    node.setAttribute('aria-hidden', 'true');
                    node.textContent = c.char;
                } else {
                    node.className = DIGIT_CLASS;
                    node.setAttribute(KEY_ATTR, c.key);
                    const inner = document.createElement('div');
                    inner.className = DIGIT_INNER_CLASS;
                    node.appendChild(inner);
                    this.digitEls.set(c.key, node);
                }
                next.set(c.key, node);
                this.element.insertBefore(node, cursor);
            } else {
                if (c.digit === null && node.textContent !== c.char) node.textContent = c.char;
                cursor = node.nextSibling;
            }
        });
        this.nodes = next;
    }
}
