import { html, nothing, type PropertyValues } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { TpElement } from '../../foundation/element.js';
import { TpFormElement } from '../../foundation/form-element.js';
import { ControllableState } from '../../foundation/controllable-state.js';
import {
  TpOpenChangeEvent,
  TpValueChangeEvent,
  TpValueCommitEvent,
} from '../../foundation/events.js';
import type { ChangeReason, ValueChangeDetail } from '../../foundation/types.js';
import { defaultTrue } from '../../foundation/converters.js';
import { bindPart, preventComponentHandling } from '../../foundation/part.js';
import { CleanupScope } from '../../foundation/services.js';
import { observeSubtree } from '../../foundation/observation.js';
import { containNestedEvents } from '../../foundation/nested-events.js';
import { surfaceInteraction } from '../../foundation/surface-focus.js';
import type { TpSurfaceOpenChangeEvent } from '../../foundation/surface-state.js';
import type { CustomElementConstructorWithTag } from '../../foundation/define.js';
import { NumberFieldController } from '../../foundation/number-field/controller.js';
import { setPartComposition } from '../../presentation/controller.js';
import { colorPickerPresentation } from '../../presentation/families/color-picker.js';
import { TpSlider } from '../../components/slider/slider.js';
import type { SliderValue } from '../../components/slider/types.js';
import { TpInput } from '../../components/input/input.js';
import { TpColorInput } from '../../components/color-input/color-input.js';
import { TpInputGroup } from '../../components/input-group/input-group.js';
import { TpFieldGroup } from '../../components/field-group/field-group.js';
import { TpSelect } from '../../components/select/select.js';
import { TpButton } from '../../components/button/button.js';
import { TpButtonGroup } from '../../components/button-group/button-group.js';
import { TpButtonGroupText } from '../../components/button-group/text.js';
import { TpCopyButton } from '../../components/copy-button/copy-button.js';
import { TpIcon } from '../../components/icon/icon.js';
import { TpLabel } from '../../components/label/label.js';
import { TpTabs } from '../../components/tabs/tabs.js';
import { TpToggleGroup } from '../../components/toggle-group/toggle-group.js';
import { TpToggle } from '../../components/toggle/toggle.js';
import { TpPopover } from '../../components/popover/popover.js';
import { TpTooltip } from '../../components/tooltip/tooltip.js';
import { pipetteIcon } from '../../icons/pipette.js';
import { paletteIcon } from '../../icons/color-palette.js';
import {
  ALPHA_CHANNEL,
  channelDefinitions,
  clampChannel,
  formatChannelValue,
  type ChannelDefinition,
} from '../../foundation/color/channels.js';
import {
  HARMONY_RULES,
  harmonyBaseIndex,
  harmonyColors,
  harmonyPrincipals,
  seedCustomHandles,
  type HarmonyRule,
  type Hsv,
} from './color/harmony.js';
import { contrastColor } from '../../foundation/color/contrast.js';
import { ringSegments } from './palette-ring.js';
import { parseColor } from '../../foundation/color/parse.js';
import type {
  ColorCollection,
  ColorCollectionEntry,
} from '../../foundation/color-palette/types.js';
import {
  displayColor,
  flatGradient,
  normalizeColorText,
  serializeColor,
} from '../../foundation/color/serialize.js';
import {
  COLOR_FORMATS,
  color,
  isColorFormat,
  type ColorFormat,
  type ColorValue,
} from '../../foundation/color/types.js';
import { channelName, channelValueText, dimensionLabel, stepForKey } from './dimensions.js';
import { pickScreenColor, supportsEyeDropper } from './eyedropper.js';
import {
  alphaGradient,
  areaGradient,
  channelGradient,
  hueConicGradient,
  hueGradient,
  wheelGradient,
} from './gradients.js';
import {
  channelDisplayValue,
  fromHsv,
  stickyHsv,
  toWorkingSpace,
  withAlpha,
  withChannel,
} from './model.js';
import { resolveStrings } from './strings.js';
import { colorPickerStyles } from './styles.js';
import {
  HUE_CHANNEL,
  VALUE_CHANNEL,
  type ColorSurfaceChangeDetail,
} from './surfaces/surface-element.js';
import { TpColorPickerArea } from './surfaces/area.js';
import { TpColorPickerWheel } from './surfaces/wheel.js';
import { TpColorPickerTriangle } from './surfaces/triangle.js';
import { renderSwatchRow } from './views/swatches.js';
import { TpColorPalette } from '../color-palette/color-palette.js';
import {
  COLOR_PICKER_VIEWS,
  listConverter,
  type ColorPickerChangeMetadata,
  type ColorPickerPicker,
  type ColorPickerShape,
  type ColorPickerSize,
  type ColorPickerStrings,
  type ColorPickerSurface,
  type ColorPickerView,
  type ColorSwatchInput,
} from './types.js';

/** Called with each `tp-value-change` proposal of a new color, on every step of a drag or edit. */
export type ColorPickerValueChangeCallback = (event: TpValueChangeEvent<string>) => void;
/** Called with each `tp-value-commit` when a pick settles, such as on release or Enter. */
export type ColorPickerValueCommitCallback = (event: TpValueCommitEvent<string>) => void;

interface DragSnapshot {
  readonly value: string;
  readonly hsv: Hsv;
}
interface ImmediateCommit {
  readonly reason: ChangeReason;
  readonly source: Event | undefined;
  readonly previous: string;
  readonly metadata: ColorPickerChangeMetadata;
}
interface NumberFieldBinding {
  readonly controller: NumberFieldController;
  readonly root: HTMLElement;
  readonly input: TpInput;
  readonly scope: CleanupScope;
  /** Refreshed on every update: a key such as `lightness` has one definition per format. */
  definition: ChannelDefinition;
  previous: string | null;
}
/** Which HSV component a composed Slider edits when it is not a channel of the format. */
type HsvKey = 'h' | 'v';
interface SliderOptions {
  readonly hsv?: HsvKey;
  readonly visibleLabel?: boolean;
}

const BLACK = color('srgb', [0, 0, 0]);
const FORMAT_STRING_KEYS: Readonly<Record<ColorFormat, keyof ColorPickerStrings>> = {
  hex: 'formatHex',
  rgb: 'formatRgb',
  hsl: 'formatHsl',
  hwb: 'formatHwb',
  hsv: 'formatHsv',
  lab: 'formatLab',
  oklab: 'formatOklab',
  oklch: 'formatOklch',
  cmyk: 'formatCmyk',
};
const VIEW_STRING_KEYS: Readonly<Record<ColorPickerView, keyof ColorPickerStrings>> = {
  area: 'viewArea',
  sliders: 'viewSliders',
  wheel: 'viewWheel',
  triangle: 'viewTriangle',
};
const HARMONY_STRING_KEYS: Readonly<Record<HarmonyRule, keyof ColorPickerStrings>> = {
  none: 'harmonyNone',
  complementary: 'harmonyComplementary',
  analogous: 'harmonyAnalogous',
  triad: 'harmonyTriad',
  compound: 'harmonyCompound',
  custom: 'harmonyCustom',
};
const NESTED_EVENT_TYPES = [
  'tp-value-change',
  'tp-value-commit',
  'tp-field-value',
  'tp-format-change',
  'tp-view-change',
  'tp-harmony-change',
  'tp-open-change',
  'tp-open-change-complete',
  'tp-presence-complete',
] as const;
const NESTED_HOSTS =
  'tp-slider, tp-select, tp-color-input, tp-input, tp-input-group, tp-field-group, tp-button, tp-button-group, tp-button-group-text, tp-copy-button, tp-tooltip, tp-label, tp-tabs, tp-toggle-group, tp-toggle, tp-popover';
const SURFACES = 'tp-color-picker-area, tp-color-picker-wheel, tp-color-picker-triangle';
const isView = (value: unknown): value is ColorPickerView =>
  typeof value === 'string' && (COLOR_PICKER_VIEWS as readonly string[]).includes(value);
const isHarmony = (value: unknown): value is HarmonyRule =>
  typeof value === 'string' && (HARMONY_RULES as readonly string[]).includes(value);
const stop = (event: Event): void => event.stopPropagation();
/** The hex editor's width in spacing units: the `#` prefix and six digits. */
const HEX_FIELD_UNITS = 24;
/**
 * A numeric editor's width in spacing units for its widest value: the inline padding, the
 * characters of the widest number (sign, integer digits, decimal point and fraction digits) in
 * the monospace font, and the unit suffix.
 */
function fieldUnits(definition: ChannelDefinition): number {
  const integer = Math.max(
    String(Math.trunc(Math.abs(definition.max))).length,
    String(Math.trunc(Math.abs(definition.min))).length,
  );
  const characters =
    integer + (definition.min < 0 ? 1 : 0) + (definition.precision ? definition.precision + 1 : 0);
  return Math.ceil(6 + characters * 2.25 + (definition.unit ? 4 : 0));
}

/**
 * Edits one CSS color through a saturation and brightness area with hue and alpha Sliders, a
 * format Select and numeric fields, with further views (channel sliders, a harmony wheel, a hue
 * ring with a triangle, swatches, schemes), inline or in a popup. The value is serialized in the
 * active format while a floating-point color is kept internally, so switching formats or dragging
 * never accumulates rounding. Form-associated: `name` submits the color string.
 *
 * @slot footer - Content below the panel, such as an action row; hidden while empty.
 * @slot trigger - Replaces the popup picker's default swatch trigger.
 *
 * @fires tp-value-change - Cancelable color proposal; `detail.metadata` carries the floating-point
 * `color` and, when known, the edited `channel` and `surface`. A refused proposal changes nothing.
 * @fires tp-value-commit - A settled color: once per drag on release, and at once for keys,
 * swatches, the eyedropper and field commits.
 * @fires tp-format-change - Cancelable format proposal from the format Select.
 * @fires tp-view-change - Cancelable view proposal from the view tabs.
 * @fires tp-harmony-change - Cancelable harmony rule proposal from the Harmony Select.
 * @fires tp-open-change - Cancelable proposal to open or close the popup.
 * @fires tp-open-change-complete - After the popup finishes opening or closing; `detail.open`.
 * @fires tp-field-value - Each committed value, for a surrounding Field's validation state.
 */
export class TpColorPicker extends TpFormElement<string> {
  static tagName = 'tp-color-picker';
  /** Library elements this element renders; defining it defines them too. */
  static get elementDependencies(): readonly CustomElementConstructorWithTag[] {
    return [
      TpColorPickerArea,
      TpColorPickerWheel,
      TpColorPickerTriangle,
      TpSlider,
      TpColorInput,
      TpInput,
      TpInputGroup,
      TpFieldGroup,
      TpSelect,
      TpButton,
      TpButtonGroup,
      TpButtonGroupText,
      TpCopyButton,
      TpIcon,
      TpLabel,
      TpTabs,
      TpToggleGroup,
      TpToggle,
      TpPopover,
      TpTooltip,
      TpColorPalette,
    ];
  }
  static override presentation = colorPickerPresentation;
  static override properties = {
    ...TpFormElement.properties,
    value: { type: String, noAccessor: true },
    defaultValue: { type: String, attribute: 'default-value' },
    format: { type: String, noAccessor: true },
    defaultFormat: { type: String, attribute: 'default-format' },
    formats: { converter: listConverter },
    alpha: { type: Boolean, converter: defaultTrue },
    picker: { type: String, reflect: true },
    views: { converter: listConverter },
    view: { type: String, noAccessor: true },
    defaultView: { type: String, attribute: 'default-view' },
    fields: { type: Boolean, converter: defaultTrue },
    formatSelect: { type: Boolean, attribute: 'format-select', converter: defaultTrue },
    preview: { type: Boolean, converter: defaultTrue },
    eyedropper: { type: Boolean, converter: defaultTrue },
    palette: { type: Boolean, converter: defaultTrue },
    size: { type: String, reflect: true },
    shape: { type: String, reflect: true },
    harmony: { type: String, noAccessor: true },
    defaultHarmony: { type: String, attribute: 'default-harmony' },
    swatches: { attribute: false },
    recent: { attribute: false },
    collections: { attribute: false },
    allowWheelScrub: { type: Boolean, attribute: 'allow-wheel-scrub' },
    label: { type: String },
    locale: { type: String },
    strings: { attribute: false },
    open: { type: Boolean, noAccessor: true },
    defaultOpen: { type: Boolean, attribute: 'default-open' },
  };
  static override styles = [TpElement.styles, colorPickerStyles];

