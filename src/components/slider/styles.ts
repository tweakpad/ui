import { css } from 'lit';
import { rangeHandleStyles } from '../shared/control-styles.js';
export const sliderStyles = css`
  :host {
    display: block;
    min-inline-size: 0;
  }

  .root {
    display: flex;
    flex-direction: column;
    min-inline-size: 0;
  }

  .value-layout {
    display: flex;
    align-items: center;
    gap: var(--tp-space-2);
    min-inline-size: 0;
  }

  .value-layout > .root {
    flex: 1;
  }

  .value-editor {
    display: flex;
    flex: 0 0 calc(var(--tp-spacing) * 16);
    min-inline-size: 0;
  }

  .value-editor tp-input {
    inline-size: 100%;
    min-inline-size: 0;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-inline-size: 0;
    flex-wrap: wrap;
  }

  [part~='slider-output'] {
    white-space: nowrap;
    flex: none;
  }

  .control {
    position: relative;
    display: flex;
    align-items: center;
    min-inline-size: 0;
    block-size: var(--tp-control-height-md);
    touch-action: none;
    user-select: none;
  }

  .track {
    position: relative;
    inline-size: 100%;
  }

  .range {
    position: absolute;
    block-size: 100%;
  }

  /* Non-semantic buffer ranges and chapter segments: domain-percentage geometry. */
  .buffer,
  .chapter {
    position: absolute;
    block-size: 100%;
    pointer-events: none;
  }

  :host([orientation='vertical']) {
    display: inline-flex;
    inline-size: fit-content;
    max-inline-size: 100%;
  }

  :host([orientation='vertical']) .control {
    flex-direction: column;
    justify-content: center;
    inline-size: var(--tp-control-height-md);

    /* Composing library controls (the media volume popup) may shorten the vertical extent. */
    min-block-size: var(--_tp-slider-vertical-length, calc(var(--tp-space-10) * 4));
    flex: 1;
    block-size: auto;
  }

  :host([orientation='vertical']) .root {
    align-items: center;
    block-size: 100%;
  }

  :host([orientation='vertical']) .track {
    /* Fill the actual Control, including when only its minimum extent is set. */
    position: absolute;
    inset-block: 0;
    block-size: auto;
  }

  :host([orientation='vertical']) :is(.range, .buffer, .chapter) {
    inline-size: 100%;
    block-size: auto;
  }

  /* Value-only controls form an inline readout; labels retain the stacked header. */
  .root:not([data-orientation='vertical']):has(.header):not(:has([part~='slider-label'])) {
    flex-direction: row;
    align-items: center;
  }

  .root:not([data-orientation='vertical']):has(.header):not(:has([part~='slider-label'])) .control {
    flex: 1;
  }

  /* Ticks center on their value with the Thumb's geometry; they never take pointer input. */
  .tick {
    position: absolute;
    justify-self: unsafe center;
    translate: 0 -50%;
    pointer-events: none;
  }

  /*
   * Inline: one control-height bar. The header overlays the full-height Track; presses pass
   * through the label and the output to the Control, which owns pointer input.
   */
  :host([variant='inline']:not([orientation='vertical'])) .root {
    display: grid;
    grid-template: 'bar' auto / minmax(0, 1fr);
  }

  :host([variant='inline']:not([orientation='vertical'])) :is(.header, .control) {
    grid-area: bar;
  }

  :host([variant='inline']:not([orientation='vertical'])) .header {
    position: relative;
    z-index: 3;
    flex-wrap: nowrap;

    /* Text inset like the Select trigger: past the row border, then space-2-5. */
    padding-inline: calc(var(--tp-border-width) + var(--tp-space-2-5));
    pointer-events: none;
  }

  /* The label leads the bar and leaves room for the output. */
  :host([variant='inline']:not([orientation='vertical'])) [part~='slider-label'] {
    order: -2;
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  :host([variant='inline']:not([orientation='vertical'])) [part~='slider-output'] {
    margin-inline-start: auto;
  }

  :host([variant='inline']:not([orientation='vertical'])) .track {
    align-self: stretch;
  }

  ::slotted(tp-slider-thumb) {
    position: absolute;
  }

  .control > tp-slider-thumb {
    position: absolute;
  }
`;
export const sliderThumbStyles = css`
  :host {
    position: absolute;
    display: block;
    inline-size: 0;
    block-size: 0;
    opacity: 1 !important;
  }

  .thumb {
    position: absolute;
    top: 0;
    left: 0;
    transform: translate(-50%, -50%);
    touch-action: none;
  }

  ${rangeHandleStyles('.thumb')}
`;
