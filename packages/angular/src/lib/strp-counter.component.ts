import {
    AfterViewChecked,
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    inject,
    Input,
    NgZone,
    OnChanges,
    OnDestroy,
    PLATFORM_ID,
    SimpleChanges,
    TemplateRef,
    ViewEncapsulation,
} from '@angular/core';
import {isPlatformBrowser, NgTemplateOutlet} from '@angular/common';
import {
    Char,
    DEFAULT_EASING,
    DEFAULT_FONT_SIZE,
    DEFAULT_STEP_DURATION,
    DigitAnimator,
    formatNumber,
    getAriaLabel,
    KEY_ATTR,
    unitLabelClassName,
} from 'strp-counter';
import {STRP_COUNTER_STYLES} from './styles';

/**
 * Animated number counter.
 *
 *     <strp-counter [value]="price" delimiter="," decimalSeparator="." unitLabel="USD" />
 *
 * Angular renders the markup (so server rendering works and change detection stays cheap); the shared
 * core (strp-counter) formats the value and animates the digits by writing CSS variables.
 */
@Component({
    selector: 'strp-counter',
    standalone: true,
    imports: [NgTemplateOutlet],
    changeDetection: ChangeDetectionStrategy.OnPush,
    // The styles are global (like the stylesheet of the vanilla and React packages) and added once.
    encapsulation: ViewEncapsulation.None,
    styles: [STRP_COUNTER_STYLES],
    host: {
        class: 'strp_counter_wrap',
        role: 'img',
        '[class.strp_counter_wrap--rolling]': '!!rollingMode',
        '[attr.aria-label]': 'ariaLabel',
        '[style.--strp_fontsize]': 'fontSize ?? defaults.fontSize',
        '[style.--strp_easing]': 'easing === false ? "linear" : easing ?? defaults.easing',
    },
    template: `
        @if (hasUnitLabel) {
            <div [class]="unitLabelClass">
                @if (unitLabelTemplate) {
                    <ng-container [ngTemplateOutlet]="unitLabelTemplate" />
                } @else {
                    {{ unitLabel }}
                }
            </div>
        }
        @for (c of chars; track c.key) {
            @if (c.digit === null) {
                <div class="strp_counter_num strp_counter_num--delimeter" aria-hidden="true">{{ c.char }}</div>
            } @else {
                <div
                    class="strp_counter_num"
                    [attr.data-strp-key]="c.key"
                    [style.--strp_index]="initial[c.key]"
                    [style.--strp_count]="initial[c.key] === undefined ? null : c.pos"
                >
                    <div class="strp_counter_num_in"></div>
                </div>
            }
        }
    `,
})
export class STRPCounterComponent implements OnChanges, AfterViewChecked, OnDestroy {
    // Like the React props, an input left unset (or bound to undefined) uses its default.
    /** The number, or a formatted string ("1,234.56", "1.234,56", "$1,234"). */
    @Input({required: true}) value!: number | string;
    /** Default "28px". */
    @Input() fontSize?: string;
    @Input() minLength?: number;
    @Input() rollingMode?: boolean;
    @Input() delimiter?: string | false;
    @Input() decimalSeparator?: string | false;
    /** Text, or an <ng-template> for rich content (an icon, an <svg>...). */
    @Input() unitLabel?: string | TemplateRef<unknown> | null;
    /** Default "left". */
    @Input() unitLabelPosition?: 'left' | 'right';
    /** Rolling mode: roll duration is stepDuration * 10 seconds, ripple delay per digit. Default 0.05. */
    @Input() stepDuration?: number;
    /** Any CSS easing; false means linear. */
    @Input() easing?: string | false;

    protected readonly defaults = {fontSize: DEFAULT_FONT_SIZE, easing: DEFAULT_EASING};

    protected chars: Char[] = [];
    protected ariaLabel = '';
    /**
     * Index of the digits present on the first render, written inline so server-rendered markup shows
     * the right value. The bound values never change, so Angular never touches these styles again.
     */
    protected initial: Record<string, number> = {};

    private readonly host: HTMLElement = inject(ElementRef).nativeElement;
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly zone = inject(NgZone);
    private readonly animator = new DigitAnimator();
    private els = new Map<string, HTMLElement>();
    private pending = false;
    private firstRender = true;

    private readonly onTransitionEnd = (e: TransitionEvent) =>
        this.animator.transitionEnd(e.propertyName, e.target);

    constructor() {
        if (this.browser) {
            // Snap-backs only write CSS variables: no need to run change detection for them.
            this.zone.runOutsideAngular(() => this.host.addEventListener('transitionend', this.onTransitionEnd));
        }
    }

    protected get unitLabelTemplate(): TemplateRef<unknown> | null {
        return this.unitLabel instanceof TemplateRef ? this.unitLabel : null;
    }

    protected get hasUnitLabel(): boolean {
        return this.unitLabel !== undefined && this.unitLabel !== null && this.unitLabel !== '';
    }

    protected get unitLabelClass(): string {
        return unitLabelClassName(this.unitLabelPosition ?? 'left');
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['value'] || changes['minLength'] || changes['delimiter'] || changes['decimalSeparator']) {
            this.chars = formatNumber(
                this.value,
                this.minLength,
                this.delimiter ?? false,
                this.decimalSeparator ?? false
            );
            if (this.firstRender) {
                this.chars.forEach((c) => {
                    if (c.digit !== null) this.initial[c.key] = c.digit;
                });
                this.firstRender = false;
            }
            this.pending = true;
        }
        if (changes['rollingMode'] || changes['stepDuration']) this.pending = true;
        const unitText = typeof this.unitLabel === 'string' ? this.unitLabel : '';
        this.ariaLabel = getAriaLabel(this.chars, unitText, this.unitLabelPosition ?? 'left');
    }

    // Runs after Angular has updated the digit elements.
    ngAfterViewChecked(): void {
        if (!this.pending || !this.browser) return;
        this.pending = false;
        const els = new Map<string, HTMLElement>();
        const children = this.host.children;
        for (let i = 0; i < children.length; i++) {
            const key = children[i].getAttribute(KEY_ATTR);
            if (key) els.set(key, children[i] as HTMLElement);
        }
        this.els = els;
        this.animator.apply(
            this.chars,
            this.els,
            this.host,
            !!this.rollingMode,
            this.stepDuration ?? DEFAULT_STEP_DURATION
        );
    }

    ngOnDestroy(): void {
        this.host.removeEventListener('transitionend', this.onTransitionEnd);
    }
}