  /**
   * Starting color of an uncontrolled picker, in any CSS color notation; form reset returns to it.
   */
  defaultValue: string | undefined;
  /** Starting format of an uncontrolled format choice; the value is serialized in it. */
  defaultFormat: ColorFormat | undefined;
  /** The formats the format Select offers, in order (a space-separated list as an attribute). */
  formats: readonly ColorFormat[] = COLOR_FORMATS;
  /**
   * Whether the color carries alpha: an alpha Slider and field, and transparency in the value. Turn
   * it off to keep every published value opaque.
   */
  alpha = true;
  /**
   * Renders the panel in place, or inside a Popover opened from a swatch trigger with a header that
   * compares, copies and picks from the screen.
   */
  picker: ColorPickerPicker = 'inline';
  /**
   * The views on offer, in tab order (a space-separated list as an attribute); more than one adds a
   * tab strip.
   */
  views: readonly ColorPickerView[] = ['area'];
  /** Starting view of an uncontrolled view choice; without it the first of `views` opens. */
  defaultView: ColorPickerView | undefined;
  /** Shows the row of numeric fields for the channels of the active format. */
  fields = true;
  /** Shows the Select that switches the active format. */
  formatSelect = true;
  /** Shows the swatch of the current color. */
  preview = true;
  /** Offers the screen color picker where the browser supports it. */
  eyedropper = true;
  /**
   * Offers the Color palette: a Toggle after the eyedropper opens it over the picker's body, with
   * the saved and recent colors and `collections`.
   */
  palette = true;
  /** Whether the palette covers the body; the palette Toggle and Escape switch it. */
  #paletteOpen = false;
  /** Scales the surfaces, tracks, thumbs and swatches together. */
  size: ColorPickerSize = 'default';
  /** Shapes the preview and the swatches as squares or circles. */
  shape: ColorPickerShape = 'square';
  /**
   * Starting rule of an uncontrolled harmony choice on the wheel. Prefer it in markup: a `harmony`
   * attribute makes the rule controlled.
   */
  defaultHarmony: HarmonyRule | undefined;
  /** Saved colors for the swatches view: a flat list of CSS colors or labeled groups of them. */
  swatches: readonly ColorSwatchInput[] = [];
  /** Recent colors supplied by the application; the widget keeps no history of its own. */
  recent: readonly string[] = [];
  /**
   * Swatch collections for the swatches view, after the saved and recent colors: documents
   * imported from `@tweakpad/ui/color-palette/collections/<id>`, or loaders, such as
   * `colorCollectionCatalog`, that the palette calls only when their collection becomes active.
   * The palette's default collection is always offered first; the view opens on the saved colors
   * or the first collection.
   */
  collections: readonly ColorCollectionEntry[] = [];
  /**
   * Lets the mouse wheel step the hovered surface or Slider; off so that scrolling the page never
   * edits the color.
   */
  allowWheelScrub = false;
  /**
   * Accessible name of the picker's group and the prefix of every dimension's name; a surrounding
   * Field supplies it otherwise.
   */
  label = '';
  /** Locale used to format the numbers in the fields. */
  locale = '';
  /**
   * Replaces built-in names and messages (channel names, view tabs, harmony rules, scheme rows) for
   * localization.
   */
  strings: Partial<ColorPickerStrings> = {};
  /** Opens the popup on first render, for an uncontrolled popup picker. */
  defaultOpen = false;
  /**
   * Called synchronously with each `tp-value-change` proposal, before listeners; a controlled owner
   * writes `value` back here to accept it.
   */
  onValueChange: ColorPickerValueChangeCallback | undefined;
  /** Called with each settled value, once per drag, keystroke, swatch press or field commit. */
  onValueCommitted: ColorPickerValueCommitCallback | undefined;

  #provided: string | undefined;
  #providedFormat: ColorFormat | undefined;
  #providedView: ColorPickerView | undefined;
  #providedHarmony: HarmonyRule | undefined;
  #providedOpen: boolean | undefined;
  #model: ColorValue | null = null;
  #modelText = '';
  #hsv: Hsv = { h: 0, s: 0, v: 0 };
  #pending: { color: ColorValue; hsv: Hsv; text: string } | null = null;
  #immediate: ImmediateCommit | undefined;
  #dragSnapshot: DragSnapshot | undefined;
  #dragging = false;
  #suppressedSlider: TpSlider | null = null;
  /** Reason of the composed Slider's latest drag proposal, for a release the Slider did not commit. */
  #sliderReason: 'track-press' | 'drag' | undefined;
  #hexText = '';
  /** The value when the popup opened; the comparison swatch restores it. */
  #original: string | undefined;
  #customHandles: readonly Hsv[] = [];
  #paletteSource:
    { key: readonly unknown[]; collections: readonly ColorCollectionEntry[] } | undefined;
  #numberFields = new Map<string, NumberFieldBinding>();
  #registeredParts = new Map<Element, () => void>();
  #composed = new WeakSet<Element>();
  #composition: object | undefined;
  #panel: HTMLElement | null = null;
  #authoredTrigger = false;
  /** An authored Color input trigger the widget keeps in sync (uwg-cp-req-ana-trigger). */
  #colorTrigger: TpColorInput | null = null;
  #syncingColorTrigger = false;
  #registeredTrigger: { element: HTMLElement; popover: TpPopover; release(): void } | undefined;
  #releaseLight: (() => void) | undefined;
  /**
   * No constituent lane event leaves this shadow root (uwg-cp-req-evt-2); the inline and popup
   * panels bind these listeners too.
   */
  readonly #nestedListeners = containNestedEvents(this, { types: NESTED_EVENT_TYPES, on: 'root' });
  #eyedropperAbort: AbortController | undefined;
  #strings: ColorPickerStrings = resolveStrings();
  #eyedropperSupported = false;

  readonly #state = new ControllableState<string>({
    host: this,
    initialValue: '',
    readControlledValue: () =>
      this.#provided === undefined ? undefined : this.#normalize(this.#provided),
    readDefaultValue: () =>
      this.defaultValue === undefined ? undefined : this.#normalize(this.defaultValue),
    hasDefaultValue: () => this.defaultValue !== undefined,
    equals: (a, b) => a === b,
    onChange: (event) => this.onValueChange?.(event),
    onCommit: (value, previous, reason) => this.#committed(value, previous, reason),
    diagnostic: (message) => this.diagnose('color-picker-state', message),
  });
  readonly #formatState = new ControllableState<ColorFormat>({
    host: this,
    initialValue: 'hex',
    readControlledValue: () => this.#providedFormat,
    readDefaultValue: () => this.defaultFormat,
    hasDefaultValue: () => this.defaultFormat !== undefined,
    eventFactory: (value, previous, reason, sourceEvent, options) =>
      new TpValueChangeEvent(value, previous, reason, sourceEvent, options, 'tp-format-change'),
    onCommit: (format, previous, reason) => this.#formatCommitted(format, previous, reason),
    diagnostic: (message) => this.diagnose('color-picker-format', message),
  });
  readonly #viewState = new ControllableState<ColorPickerView>({
    host: this,
    initialValue: 'area',
    readControlledValue: () => this.#providedView,
    readDefaultValue: () => this.defaultView ?? this.views[0] ?? 'area',
    hasDefaultValue: () => this.defaultView !== undefined,
    eventFactory: (value, previous, reason, sourceEvent, options) =>
      new TpValueChangeEvent(value, previous, reason, sourceEvent, options, 'tp-view-change'),
    onCommit: () => this.requestUpdate(),
    diagnostic: (message) => this.diagnose('color-picker-view', message),
  });
  readonly #harmonyState = new ControllableState<HarmonyRule>({
    host: this,
    initialValue: 'none',
    readControlledValue: () => this.#providedHarmony,
    readDefaultValue: () => this.defaultHarmony,
    hasDefaultValue: () => this.defaultHarmony !== undefined,
    eventFactory: (value, previous, reason, sourceEvent, options) =>
      new TpValueChangeEvent(value, previous, reason, sourceEvent, options, 'tp-harmony-change'),
    onCommit: (rule, previous) => this.#harmonyCommitted(rule, previous),
    diagnostic: (message) => this.diagnose('color-picker-harmony', message),
  });

  // ---- public value lane -----------------------------------------------------------------

  override get value(): string {
    return this.#state.value;
  }
  override set value(value: string) {
    const previous = this.value;
    this.#provided = value === null || value === undefined ? undefined : String(value);
    if (this.hasUpdated) this.#state.sync();
    this.requestUpdate('value', previous);
  }
  /**
   * The format the value is serialized in; any CSS color goes in, and `value` reads back in this
   * format.
   * @default 'hex'
   */
  get format(): ColorFormat {
    return this.#formatState.value;
  }
  set format(value: ColorFormat) {
    const previous = this.format;
    const next = isColorFormat(value) ? value : undefined;
    // Provided before the first update (or while controlled): the lane is owner-authoritative.
    // Written later on an uncontrolled lane: an ordinary programmatic proposal.
    if (!this.hasUpdated || this.#formatState.controlled) {
      this.#providedFormat = next;
      if (this.hasUpdated) this.#formatState.sync();
    } else if (next) this.#formatState.set(next, 'programmatic');
    this.requestUpdate('format', previous);
  }
  /**
   * The active view among `views`.
   * @default 'area'
   */
  get view(): ColorPickerView {
    return this.#viewState.value;
  }
  set view(value: ColorPickerView) {
    const previous = this.view;
    const next = isView(value) ? value : undefined;
    if (!this.hasUpdated || this.#viewState.controlled) {
      this.#providedView = next;
      if (this.hasUpdated) this.#viewState.sync();
    } else if (next) this.#viewState.set(next, 'programmatic');
    this.requestUpdate('view', previous);
  }
  /**
   * The harmony rule that derives extra handles on the wheel.
   * @default 'none'
   */
  get harmony(): HarmonyRule {
    return this.#harmonyState.value;
  }
  set harmony(value: HarmonyRule) {
    const previous = this.harmony;
    const next = isHarmony(value) ? value : undefined;
    if (!this.hasUpdated || this.#harmonyState.controlled) {
      this.#providedHarmony = next;
      if (this.hasUpdated) this.#harmonyState.sync();
    } else if (next) this.#harmonyState.set(next, 'programmatic');
    this.requestUpdate('harmony', previous);
  }
  /** Popup open state; the composed Popover remains the state owner. */
  get open(): boolean {
    return this.#popover?.open ?? this.#providedOpen ?? this.defaultOpen;
  }
  set open(value: boolean | undefined) {
    const previous = this.open;
    this.#providedOpen = value === undefined || value === null ? undefined : Boolean(value);
    this.requestUpdate('open', previous);
  }

  /** The internal floating-point color in the working space of the format, or null when empty. */
  get color(): ColorValue | null {
    return this.#model;
  }
  /** Whether the value is owned by the application through `value`. */
  get controlled(): boolean {
    return this.#state.controlled;
  }
  /** Whether a pointer drag on a surface or Slider is in progress. */
  get dragging(): boolean {
    return this.#dragging;
  }
  /** Whether the browser offers a screen color picker, so `pickFromScreen()` can work. */
  get supportsEyeDropper(): boolean {
    return this.#eyedropperSupported;
  }
  /** Harmony colors in the active format: the base color first, then the derived handles. */
  get harmonyColors(): readonly string[] {
    const model = this.#model;
    if (!model || this.harmony === 'none') return [];
    const colors = this.#wheelColors();
    const baseIndex = harmonyBaseIndex(this.harmony);
    const ordered = [colors[baseIndex]!, ...colors.filter((_, index) => index !== baseIndex)];
    return ordered.map((hsv) =>
      serializeColor(fromHsv(hsv, model.alpha, this.format), this.format),
    );
  }

  /** Proposes and commits a color; returns whether the proposal was accepted. */
  setValue(
    value: string | ColorValue,
    reason: ChangeReason = 'programmatic',
    sourceEvent?: Event,
  ): boolean {
    const parsed = typeof value === 'string' ? parseColor(value) : value;
    if (!parsed) return this.#proposeText('', reason, sourceEvent, {});
    return this.#proposeColor(
      this.#adoptAlpha(toWorkingSpace(parsed, this.format)),
      reason,
      sourceEvent,
      { immediate: true },
    );
  }

  /** Opens the platform eyedropper; resolves true when a color was picked and accepted. */
  async pickFromScreen(): Promise<boolean> {
    const owner = this.ownerDocument.defaultView;
    if (!owner || !supportsEyeDropper(owner) || this.effectiveDisabled || this.readOnly)
      return false;
    this.#eyedropperAbort?.abort();
    const abort = (this.#eyedropperAbort = new AbortController());
    const picked = await pickScreenColor(owner, abort.signal);
    if (this.#eyedropperAbort === abort) this.#eyedropperAbort = undefined;
    if (!picked || !this.isConnected) return false;
    const parsed = parseColor(picked);
    if (!parsed) return false;
    return this.#proposeColor(
      this.#adoptAlpha(toWorkingSpace(parsed, this.format)),
      'trigger-press',
      new Event('tp-eyedropper'),
      { immediate: true, surface: 'eyedropper' },
    );
  }

  /** Opens or closes the popup picker through the composed Popover. */
  setOpen(open: boolean, reason: ChangeReason = 'programmatic', event?: Event): boolean {
    const popover = this.#popover;
    if (!popover) return false;
    return popover.setOpen(open, reason, event);
  }
  /** Closes the popup picker. */
  close(): void {
    this.setOpen(false, 'imperative-action');
  }

  // ---- lifecycle ---------------------------------------------------------------------------

  override connectedCallback(): void {
    super.connectedCallback();
    // Field discovers its control through this marker (Field's selector list is closed).
    this.setAttribute('data-field-control', '');
    this.#eyedropperSupported = supportsEyeDropper(this.ownerDocument.defaultView);
    // Light-DOM children only: host attribute writes from updated() must not re-enter.
    this.#releaseLight = observeSubtree(this, () => this.requestUpdate(), {
      content: true,
      attributes: false,
      subtree: false,
    });
    // Restore the authored trigger, field bindings and nested parts released on detach.
    if (this.hasUpdated) this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.#releaseLight?.();
    this.#releaseLight = undefined;
    this.#eyedropperAbort?.abort();
    this.#eyedropperAbort = undefined;
    this.#dragSnapshot = undefined;
    this.#suppressedSlider = null;
    for (const binding of this.#numberFields.values()) this.#disposeField(binding);
    this.#numberFields.clear();
    for (const release of this.#registeredParts.values()) release();
    this.#registeredParts.clear();
    this.#colorTrigger?.removeEventListener('tp-value-change', this.#colorTriggerChange);
    this.#colorTrigger = null;
    this.#registeredTrigger?.release();
    this.#registeredTrigger = undefined;
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('strings')) this.#strings = resolveStrings(this.strings);
    this.#state.initialize();
    this.#formatState.initialize();
    this.#viewState.initialize();
    this.#harmonyState.initialize();
    if (changed.has('alpha') && !this.alpha && this.#model && this.#model.alpha < 1)
      this.#state.reconcile(this.#serialize(withAlpha(this.#model, 1)));
    if (this.#modelText !== this.value) this.#adoptText(this.value);
    this.#authoredTrigger = this.querySelector(':scope > [slot="trigger"]') !== null;
    // A popup that opens without a proposal (initially open) still snapshots the original.
    if (this.picker === 'popup' && this.open && this.#original === undefined)
      this.#original = this.value;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const model = this.#model;
    this.toggleAttribute('data-empty', !model);
    this.toggleAttribute('data-dragging', this.#dragging);
    this.setAttribute('data-view', this.view);
    this.setAttribute('data-picker', this.picker);
    this.setAttribute('data-format', this.format);
    this.toggleAttribute('data-alpha', this.alpha);
    this.setAttribute('data-harmony', this.harmony);
    this.toggleAttribute('data-eyedropper', this.#eyedropperSupported && this.eyedropper);
    this.toggleAttribute('data-open', this.picker === 'popup' && this.open);
    this.setFormValue(this.value || null, this.value);
    this.setRequiredValidity(this.required && !this.value, this.#strings.valueMissing);
    if (!this.isConnected) return;
    this.#syncNumberFields();
    this.#syncComposition();
    this.#syncColorTrigger();
    void this.#registerAuthoredTrigger();
    void this.#registerNestedParts();
  }

  protected override resetFormValue(): void {
    this.#state.reset();
  }

  override formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state !== 'string') return;
    this.#state.set(this.#normalize(state), 'programmatic', undefined, { cancelable: false });
  }

  override get inputElement(): HTMLElement | null {
    return this.#dimensionInput();
  }

  protected override focusTarget(): HTMLElement | null {
    if (this.picker === 'popup' && !this.open) return this.#triggerElement() ?? super.focusTarget();
    return this.#dimensionInput() ?? this.#firstControl() ?? super.focusTarget();
  }

  protected override associationTarget(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('[part~="color-picker"]');
  }

  // ---- model helpers -----------------------------------------------------------------------

  #normalize(text: string): string {
    return normalizeColorText(text, this.format, this.alpha);
  }

  #serialize(value: ColorValue): string {
    return serializeColor(this.alpha ? value : withAlpha(value, 1), this.format);
  }

  #adoptAlpha(value: ColorValue): ColorValue {
    return this.alpha ? value : withAlpha(value, 1);
  }

  #identity(): string | null {
    return this.#model ? serializeColor(this.#model, 'hex') : null;
  }

  /** Makes the float model follow a committed string, keeping the float proposal that produced it. */
  #adoptText(text: string): void {
    this.#modelText = text;
    if (this.#pending && this.#pending.text === text) {
      this.#model = this.#pending.color;
      this.#hsv = this.#pending.hsv;
    } else {
      const parsed = text ? parseColor(text) : null;
      this.#model = parsed ? toWorkingSpace(parsed, this.format) : null;
      this.#hsv = this.#model ? stickyHsv(this.#hsv, this.#model) : this.#hsv;
    }
    this.#pending = null;
    this.#hexText = this.#model ? serializeColor(this.#model, 'hex').slice(1) : '';
  }

  #committed(value: string, previous: string, reason: ChangeReason): void {
    this.#adoptText(value);
    this.emit('tp-field-value', { value, previousValue: previous, reason });
    const immediate = this.#immediate;
    if (immediate) {
      this.#immediate = undefined;
      this.#emitCommit(
        value,
        immediate.previous,
        immediate.reason,
        immediate.source,
        immediate.metadata,
      );
    }
    this.requestUpdate('value', previous);
  }

  #metadata(extra: Partial<ColorPickerChangeMetadata> = {}): ColorPickerChangeMetadata {
    return { color: this.#pending?.color ?? this.#model, ...extra };
  }

  #proposeText(
    text: string,
    reason: ChangeReason,
    sourceEvent: Event | undefined,
    extra: Partial<ColorPickerChangeMetadata>,
  ): boolean {
    const previous = this.value;
    this.#pending = null;
    this.#immediate = { reason, source: sourceEvent, previous, metadata: this.#metadata(extra) };
    const accepted = this.#state.set(text, reason, sourceEvent, {
      metadata: this.#metadata(extra),
    });
    if (!accepted || !this.controlled) this.#immediate = undefined;
    return accepted;
  }

  /**
   * Proposes a float color on the value lane. `immediate` commits once the proposal publishes
   * (keyboard, wheel, swatch, eyedropper, fields); drags commit on release instead.
   */
  #proposeColor(
    next: ColorValue,
    reason: ChangeReason,
    sourceEvent: Event | undefined,
    options: {
      immediate?: boolean;
      hsv?: Hsv;
      surface?: ColorPickerSurface;
      channel?: ChannelDefinition['key'];
      cancelable?: boolean;
    } = {},
  ): boolean {
    const text = this.#serialize(next);
    const hsv = options.hsv ?? stickyHsv(this.#hsv, next);
    this.#pending = { color: next, hsv, text };
    const metadata = this.#metadata({
      ...(options.surface ? { surface: options.surface } : {}),
      ...(options.channel ? { channel: options.channel } : {}),
    });
    const previous = this.value;
    this.#immediate = options.immediate
      ? { reason, source: sourceEvent, previous, metadata }
      : undefined;
    const accepted = this.#state.set(text, reason, sourceEvent, {
      metadata,
      ...(options.cancelable === false ? { cancelable: false } : {}),
    });
    if (!accepted) {
      this.#pending = null;
      this.#immediate = undefined;
    } else if (!this.controlled) this.#immediate = undefined;
    return accepted;
  }

  #emitCommit(
    value: string,
    previous: string,
    reason: ChangeReason,
    source: Event | undefined,
    metadata: ColorPickerChangeMetadata,
  ): void {
    if (value === previous) return;
    const event = new TpValueCommitEvent<string>(value, previous, reason, source, { metadata });
    this.onValueCommitted?.(event);
    this.dispatchEvent(event);
  }

  #beginDrag(): void {
    if (this.#dragSnapshot) return;
    this.#dragSnapshot = { value: this.value, hsv: this.#hsv };
    this.#dragging = true;
    this.requestUpdate();
  }

  #endDrag(
    reason: ChangeReason,
    sourceEvent: Event,
    metadata: Partial<ColorPickerChangeMetadata>,
  ): void {
    const snapshot = this.#dragSnapshot;
    this.#dragSnapshot = undefined;
    this.#dragging = false;
    this.#sliderReason = undefined;
    if (snapshot)
      this.#emitCommit(this.value, snapshot.value, reason, sourceEvent, this.#metadata(metadata));
    this.requestUpdate();
  }

  #restoreDrag(reason: ChangeReason, sourceEvent: Event): void {
    const snapshot = this.#dragSnapshot;
    this.#dragSnapshot = undefined;
    this.#dragging = false;
    this.#sliderReason = undefined;
    if (!snapshot) return;
    this.#pending = null;
    this.#immediate = undefined;
    if (snapshot.value !== this.value)
      this.#state.set(snapshot.value, reason, sourceEvent, {
        cancelable: false,
        metadata: this.#metadata(),
      });
    this.#hsv = snapshot.hsv;
    this.requestUpdate();
  }

  /**
   * The value is always serialized in the active format (Widgets 6.1 Properties): once a format
   * is accepted the re-serialized string is published through a non-cancelable change and a
   * commit. A controlled value re-reads in the new format, so the proposal is dispatched
   * explicitly before the lane syncs; the owner may still write any other color back.
   */
  #formatCommitted(format: ColorFormat, previous: ColorFormat, reason: ChangeReason): void {
    if (this.#model) {
      const converted = toWorkingSpace(this.#model, format);
      const text = this.#serialize(converted);
      this.#pending = { color: converted, hsv: this.#hsv, text };
      const before = this.value;
      if (text !== before) {
        const metadata = this.#metadata({ formatChange: true });
        if (this.controlled) {
          const event = new TpValueChangeEvent<string>(text, before, reason, undefined, {
            cancelable: false,
            metadata,
          });
          this.onValueChange?.(event);
          this.dispatchEvent(event);
          this.#state.sync();
        } else this.#state.set(text, reason, undefined, { cancelable: false, metadata });
        if (this.value !== before)
          this.#emitCommit(this.value, before, reason, undefined, metadata);
      } else this.#adoptText(text);
    }
    this.requestUpdate('format', previous);
  }

  #harmonyCommitted(rule: HarmonyRule, previous: HarmonyRule): void {
    // Custom handles start from the previous rule so the layout does not jump.
    if (rule === 'custom') this.#customHandles = seedCustomHandles(this.#hsv, previous);
    this.requestUpdate('harmony', previous);
  }

  /** Wheel handle colors in wheel order for the current rule and custom handles. */
  #wheelColors(): readonly Hsv[] {
    const base = this.#hsv;
    if (this.harmony === 'none') return [base];
    return harmonyColors(
      base,
      this.harmony,
      this.#customHandles.length ? [base, ...this.#customHandles.slice(1)] : undefined,
    );
  }

  // ---- surfaces ------------------------------------------------------------------------------

  #surfaceChange = (event: CustomEvent<ColorSurfaceChangeDetail>): void => {
    event.stopPropagation();
    const detail = event.detail;
    if (detail.handle !== undefined) {
      // A custom harmony handle: widget state only, no value proposal.
      const handles = [...this.#customHandles];
      while (handles.length <= detail.handle) handles.push(this.#hsv);
      handles[detail.handle] = { ...handles[detail.handle]!, ...detail.hsv };
      this.#customHandles = handles;
      this.requestUpdate();
      return;
    }
    const surface: ColorPickerSurface =
      (event.target as HTMLElement).localName === 'tp-color-picker-wheel'
        ? 'wheel'
        : (event.target as HTMLElement).localName === 'tp-color-picker-triangle'
          ? 'triangle'
          : 'area';
    if (detail.phase === 'restore') {
      this.#restoreDrag(detail.reason, detail.sourceEvent);
      return;
    }
    const hsv: Hsv = { ...this.#hsv, ...detail.hsv };
    const next = fromHsv(hsv, this.#model?.alpha ?? 1, this.format);
    if (detail.phase === 'press') this.#beginDrag();
    const immediate = detail.phase === 'commit' && !this.#dragSnapshot;
    this.#proposeColor(next, detail.reason, detail.sourceEvent, { hsv, surface, immediate });
    if (detail.phase === 'commit' && this.#dragSnapshot)
      this.#endDrag(detail.reason, detail.sourceEvent, { surface });
  };

  // ---- composed sliders ------------------------------------------------------------------------

  #sliderChange(
    definition: ChannelDefinition,
    hsvKey: HsvKey | undefined,
    event: TpValueChangeEvent<SliderValue | undefined>,
  ): void {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    const slider = event.currentTarget as TpSlider;
    const { value, reason, sourceEvent } = event.detail;
    if (typeof value !== 'number' || this.readOnly || this.effectiveDisabled) {
      event.preventDefault();
      return;
    }
    if (this.#suppressedSlider === slider) {
      event.preventDefault();
      return;
    }
    if (reason === 'track-press' || reason === 'drag') {
      this.#beginDrag();
      this.#sliderReason = reason;
    }
    const immediate = reason !== 'track-press' && reason !== 'drag';
    const accepted = this.#proposeColor(
      this.#withSliderValue(definition, value, hsvKey),
      reason,
      sourceEvent,
      {
        immediate,
        surface: 'slider',
        channel: definition.key,
        ...(hsvKey ? { hsv: this.#hsvWith(hsvKey, clampChannel(definition, value)) } : {}),
      },
    );
    if (!accepted) event.preventDefault();
  }

  #hsvWith(key: HsvKey, value: number): Hsv {
    return key === 'h' ? { ...this.#hsv, h: value } : { ...this.#hsv, v: value };
  }

  #withSliderValue(
    definition: ChannelDefinition,
    value: number,
    hsvKey: HsvKey | undefined,
  ): ColorValue {
    const base = this.#model ?? toWorkingSpace(BLACK, this.format);
    if (hsvKey)
      return fromHsv(
        this.#hsvWith(hsvKey, clampChannel(definition, value)),
        base.alpha,
        this.format,
      );
    return withChannel(base, definition, value);
  }

  #sliderCommit = (event: TpValueCommitEvent<SliderValue | undefined>): void => {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    const { reason, sourceEvent } = event.detail;
    if (this.#suppressedSlider === event.currentTarget) return;
    if (reason === 'drag' || reason === 'track-press')
      this.#endDrag(reason, sourceEvent, { surface: 'slider' });
  };

  #sliderKeyDown = (event: KeyboardEvent): void => {
    const slider = event.currentTarget as TpSlider;
    if (event.key !== 'Escape' || !slider.dragging || !this.#dragSnapshot) return;
    event.preventDefault();
    event.stopPropagation();
    this.#restoreDrag('escape-key', event);
    this.#suppressedSlider = slider;
    const release = () => {
      if (this.#suppressedSlider === slider) this.#suppressedSlider = null;
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
        slider.removeEventListener(type, release);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      slider.addEventListener(type, release);
  };

  /**
   * Pointer cancellation restores the pre-drag value (Widgets 6.1 Keyboard and pointer). The
   * Slider's own listener runs first and has already dropped its drag, so the widget's snapshot,
   * not `slider.dragging`, tells whether a gesture was in progress.
   */
  #sliderPointerCancel = (event: PointerEvent): void => {
    const slider = event.currentTarget as TpSlider;
    if (this.#dragSnapshot && this.#suppressedSlider !== slider)
      this.#restoreDrag('pointer', event);
  };

  /**
   * A release the Slider did not commit (every proposal of the gesture was rejected, or the
   * owner's write-back is still pending) still ends the widget's drag with the gesture's own
   * reason; `#endDrag` emits nothing when the value never changed.
   */
  #sliderRelease = (event: PointerEvent): void => {
    const slider = event.currentTarget as TpSlider;
    if (!this.#dragSnapshot || this.#suppressedSlider === slider) return;
    this.#endDrag(this.#sliderReason ?? (slider.dragging ? 'drag' : 'track-press'), event, {
      surface: 'slider',
    });
  };

  #sliderWheel(definition: ChannelDefinition, hsvKey: HsvKey | undefined, event: WheelEvent): void {
    if (!this.allowWheelScrub || this.readOnly || this.effectiveDisabled) return;
    event.preventDefault();
    const direction = event.deltaY < 0 ? 1 : event.deltaY > 0 ? -1 : 0;
    if (!direction || !this.#model) return;
    const current = hsvKey ? this.#hsv[hsvKey] : channelDisplayValue(this.#model, definition);
    const amount = event.shiftKey
      ? definition.largeStep
      : event.altKey
        ? definition.smallStep
        : definition.step;
    this.#proposeColor(
      this.#withSliderValue(definition, current + direction * amount, hsvKey),
      'wheel',
      event,
      { immediate: true, surface: 'slider', channel: definition.key },
    );
  }

  /** Hue wraps at the bounds: the Slider clamps, so the widget takes the step past 0 or 360. */
  #hueThumbKeyDown = (event: KeyboardEvent): void => {
    if (this.readOnly || this.effectiveDisabled) return;
    const step = stepForKey(event, {
      definition: HUE_CHANNEL,
      axis: 'both',
      direction: this.direction,
    });
    if (!step || step.kind !== 'delta') return;
    const next = this.#hsv.h + step.amount;
    if (next >= 0 && next <= 360) return;
    preventComponentHandling(event);
    event.preventDefault();
    const wrapped = ((next % 360) + 360) % 360;
    this.#proposeColor(
      fromHsv({ ...this.#hsv, h: wrapped }, this.#model?.alpha ?? 1, this.format),
      'keyboard',
      event,
      { immediate: true, surface: 'slider', channel: 'hue', hsv: { ...this.#hsv, h: wrapped } },
    );
  };

  // ---- fields --------------------------------------------------------------------------------

  /**
   * The composed Selects are controlled; an accepted pick is written back synchronously
   * (inside the Select's own proposal) so the Select commits and closes its listbox at once.
   */
  #formatSelectChange = (event: TpValueChangeEvent<unknown>): void => {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    const next = event.detail.value;
    if (!isColorFormat(next)) return;
    const accepted = this.#formatState.set(next, 'item-press', event.detail.sourceEvent);
    if (!accepted && this.format !== next) event.preventDefault();
    else (event.currentTarget as TpSelect).value = this.format;
  };

  #hexInput = (event: TpValueChangeEvent<string>): void => {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    // The Input is controlled; accept the typed text synchronously so editing continues.
    this.#hexText = event.detail.value;
    (event.currentTarget as TpInput).value = event.detail.value;
    if (event.detail.reason === 'input-paste')
      this.#commitHex(event.detail.value, 'input-paste', event);
  };

  #hexKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    this.#commitHex(this.#hexText, 'keyboard', event);
  };

  #hexBlur = (event: FocusEvent): void => {
    this.#commitHex(this.#hexText, 'input-blur', event);
  };

  #commitHex(text: string, reason: ChangeReason, sourceEvent: Event): void {
    const digits = text.trim().replace(/^#/, '');
    const parsed = /^[0-9a-f]{3,8}$/i.test(digits) ? parseColor(`#${digits}`) : null;
    if (!parsed) {
      // Invalid text reverts to the current color.
      this.#hexText = this.#model ? serializeColor(this.#model, 'hex').slice(1) : '';
      this.requestUpdate();
      return;
    }
    // Editing hex keeps the current alpha unless alpha digits were typed.
    const alpha =
      digits.length === 4 || digits.length === 8 ? parsed.alpha : (this.#model?.alpha ?? 1);
    const next = this.#adoptAlpha(withAlpha(toWorkingSpace(parsed, this.format), alpha));
    this.#proposeColor(next, reason, sourceEvent, { immediate: true, surface: 'field' });
    this.#hexText = serializeColor(next, 'hex').slice(1);
    this.requestUpdate();
  }

  #fieldChange(binding: NumberFieldBinding, event: TpValueChangeEvent<number | null>): void {
    if (event.target !== binding.input) return;
    event.stopPropagation();
    const { value, reason, sourceEvent } = event.detail;
    if (value === null) return;
    if (binding.previous === null) binding.previous = this.value;
    const base = this.#model ?? toWorkingSpace(BLACK, this.format);
    const accepted = this.#proposeColor(
      withChannel(base, binding.definition, value),
      reason,
      sourceEvent,
      {
        surface: 'field',
        channel: binding.definition.key,
      },
    );
    if (!accepted) {
      event.preventDefault();
      return;
    }
    // Accept the controlled field proposal synchronously (inside its request, so the
    // NumberField keeps its last commit and still commits on blur or Enter).
    binding.controller.update({ value: clampChannel(binding.definition, value) });
  }

  #fieldCommit(binding: NumberFieldBinding, event: TpValueCommitEvent<number | null>): void {
    if (event.target !== binding.input) return;
    event.stopPropagation();
    const previous = binding.previous ?? this.value;
    binding.previous = null;
    this.#emitCommit(
      this.value,
      previous,
      event.detail.reason,
      event.detail.sourceEvent,
      this.#metadata({ surface: 'field', channel: binding.definition.key }),
    );
  }

  #fieldOptions(definition: ChannelDefinition) {
    const model = this.#model ?? toWorkingSpace(BLACK, this.format);
    const current = channelDisplayValue(model, definition);
    // The Number field's `step` is both its arrow increment and its validity grid (Foundation
    // 14.6, as the native input): the field shows the channel at `precision` digits, so its
    // step is that last digit (0.001 for the OK channels, 0.1 for Lab), never coarser than the
    // display, or every rounded reading would report a step mismatch. The Sliders keep the
    // channel step.
    const step = Math.min(definition.step, 10 ** -definition.precision);
    return {
      value: Number(formatChannelValue(definition, current)),
      minimum: definition.min,
      maximum: definition.max,
      step,
      smallStep: Math.min(definition.smallStep, step),
      largeStep: definition.largeStep,
      format: { maximumFractionDigits: definition.precision, useGrouping: false },
      ...(this.locale ? { locale: this.locale } : {}),
      disabled: this.effectiveDisabled,
      readOnly: this.readOnly,
      allowWheelScrub: this.allowWheelScrub,
    };
  }

  #syncNumberFields(): void {
    // Lit reuses the field elements across formats, so a root may now carry another key, or
    // another Input: such bindings release their NumberField before the new key claims the root.
    for (const [key, binding] of this.#numberFields)
      if (
        !binding.input.isConnected ||
        binding.root.dataset.numberField !== key ||
        binding.root.querySelector('tp-input') !== binding.input
      ) {
        this.#disposeField(binding);
        this.#numberFields.delete(key);
      }
    for (const root of this.#queryAll<HTMLElement>('[data-number-field]')) {
      const key = root.dataset.numberField!;
      const definition = this.#channelByKey(key);
      const input = root.querySelector<TpInput>('tp-input');
      if (!definition || !input) continue;
      const binding = this.#numberFields.get(key);
      if (binding) {
        binding.definition = definition;
        // Re-publishing an unchanged value would reset the field's last commit mid-edit.
        const { value, ...options } = this.#fieldOptions(definition);
        binding.controller.update(
          Object.is(binding.controller.value, value) ? options : { ...options, value },
        );
        continue;
      }
      if (!input.hasUpdated) {
        void input.updateComplete.then(() => this.requestUpdate());
        continue;
      }
      const scope = new CleanupScope();
      const controller = new NumberFieldController(root, input, this.#fieldOptions(definition));
      const created: NumberFieldBinding = {
        controller,
        root,
        input,
        scope,
        definition,
        previous: null,
      };
      const group =
        root.localName === 'tp-input-group'
          ? root
          : root.querySelector<HTMLElement>('tp-input-group');
      if (group) scope.add(controller.registerGroup(group).dispose);
      scope.listen(input, 'tp-value-change' as keyof GlobalEventHandlersEventMap, (event) =>
        this.#fieldChange(created, event as unknown as TpValueChangeEvent<number | null>),
      );
      scope.listen(input, 'tp-value-commit' as keyof GlobalEventHandlersEventMap, (event) =>
        this.#fieldCommit(created, event as unknown as TpValueCommitEvent<number | null>),
      );
      scope.listen(input, 'tp-field-value' as keyof GlobalEventHandlersEventMap, (event) =>
        event.stopPropagation(),
      );
      this.#numberFields.set(key, created);
    }
  }

  #disposeField(binding: NumberFieldBinding): void {
    binding.scope.dispose();
    binding.controller.dispose();
  }

  /** Number-field keys are scoped (`fields:hue`, `channel:hue`) so both rows may coexist. */
  #channelByKey(scoped: string): ChannelDefinition | undefined {
    const key = scoped.slice(scoped.indexOf(':') + 1);
    if (key === 'alpha') return ALPHA_CHANNEL;
    return channelDefinitions(this.format, false).find((definition) => definition.key === key);
  }

  // ---- views ------------------------------------------------------------------------------------

  #tabsChange = (event: TpValueChangeEvent<unknown>): void => {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    const next = event.detail.value;
    if (!isView(next) || next === this.view) return;
    const accepted = this.#viewState.set(next, event.detail.reason, event.detail.sourceEvent);
    if (!accepted && event.cancelable) event.preventDefault();
  };

  #harmonySelectChange = (event: TpValueChangeEvent<unknown>): void => {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    const next = event.detail.value;
    if (!isHarmony(next)) return;
    const accepted = this.#harmonyState.set(next, 'item-press', event.detail.sourceEvent);
    if (!accepted && this.harmony !== next) event.preventDefault();
    else (event.currentTarget as TpSelect).value = this.harmony;
  };

  #swatchChange(event: TpValueChangeEvent<readonly string[]>): void {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    // The widget's value lane owns the selection; the group never adopts on its own.
    event.preventDefault();
    const next = event.detail.value[0];
    if (!next || this.readOnly || this.effectiveDisabled) return;
    const parsed = parseColor(next);
    if (!parsed) return;
    const source = event.detail.sourceEvent;
    const reason: ChangeReason =
      surfaceInteraction(source) === 'keyboard' ? 'keyboard' : 'item-press';
    this.#proposeColor(this.#adoptAlpha(toWorkingSpace(parsed, this.format)), reason, source, {
      immediate: true,
      surface: 'swatch',
    });
  }

  /**
   * The palette's proposal re-proposed on the value lane; the palette's own value is controlled,
   * so a rejected proposal leaves it unchanged.
   */
  #paletteChange = (event: TpValueChangeEvent<string>): void => {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    event.preventDefault();
    const parsed = parseColor(event.detail.value);
    if (!parsed || this.readOnly || this.effectiveDisabled) return;
    const reason: ChangeReason = event.detail.reason === 'keyboard' ? 'keyboard' : 'item-press';
    this.#proposeColor(
      this.#adoptAlpha(toWorkingSpace(parsed, this.format)),
      reason,
      event.detail.sourceEvent,
      { immediate: true, surface: 'swatch' },
    );
  };

  /** The swatches view's collections: the saved and recent colors, then `collections`. */
  #paletteCollections(): readonly ColorCollectionEntry[] {
    const strings = this.#strings;
    const key = [this.swatches, this.recent, this.collections, strings] as const;
    const cached = this.#paletteSource;
    if (cached && cached.key.every((part, index) => part === key[index])) return cached.collections;
    const groups: { id: string; name: string }[] = [];
    const colors: { value: string; group: string }[] = [];
    const add = (id: string, name: string, list: readonly string[]) => {
      if (!list.length) return;
      groups.push({ id, name });
      for (const value of list) colors.push({ value, group: id });
    };
    add(
      'saved',
      strings.savedColors,
      this.swatches.filter((entry): entry is string => typeof entry === 'string'),
    );
    this.swatches.forEach((entry, index) => {
      if (typeof entry !== 'string') add(`group-${index}`, entry.label, entry.colors);
    });
    add('recent', strings.recentColors, this.recent);
    const inline: ColorCollection[] = colors.length
      ? [{ id: 'saved', name: strings.savedColors, groups, colors }]
      : [];
    const collections = [...inline, ...this.collections];
    this.#paletteSource = { key, collections };
    return collections;
  }

  // ---- open lane (popup) --------------------------------------------------------------------

  get #popover(): TpPopover | null {
    return this.renderRoot?.querySelector?.<TpPopover>('tp-popover') ?? null;
  }

  #openChange = (event: TpSurfaceOpenChangeEvent): void => {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    const { value, previousValue, reason, sourceEvent } = event.detail;
    const proposal = new TpOpenChangeEvent(value, previousValue, reason, sourceEvent);
    this.dispatchEvent(proposal);
    if (proposal.defaultPrevented || proposal.detail.cancelled) event.preventDefault();
    // The original color is the value at the moment the popup opens.
    else if (value) this.#original = this.value;
    this.requestUpdate();
  };

  #openComplete = (event: CustomEvent<{ open: boolean }>): void => {
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    if (!event.detail.open) this.#original = undefined;
    this.emit('tp-open-change-complete', { open: event.detail.open });
    this.requestUpdate();
  };

  /** Pressing the original swatch proposes the value the popup opened with. */
  #restoreOriginal = (event: Event): void => {
    const original = this.#original;
    if (original === undefined || this.readOnly || this.effectiveDisabled) return;
    const parsed = original ? parseColor(original) : null;
    if (!parsed) {
      this.#proposeText('', 'item-press', event, { surface: 'compare' });
      return;
    }
    this.#proposeColor(this.#adoptAlpha(toWorkingSpace(parsed, this.format)), 'item-press', event, {
      immediate: true,
      surface: 'compare',
    });
  };

  #initialFocus = (): HTMLElement | null => this.#dimensionInput() ?? this.#firstControl();

  // ---- presentation plumbing ---------------------------------------------------------------

  #panelReference = (node: HTMLElement | null): void => {
    this.#panel = node;
  };

  /** Rendered constituents: the panel content leaves this shadow root while the popup is open. */
  #queryAll<T extends Element>(selector: string): T[] {
    const found = new Set<T>(this.renderRoot.querySelectorAll<T>(selector));
    if (this.#panel)
      for (const element of this.#panel.querySelectorAll<T>(selector)) found.add(element);
    return [...found];
  }

  #syncComposition(): void {
    const changed = this.#composition !== this.partPresentation;
    this.#composition = this.partPresentation;
    // Nested components and the render surfaces: consumer presentation reaches both.
    for (const nested of this.#queryAll<HTMLElement & { partPresentation?: unknown }>(
      `${NESTED_HOSTS}, ${SURFACES}`,
    )) {
      if (!changed && this.#composed.has(nested)) continue;
      this.#composed.add(nested);
      setPartComposition(
        nested as Parameters<typeof setPartComposition>[0],
        this,
        this.partPresentation,
      );
    }
  }

  async #registerNestedParts(): Promise<void> {
    for (const slider of this.#queryAll<TpSlider>('tp-slider')) {
      await slider.updateComplete;
      if (!slider.isConnected) continue;
      const root = slider.shadowRoot;
      if (!root) continue;
      const trackName = slider.classList.contains('alpha')
        ? 'color-picker-alpha-track'
        : 'color-picker-slider-track';
      this.#registerOnce(root.querySelector<HTMLElement>('[part~="slider-track"]'), trackName);
      this.#registerOnce(
        root.querySelector<HTMLElement>('[part~="slider-range"]'),
        'color-picker-slider-range',
      );
      for (const thumb of root.querySelectorAll<
        HTMLElement & { visualElement: HTMLElement | null; updateComplete: Promise<unknown> }
      >('tp-slider-thumb')) {
        await thumb.updateComplete;
        this.#registerOnce(thumb.visualElement, 'color-picker-slider-thumb');
      }
    }
    for (const group of this.#queryAll<TpToggleGroup>('tp-toggle-group')) {
      await group.updateComplete;
      if (!group.isConnected) continue;
      this.#registerOnce(
        group.shadowRoot?.querySelector<HTMLElement>('[part~="toggle-group"]') ?? null,
        'color-picker-swatch-grid',
      );
      const itemName = 'color-picker-swatch-item';
      for (const toggle of group.querySelectorAll<TpToggle>('tp-toggle')) {
        await toggle.updateComplete;
        this.#registerOnce(
          toggle.shadowRoot?.querySelector<HTMLElement>('[part~="toggle"]') ?? null,
          itemName,
        );
      }
    }
    // The harmony palette: each segment's Button fills its Copy button, and its Button root
    // carries the arc clip, the fill and the mark.
    for (const copy of this.#queryAll<TpCopyButton>('tp-copy-button.palette-item')) {
      await copy.updateComplete;
      if (!copy.isConnected) continue;
      const button = copy.shadowRoot?.querySelector<TpButton>('tp-button');
      if (!button) continue;
      this.#registerOnce(button, 'color-picker-palette-swatch');
      await button.updateComplete;
      this.#registerOnce(
        button.shadowRoot?.querySelector<HTMLElement>('[part~="button"]') ?? null,
        'color-picker-palette-item',
      );
    }
    // The comparison swatch: the original Button and the current text segment carry the fills.
    for (const original of this.#queryAll<TpButton>('tp-button.original')) {
      await original.updateComplete;
      if (!original.isConnected) continue;
      this.#registerOnce(
        original.shadowRoot?.querySelector<HTMLElement>('[part~="button"]') ?? null,
        'color-picker-compare-original',
      );
    }
    for (const current of this.#queryAll<TpButtonGroupText>('tp-button-group-text.current')) {
      await current.updateComplete;
      if (!current.isConnected) continue;
      this.#registerOnce(
        current.shadowRoot?.querySelector<HTMLElement>('[part~="button-group-text-segment"]') ??
          null,
        'color-picker-compare-current',
      );
    }
    for (const [element, release] of this.#registeredParts)
      if (!element.isConnected) {
        release();
        this.#registeredParts.delete(element);
      }
  }

  #registerOnce(element: HTMLElement | null, name: string): void {
    if (!this.isConnected || !element?.isConnected || this.#registeredParts.has(element)) return;
    this.#registeredParts.set(element, this.presentationController.registerPart(name, element));
  }

  #dimensionInput(): HTMLElement | null {
    const surface = this.#queryAll<TpElement>(SURFACES)[0];
    const root = surface?.renderRoot;
    if (!root) return null;
    return (
      root.querySelector<HTMLElement>('[data-primary] input') ??
      root.querySelector<HTMLElement>('input')
    );
  }

  /**
   * A Color input in the trigger slot shows the widget's color and never opens the browser's
   * picker; a value its text commits becomes the widget's own proposal.
   */
  #syncColorTrigger(): void {
    const authored =
      this.picker === 'popup' ? this.querySelector(':scope > [slot="trigger"]') : null;
    const input = authored instanceof TpColorInput ? authored : null;
    if (input !== this.#colorTrigger) {
      this.#colorTrigger?.removeEventListener('tp-value-change', this.#colorTriggerChange);
      this.#colorTrigger = input;
      input?.addEventListener('tp-value-change', this.#colorTriggerChange);
    }
    if (!input) return;
    input.picker = 'none';
    input.format = this.format;
    input.alpha = this.alpha;
    input.disabled = this.effectiveDisabled;
    if (input.value === this.value) return;
    // The author fixed the trigger's mode: a controlled trigger takes the value, an uncontrolled
    // one is set through its lane without the change coming back as a proposal.
    this.#syncingColorTrigger = true;
    try {
      if (input.controlled) input.value = this.value;
      else input.setValue(this.value);
    } finally {
      this.#syncingColorTrigger = false;
    }
  }

  /** Registers the authored trigger once it has rendered its own control. */
  async #registerAuthoredTrigger(): Promise<void> {
    const popover = this.picker === 'popup' ? this.#popover : null;
    const authored = popover ? this.querySelector<HTMLElement>(':scope > [slot="trigger"]') : null;
    const current = this.#registeredTrigger;
    if (current?.element === authored && current?.popover === popover) return;
    current?.release();
    this.#registeredTrigger = undefined;
    if (!authored || !popover) return;
    await (authored as Partial<{ updateComplete: Promise<unknown> }>).updateComplete;
    if (this.#registeredTrigger || !authored.isConnected || this.#popover !== popover) return;
    this.#registeredTrigger = {
      element: authored,
      popover,
      release: popover.registerTrigger(authored),
    };
  }

  /** Re-proposes the trigger's change on the widget's lane, and cancels it when rejected. */
  readonly #colorTriggerChange = (event: Event): void => {
    if (this.#syncingColorTrigger || event.target !== event.currentTarget) return;
    const { value, reason } = (event as TpValueChangeEvent<string>).detail;
    if (!this.setValue(value, reason, event)) event.preventDefault();
  };

  #firstControl(): HTMLElement | null {
    return this.#panel?.querySelector<HTMLElement>(NESTED_HOSTS) ?? null;
  }

  #triggerElement(): HTMLElement | null {
    return (
      this.renderRoot.querySelector<HTMLElement>('tp-color-input.trigger') ??
      this.querySelector<HTMLElement>(':scope > [slot="trigger"]')
    );
  }

  // ---- render -----------------------------------------------------------------------------------

  protected override render() {
    const strings = this.#strings;
    const model = this.#model;
    const state = {
      value: this.value,
      format: this.format,
      view: this.view,
      picker: this.picker,
      size: this.size,
      shape: this.shape,
      alpha: this.alpha,
      empty: !model,
      dragging: this.#dragging,
      open: this.picker === 'popup' && this.open,
      disabled: this.effectiveDisabled,
      readOnly: this.readOnly,
    };
    const label = this.label
      ? this.renderPart('color-picker-label', state, {
          tag: 'span',
          properties: {
            part: 'color-picker-label',
            class: 'label',
            '@click': () => this.activateFromLabel(),
          },
          content: this.label,
        })
      : nothing;
    const panel = this.picker === 'popup' ? this.#renderPopup(state) : this.#renderPanel();
    return this.renderPart('color-picker', state, {
      tag: 'div',
      properties: {
        part: 'color-picker',
        class: 'root',
        role: 'group',
        'aria-label': this.label || this.getAttribute('aria-label') || strings.viewArea,
        'data-view': this.view,
        'data-picker': this.picker,
        'data-format': this.format,
        'data-empty': !model,
        'data-dragging': this.#dragging,
        'data-open': state.open,
        'data-disabled': this.effectiveDisabled,
        'data-readonly': this.readOnly,
      },
      content: html`${label}${panel}${this.renderPart('color-picker-footer', state, {
        tag: 'div',
        properties: {
          part: 'color-picker-footer',
          class: 'footer',
          hidden: !this.querySelector(':scope > [slot="footer"]'),
        },
        content: html`<slot name="footer" @slotchange=${() => this.requestUpdate()}></slot>`,
      })}`,
    });
  }

  #renderPanel() {
    return html`<div
      ${bindPart({ class: 'panel', ...this.#nestedListeners }, [this.#panelReference])}
    >
      ${this.#renderFormatRow()}${this.#renderBody(html`${this.#renderViews()}${this.#renderFields()}`)}
    </div>`;
  }

  /**
   * The first row of the inline panel, above the views: the preview swatch, the eyedropper (an
   * outline icon Button as tall as the Select) and the format Select, which takes the rest of the
   * row. The popup shows them in its header instead.
   */
  #renderFormatRow() {
    const preview = this.#renderPreview();
    const eyedropper = this.#renderEyedropper('icon', 'outline');
    const paletteToggle = this.#renderPaletteToggle();
    const formatSelect = this.#renderFormatSelect();
    if ([preview, eyedropper, paletteToggle, formatSelect].every((item) => item === nothing))
      return nothing;
    return html`<div class="fields-row format-row">
      ${preview}${eyedropper}${paletteToggle}${formatSelect}
    </div>`;
  }

  #renderPopup(state: Record<string, unknown>) {
    const strings = this.#strings;
    // An authored trigger stays in the light tree and registers with the Popover itself, so the
    // Popover finds its control (a Color input's swatch button) for the trigger semantics.
    const trigger = this.#authoredTrigger
      ? nothing
      : html`<tp-color-input
          slot="trigger"
          class="trigger"
          part="color-picker-trigger"
          picker="none"
          label=${this.label || strings.viewArea}
          .format=${this.format}
          .alpha=${this.alpha}
          .value=${this.value}
          ?disabled=${this.effectiveDisabled}
        ></tp-color-input>`;
    // The popup renders in place (native top layer, no portal): portaled content would leave
    // this shadow root and lose the widget's structural styles and generated presentation.
    return html`${this.#authoredTrigger ? html`<slot name="trigger"></slot>` : nothing}<tp-popover
        class="popup"
        label=${this.label || strings.viewArea}
        .portal=${false}
        .open=${this.#providedOpen}
        .defaultOpen=${this.defaultOpen}
        .initialFocus=${this.#initialFocus}
        ?disabled=${this.effectiveDisabled}
        @tp-open-change=${this.#openChange}
        @tp-open-change-complete=${this.#openComplete}
        @tp-field-value=${stop}
        >${trigger}${this.renderPart('color-picker-popup', state, {
          tag: 'div',
          reference: this.#panelReference,
          properties: {
            part: 'color-picker-popup',
            class: 'panel popup-panel',
            style: {
              // Rows besides the plane (header, controls, fields, recent strip, gaps, paddings
              // and the Popover chrome) that the plane height cap reserves, in spacing units.
              '--_tp-color-picker-reserve': String(this.recent.length ? 66 : 56),
              // Width the editors row needs on one line (the editors' minimums, the row gap and
              // the panel padding), in spacing units.
              '--_tp-color-picker-popup-min': String(this.#editorsRowUnits()),
            },
            ...this.#nestedListeners,
          },
          content: html`${this.#renderHeader()}${this.#renderBody(
            html`${this.#renderViews()}${this.#renderFields()}${this.#renderRecent()}`,
          )}`,
        })}</tp-popover
      >`;
  }

  /**
   * Popup header (Widgets 6.1 Anatomy): the format Select, the original|current comparison,
   * the Copy button and the eyedropper, in that keyboard order, ahead of the surface.
   */
  #renderHeader() {
    const strings = this.#strings;
    return this.renderPart(
      'color-picker-header',
      { format: this.format, value: this.value },
      {
        tag: 'div',
        properties: { part: 'color-picker-header', class: 'header' },
        content: html`${this.#renderFormatSelect()}${this.#renderCompare()}<tp-copy-button
            class="copy"
            part="color-picker-copy"
            size="default"
            .value=${this.value}
            label=${dimensionLabel(this.label, strings.copy)}
            ?disabled=${this.effectiveDisabled || !this.value}
          ></tp-copy-button
          >${this.#renderEyedropper('icon')}${this.#renderPaletteToggle()}`,
      },
    );
  }

  /**
   * Original|current comparison: a Button group of the original color (a Button that restores
   * it) and the current color (a text segment); both fills are value-domain paint, and each
   * half carries a Tooltip with its value serialized in the active format.
   */
  #renderCompare() {
    if (!this.preview) return nothing;
    const strings = this.#strings;
    const original = this.#original ?? '';
    const originalColor = original ? parseColor(original) : null;
    // The snapshot keeps the format it was taken in; the Button reads in the active one.
    const originalText = originalColor
      ? this.#serialize(this.#adoptAlpha(toWorkingSpace(originalColor, this.format)))
      : '';
    const fill = (color: ColorValue | null, slot?: string) =>
      html`<span
        class="swatch"
        part="color-picker-swatch"
        slot=${slot ?? nothing}
        style=${color ? `--_tp-color-picker-paint: ${flatGradient(color)}; --_tp-swatch-color: ${displayColor(color, 1)}` : '--_tp-color-picker-paint: none'}
      ></span>`;
    // The Tooltips repeat what the Button's name and the fields already say: visual only.
    return html`<tp-button-group
      class="compare"
      part="color-picker-compare"
      label=${dimensionLabel(this.label, strings.compare)}
      ><tp-tooltip class="compare-tooltip" describes="none"
        ><tp-button
          slot="trigger"
          class="original"
          variant="outline"
          size="icon"
          aria-label=${`${strings.original} ${originalText || strings.empty}`}
          ?disabled=${this.effectiveDisabled || this.readOnly}
          @click=${this.#restoreOriginal}
          >${fill(originalColor, 'icon-start')}</tp-button
        >${originalText || strings.empty}</tp-tooltip
      ><tp-tooltip class="compare-tooltip" describes="none"
        ><tp-button-group-text slot="trigger" class="current" aria-hidden="true"
          >${fill(this.#model)}</tp-button-group-text
        >${this.value || strings.empty}</tp-tooltip
      ></tp-button-group
    >`;
  }

  /** Recent colors supplied by the application, as one swatch strip under the popup fields. */
  #renderRecent() {
    if (!this.recent.length) return nothing;
    const strings = this.#strings;
    return this.renderPart(
      'color-picker-recent',
      { count: this.recent.length },
      {
        tag: 'div',
        properties: { part: 'color-picker-recent', class: 'recent' },
        content: renderSwatchRow(
          { label: strings.recentColors, colors: this.recent },
          this.#swatchRowOptions(),
        ),
      },
    );
  }

  #swatchRowOptions() {
    return {
      selected: this.#identity(),
      disabled: this.effectiveDisabled,
      readOnly: this.readOnly,
      onChange: (event: TpValueChangeEvent<readonly string[]>) => this.#swatchChange(event),
    };
  }

  #renderEyedropper(size: 'icon' | 'icon-sm', variant: 'ghost' | 'outline' = 'ghost') {
    if (!this.eyedropper || !this.#eyedropperSupported) return nothing;
    return html`<tp-button
      class="eyedropper"
      variant=${variant}
      size=${size}
      .icon=${pipetteIcon}
      aria-label=${dimensionLabel(this.label, this.#strings.eyedropper)}
      ?disabled=${this.effectiveDisabled || this.readOnly}
      @click=${() => void this.pickFromScreen()}
    ></tp-button>`;
  }

  #renderFormatSelect() {
    if (!this.formatSelect) return nothing;
    const strings = this.#strings;
    return html`<tp-select
      class="format"
      label=${strings.format}
      .items=${this.formats
        .filter(isColorFormat)
        .map((format) => ({ value: format, label: strings[FORMAT_STRING_KEYS[format]] }))}
      .value=${this.format}
      ?disabled=${this.effectiveDisabled}
      @tp-value-change=${this.#formatSelectChange}
      @tp-field-value=${stop}
    ></tp-select>`;
  }

  #renderViews() {
    const views = this.views.filter(isView);
    if (views.length <= 1) return this.#renderView(views[0] ?? this.view);
    const strings = this.#strings;
    return html`<tp-tabs
      class="views"
      variant="enclosed"
      activation="automatic"
      label=${strings.views}
      .value=${this.view}
      @tp-value-change=${this.#tabsChange}
      @tp-presence-complete=${stop}
      >${views.map(
        (view) =>
          html`<button slot="tab" value=${view} ?disabled=${this.effectiveDisabled && false}>
            ${strings[VIEW_STRING_KEYS[view]]}
          </button>`,
      )}${views.map(
        (view) =>
          html`<div slot="panel" value=${view} class="view" data-view=${view}>
            ${view === this.view ? this.#renderView(view) : nothing}
          </div>`,
      )}</tp-tabs
    >`;
  }

  #renderView(view: ColorPickerView) {
    switch (view) {
      case 'area':
        return this.#renderArea();
      case 'sliders':
        return this.#renderSlidersView();
      case 'wheel':
        return this.#renderWheelView();
      case 'triangle':
        return this.#renderTriangleView();
      default:
        return nothing;
    }
  }

  /** The Sliders under the surface, each across the full width. */
  #renderControls(sliders: unknown[]) {
    return this.renderPart(
      'color-picker-controls',
      {},
      {
        tag: 'div',
        properties: { part: 'color-picker-controls', class: 'controls' },
        content: html`<div class="sliders">${sliders}</div>`,
      },
    );
  }

  /** The alpha Slider under the surface, with its opacity field at the end when fields show. */
  #alphaSlider(model: ColorValue) {
    if (!this.alpha) return nothing;
    const slider = this.#renderSlider(ALPHA_CHANNEL, model.alpha * 100, this.#strings.alpha, {
      '--_tp-color-picker-paint': alphaGradient(model),
      '--_tp-color-picker-thumb-paint': displayColor(model),
    });
    if (!this.fields) return slider;
    return this.renderPart(
      'color-picker-channel',
      { channel: ALPHA_CHANNEL.key },
      {
        tag: 'div',
        properties: {
          part: 'color-picker-channel',
          class: 'channel-row alpha-row',
          'data-channel': ALPHA_CHANNEL.key,
        },
        content: html`${slider}${this.#renderField(ALPHA_CHANNEL, 'channel')}`,
      },
    );
  }

  #renderArea() {
    const model = this.#model ?? toWorkingSpace(BLACK, this.format);
    const strings = this.#strings;
    const hue = this.#hsv.h;
    const paint = {
      '--_tp-color-picker-paint': areaGradient(hue),
      '--_tp-color-picker-thumb-paint': displayColor(withAlpha(model, 1)),
    };
    return html`<tp-color-picker-area
        exportparts="color-picker-area, color-picker-area-thumb"
        .hue=${hue}
        .saturation=${this.#hsv.s}
        .brightness=${this.#hsv.v}
        .label=${this.label}
        .strings=${this.#strings}
        .allowWheelScrub=${this.allowWheelScrub}
        ?disabled=${this.effectiveDisabled}
        ?readonly=${this.readOnly}
        style=${styleMap(paint)}
        @color-surface-change=${this.#surfaceChange}
      ></tp-color-picker-area>
      ${this.#renderControls([
        this.#renderSlider(
          HUE_CHANNEL,
          hue,
          strings.hue,
          {
            '--_tp-color-picker-paint': hueGradient(),
            '--_tp-color-picker-thumb-paint': `hsl(${Math.round(hue)} 100% 50%)`,
          },
          { hsv: 'h' },
        ),
        this.#alphaSlider(model),
      ])}`;
  }

  #renderSlidersView() {
    const model = this.#model ?? toWorkingSpace(BLACK, this.format);
    const strings = this.#strings;
    const thumb = displayColor(withAlpha(model, 1));
    const rows = channelDefinitions(this.format, false).map((definition) =>
      this.#renderChannelRow(
        definition,
        channelDisplayValue(model, definition),
        channelName(strings, definition),
        {
          '--_tp-color-picker-paint': channelGradient(model, definition),
          '--_tp-color-picker-thumb-paint': thumb,
        },
      ),
    );
    const alpha = this.alpha
      ? this.#renderChannelRow(ALPHA_CHANNEL, model.alpha * 100, strings.alpha, {
          '--_tp-color-picker-paint': alphaGradient(model),
          '--_tp-color-picker-thumb-paint': displayColor(model),
        })
      : nothing;
    return html`<div class="channels">${rows}${alpha}</div>`;
  }

  #renderChannelRow(
    definition: ChannelDefinition,
    current: number,
    name: string,
    paint: Record<string, string>,
  ) {
    return this.renderPart(
      'color-picker-channel',
      { channel: definition.key },
      {
        tag: 'div',
        properties: {
          part: 'color-picker-channel',
          class: 'channel-row',
          'data-channel': definition.key,
        },
        content: html`${this.#renderSlider(definition, current, name, paint, {
          visibleLabel: true,
        })}${this.#renderField(definition, 'channel')}`,
      },
    );
  }

  #renderWheelView() {
    const model = this.#model ?? toWorkingSpace(BLACK, this.format);
    const strings = this.#strings;
    const hsv = this.#hsv;
    const paint = {
      '--_tp-color-picker-paint': wheelGradient(),
      '--_tp-color-picker-dim': `rgb(0 0 0 / ${(1 - hsv.v / 100).toFixed(3)})`,
    };
    const harmony = html`<tp-select
      class="harmony"
      label=${strings.harmony}
      .items=${HARMONY_RULES.map((rule) => ({ value: rule, label: strings[HARMONY_STRING_KEYS[rule]] }))}
      .value=${this.harmony}
      ?disabled=${this.effectiveDisabled}
      @tp-value-change=${this.#harmonySelectChange}
      @tp-field-value=${stop}
    ></tp-select>`;
    // The ring box keeps its size under every rule, so toggling the harmony never reflows.
    return html`<div class="ring-box">
        <tp-color-picker-wheel
          exportparts="color-picker-wheel, color-picker-wheel-handle, color-picker-wheel-line"
          .hue=${hsv.h}
          .saturation=${hsv.s}
          .brightness=${hsv.v}
          .harmony=${this.harmony}
          .handles=${this.#customHandles}
          .label=${this.label}
          .strings=${this.#strings}
          .allowWheelScrub=${this.allowWheelScrub}
          ?disabled=${this.effectiveDisabled}
          ?readonly=${this.readOnly}
          style=${styleMap(paint)}
          @color-surface-change=${this.#surfaceChange}
        ></tp-color-picker-wheel>
        ${this.#renderPalette()}
      </div>
      ${this.renderPart(
        'color-picker-toolbar',
        { view: 'wheel' },
        {
          tag: 'div',
          properties: { part: 'color-picker-toolbar', class: 'toolbar' },
          content: html`<tp-label class="heading">${strings.harmony}</tp-label>${harmony}`,
        },
      )}
      ${this.#renderControls([
        this.#renderSlider(
          VALUE_CHANNEL,
          hsv.v,
          strings.value,
          {
            '--_tp-color-picker-paint': `linear-gradient(var(--_tp-color-picker-axis, to right), rgb(0 0 0), ${displayColor(fromHsv({ ...hsv, v: 100 }, 1, 'rgb'))})`,
            '--_tp-color-picker-thumb-paint': displayColor(withAlpha(model, 1)),
          },
          { hsv: 'v' },
        ),
        this.#alphaSlider(model),
      ])}`;
  }

  /**
   * Harmony palette ring (wheel view): one Copy button per handle, clipped to an arc segment
   * of the ring around the disc, in wheel order with the base centered at the top; the
   * scheme's principal hues take the larger radius, the calculated variants are thinner.
   * Pressing a segment copies that color serialized in the active format.
   */
  #renderPalette() {
    const model = this.#model;
    if (this.harmony === 'none' || !model) return nothing;
    const strings = this.#strings;
    const baseIndex = harmonyBaseIndex(this.harmony);
    const colors = this.#wheelColors();
    const principals = harmonyPrincipals(this.harmony, colors.length);
    const segments = ringSegments(colors.length, baseIndex, principals);
    const items = colors.map((hsv, index) => {
      const color = fromHsv(hsv, model.alpha, this.format);
      const text = this.#serialize(color);
      const segment = segments[index]!;
      return html`<tp-copy-button
        class="palette-item"
        size="sm"
        .value=${text}
        label=${`${strings.copy} ${text}`}
        data-principal=${index === baseIndex || principals[index] ? '' : nothing}
        data-base=${index === baseIndex ? '' : nothing}
        ?disabled=${this.effectiveDisabled}
        style=${styleMap({
          '--_tp-color-picker-paint': flatGradient(color),
          '--_tp-color-picker-contrast': contrastColor(fromHsv(hsv, 1, 'rgb')),
          '--_tp-color-picker-segment': segment.polygon,
          '--_tp-color-picker-mark-x': `${segment.markX}%`,
          '--_tp-color-picker-mark-y': `${segment.markY}%`,
        })}
      ></tp-copy-button>`;
    });
    return this.renderPart(
      'color-picker-palette',
      { harmony: this.harmony, count: items.length },
      {
        tag: 'div',
        properties: {
          part: 'color-picker-palette',
          class: 'palette',
          role: 'group',
          'aria-label': dimensionLabel(this.label, strings.palette),
          'data-harmony': this.harmony,
        },
        content: items,
      },
    );
  }

  #renderTriangleView() {
    const model = this.#model ?? toWorkingSpace(BLACK, this.format);
    const hsv = this.#hsv;
    const paint = { '--_tp-color-picker-paint': hueConicGradient() };
    return html`<tp-color-picker-triangle
        exportparts="color-picker-ring, color-picker-ring-thumb, color-picker-triangle, color-picker-triangle-thumb"
        .hue=${hsv.h}
        .saturation=${hsv.s}
        .brightness=${hsv.v}
        .label=${this.label}
        .strings=${this.#strings}
        .allowWheelScrub=${this.allowWheelScrub}
        ?disabled=${this.effectiveDisabled}
        ?readonly=${this.readOnly}
        style=${styleMap(paint)}
        @color-surface-change=${this.#surfaceChange}
      ></tp-color-picker-triangle>
      ${this.#renderControls([this.#alphaSlider(model)])}`;
  }

  /** The palette Toggle: it opens the Color palette over the picker's body, and closes it. */
  #renderPaletteToggle() {
    if (!this.palette) return nothing;
    return html`<tp-toggle
      class="palette-toggle"
      variant="outline"
      size="icon"
      aria-label=${dimensionLabel(this.label, this.#strings.colorPalette)}
      .pressed=${this.#paletteOpen}
      ?disabled=${this.effectiveDisabled}
      @tp-value-change=${this.#paletteToggle}
      @tp-field-value=${stop}
      ><tp-icon .icon=${paletteIcon}></tp-icon
    ></tp-toggle>`;
  }

  #paletteToggle = (event: TpValueChangeEvent<boolean>): void => {
    event.stopPropagation();
    this.#paletteOpen = !!event.detail.value;
    this.requestUpdate();
  };

  /** Escape inside the open palette closes it and returns focus to its Toggle. */
  #paletteKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    // Focus moves to the Toggle before the palette leaves: removing the focused palette first
    // would drop focus, which a popup reads as focus leaving it and closes.
    this.renderRoot.querySelector<HTMLElement>('.palette-toggle')?.focus();
    this.#paletteOpen = false;
    this.requestUpdate();
  };

  /**
   * The picker's body (views, fields, recent strip) and, while open, the Color palette over it,
   * filling exactly the body's box; the covered body keeps its size but is hidden and inert.
   */
  #renderBody(content: unknown) {
    const open = this.palette && this.#paletteOpen;
    const strings = this.#strings;
    const layer = open
      ? this.renderPart(
          'color-picker-swatches',
          {},
          {
            tag: 'div',
            properties: {
              part: 'color-picker-swatches',
              class: 'palette-layer',
              '@keydown': this.#paletteKeyDown,
            },
            content: html`<tp-color-palette
              class="color-palette"
              fill
              .collections=${this.#paletteCollections()}
              .format=${this.format}
              .value=${this.#identity() ?? ''}
              .label=${dimensionLabel(this.label, strings.colorPalette)}
              .defaultSize=${this.size}
              .disabled=${this.effectiveDisabled}
              .readOnly=${this.readOnly}
              @tp-value-change=${this.#paletteChange}
              @tp-value-commit=${stop}
              @tp-field-value=${stop}
            ></tp-color-palette>`,
          },
        )
      : nothing;
    return html`<div class="body" ?data-palette=${open}>
      <div class="body-content" .inert=${open}>${content}</div>
      ${layer}
    </div>`;
  }

  #renderSlider(
    definition: ChannelDefinition,
    current: number,
    name: string,
    paint: Record<string, string>,
    options: SliderOptions = {},
  ) {
    const label = dimensionLabel(this.label, name);
    const thumbContract =
      options.hsv === 'h'
        ? { 'slider-thumb': { hostProperties: { '@keydown': this.#hueThumbKeyDown } } }
        : {};
    return html`<tp-slider
      class=${`channel ${definition.key}`}
      exportparts="slider-track: color-picker-slider-track, slider-range: color-picker-slider-range, slider-thumb: color-picker-slider-thumb"
      aria-label=${options.visibleLabel ? nothing : label}
      label=${options.visibleLabel ? name : nothing}
      thumb-alignment="edge"
      .minimum=${definition.min}
      .maximum=${definition.max}
      .step=${definition.step}
      .largeStep=${definition.largeStep}
      .formAssociatedValue=${false}
      .value=${Number(formatChannelValue(definition, current))}
      .getAccessibleLabel=${() => label}
      .getAccessibleValueText=${(_formatted: string, value: number) => channelValueText(definition, value)}
      .partContracts=${thumbContract}
      ?disabled=${this.effectiveDisabled}
      ?readonly=${this.readOnly}
      style=${styleMap(paint)}
      @tp-value-change=${(event: TpValueChangeEvent<SliderValue | undefined>) =>
        this.#sliderChange(definition, options.hsv, event)}
      @tp-value-commit=${this.#sliderCommit}
      @tp-field-value=${stop}
      @keydown=${this.#sliderKeyDown}
      @pointercancel=${this.#sliderPointerCancel}
      @pointerup=${this.#sliderRelease}
      @lostpointercapture=${this.#sliderRelease}
      @wheel=${(event: WheelEvent) => this.#sliderWheel(definition, options.hsv, event)}
    ></tp-slider>`;
  }

  /** The preview swatch of the inline picker. */
  #renderPreview() {
    return this.preview
      ? this.renderPart(
          'color-picker-preview',
          { value: this.value },
          {
            tag: 'span',
            properties: {
              part: 'color-picker-preview',
              class: 'preview',
              'aria-hidden': 'true',
              style: {
                '--_tp-color-picker-paint': this.#model ? flatGradient(this.#model) : 'none',
                ...(this.#model ? { '--_tp-swatch-color': displayColor(this.#model, 1) } : {}),
              },
            },
          },
        )
      : nothing;
  }

  #renderFields() {
    if (!this.fields) return nothing;
    const strings = this.#strings;
    // The format's editors are one Field group (a joined tuple); alpha has its own field beside
    // the alpha Slider.
    const members =
      this.format === 'hex'
        ? html`<tp-input-group class="field" part="color-picker-field" data-field="hex"
            ><span slot="prefix">#</span
            ><tp-input
              class="hex"
              mono
              label=${dimensionLabel(this.label, strings.hex)}
              .value=${this.#hexText}
              .hostProperties=${{ inputmode: 'text', maxlength: 8 }}
              ?disabled=${this.effectiveDisabled}
              ?readonly=${this.readOnly}
              @tp-value-change=${this.#hexInput}
              @tp-field-value=${stop}
              @keydown=${this.#hexKeyDown}
              @focusout=${this.#hexBlur}
            ></tp-input
          ></tp-input-group>`
        : channelDefinitions(this.format, false).map((definition) =>
            this.#renderField(definition, 'fields'),
          );
    const channels = html`<tp-field-group
      class="channels"
      data-format=${this.format}
      style=${`--_tp-color-picker-group-min: ${this.#groupUnits()}`}
      label=${dimensionLabel(this.label, strings[FORMAT_STRING_KEYS[this.format]])}
      >${members}</tp-field-group
    >`;
    return this.renderPart(
      'color-picker-fields',
      { format: this.format },
      {
        tag: 'div',
        properties: { part: 'color-picker-fields', class: 'fields' },
        // The editors alone, across the full width, so every format's values fit; the preview,
        // the eyedropper and the Select are the panel's first row (#renderFormatRow).
        content: html`<div class="fields-row">${channels}</div>`,
      },
    );
  }

  /**
   * Narrowest Field group that still shows every member's digits, in spacing units: 16 per
   * channel editor, 18 with a unit suffix (`100%`, `360°`), 22 for the prefixed hex editor.
   */
  /**
   * Narrowest Field group that still shows every member's widest value, in spacing units: the
   * group splits its width evenly, so it needs its widest member's share for each member.
   */
  #groupUnits(): number {
    const members =
      this.format === 'hex'
        ? [HEX_FIELD_UNITS]
        : channelDefinitions(this.format, false).map(fieldUnits);
    return members.length * Math.max(...members);
  }

  /** Width the popup's editors row needs on one line, in spacing units; 0 without fields. */
  #editorsRowUnits(): number {
    if (!this.fields) return 0;
    const panelPadding = 8;
    return this.#groupUnits() + panelPadding;
  }

  /** One editor: the Input group host is the field part and the NumberField root. */
  #renderField(definition: ChannelDefinition, scope: 'fields' | 'channel') {
    const name = channelName(this.#strings, definition);
    const suffix = definition.unit ? html`<span slot="suffix">${definition.unit}</span>` : nothing;
    return html`<tp-input-group
      class="field"
      part="color-picker-field"
      data-field=${definition.key}
      data-number-field=${`${scope}:${definition.key}`}
      ><tp-input
        mono
        label=${dimensionLabel(this.label, name)}
        ?disabled=${this.effectiveDisabled}
        ?readonly=${this.readOnly}
      ></tp-input
      >${suffix}</tp-input-group
    >`;
  }
}

/** Re-exported so consumers can type the commit detail. */
export type ColorPickerChangeDetail = ValueChangeDetail<string> & {
  metadata?: ColorPickerChangeMetadata;
};

declare global {
  interface HTMLElementTagNameMap {
    'tp-color-picker': TpColorPicker;
  }
}
