import { css } from 'lit';
import { registerProperty } from '../../foundation/register-property.js';
import { transitionCss } from '../../presentation/motion.js';

/**
 * Structure only: layer stacking, containment, geometry and hit targets. Appearance is the
 * recipe (`src/presentation/recipes/flow.ts`). Node positions and the viewport transform are
 * written through the object model by the layer controllers, never through Lit bindings.
 */
export const flowStyles = css`
  :host {
    display: block;
    min-inline-size: 0;

    /* Fixed-position overlays (menus, panels) are contained by the widget box. */
    contain: layout paint;
  }

  :host([data-disabled]) {
    cursor: auto;
  }

  .root {
    --_tp-flow-inline-sign: 1;
    --_tp-flow-start-reserve: 0px;
    --_tp-flow-end-reserve: 0px;

    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    inline-size: 100%;
    block-size: 100%;
    min-block-size: inherit;
    overflow: clip;
  }

  .root:dir(rtl) {
    --_tp-flow-inline-sign: -1;
  }

  /* The opt-in header takes the first row; the canvas and the sidebars share the second, so they
     start below it (an absolute grid child's containing block is its grid area). */
  .header {
    grid-row: 1;
    grid-column: 1;
    min-inline-size: 0;
  }

  .header[hidden] {
    display: none;
  }

  .header-region {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: inherit;
    min-inline-size: 0;
  }

  .header-region[data-region='start'],
  .header-region[data-region='end'] {
    flex: 1 1 0;
  }

  .header-region[data-region='center'] {
    flex: 0 1 auto;
    justify-content: center;
  }

  .header-region[data-region='end'] {
    justify-content: flex-end;
  }

  .canvas,
  .root > tp-flow-palette,
  .root > tp-flow-inspector {
    grid-row: 2;
    grid-column: 1;
  }

  .canvas {
    position: relative;
    min-inline-size: 0;
    overflow: clip;
    touch-action: none;
    user-select: none;
  }

  .canvas:focus-visible {
    outline: none;
  }

  .pane {
    position: absolute;
    inset: 0;
  }

  .viewport {
    position: absolute;
    inset: 0;
    transform-origin: 0 0;
    pointer-events: none;
  }

  .layer {
    position: absolute;
    inset: 0;
    overflow: visible;
    pointer-events: none;
  }

  .layer.edges {
    z-index: 1;
  }

  .layer.nodes {
    z-index: 2;
  }

  .layer.labels {
    z-index: 3;
  }

  /* The selected edge's handles sit over its path, the sockets and the labels they edit. */
  .layer.editor {
    z-index: 4;
  }

  .overlay > svg {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    overflow: visible;
    pointer-events: none;
  }

  .layer.edges > svg {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    overflow: visible;
    pointer-events: none;
  }

  .layer.edges [part~='flow-edge-hit'] {
    pointer-events: stroke;
  }

  .overlay {
    position: absolute;
    inset: 0;
    z-index: 4;
    pointer-events: none;
    overflow: visible;
  }

  .overlay > * {
    pointer-events: auto;
  }

  .marquee {
    position: absolute;
    top: 0;
    left: 0;
    box-sizing: border-box;
    pointer-events: none;
  }

  ::slotted(tp-flow-node),
  tp-flow-node {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: auto;
    transform-origin: 0 0;
  }

  /* An expanded group's frame lets presses through to the edges, members and pane beneath it;
     its header, border strips, ports and resizer take them (Widgets 6.3 Anatomy). Collapsed
     groups and terminals are cards and take presses like any node. */
  ::slotted(tp-flow-node[data-shape='group']:not([data-collapsed])),
  tp-flow-node[data-shape='group']:not([data-collapsed]) {
    pointer-events: none;
  }

  .labels tp-flow-edge-label {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }

  /* Every panel spans the pane inside its margin, so built-in panels can cap their own extent and
     a percentage of the panel is the pane's free extent; only their children take pointer events.
     Positions are \\\`block-inline\\\` pairs. */
  .panel {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: flex;
    gap: var(--tp-space-2);
    pointer-events: none;
  }

  .panel > *,
  .panel ::slotted(*) {
    pointer-events: auto;
  }

  .panel[data-position$='-start'] {
    translate: calc(var(--_tp-flow-inline-sign) * var(--_tp-flow-start-reserve)) 0;
  }

  .panel[data-position$='-end'] {
    flex-direction: row-reverse;
    translate: calc(var(--_tp-flow-inline-sign) * -1 * var(--_tp-flow-end-reserve)) 0;
  }

  .panel[data-position$='-center'] {
    justify-content: center;
    translate: calc(
        var(--_tp-flow-inline-sign) *
          (var(--_tp-flow-start-reserve) - var(--_tp-flow-end-reserve)) / 2
      )
      0;
  }

  /* Panels move clear of the floating sidebars: start panels past the palette, end panels past an
     open inspector (each its extent and the gap), middle panels center in the space between. A
     percentage resolves against the panel, whose extent is the pane's inside the margins. */
  .root[data-palette] {
    --_tp-flow-start-reserve: calc(min(var(--_tp-flow-palette), 100%) + var(--_tp-flow-space));
  }

  .root[data-inspector-open] {
    --_tp-flow-end-reserve: calc(min(var(--_tp-flow-inspector), 100%) + var(--_tp-flow-space));
  }

  .panel[data-position^='top-'] {
    align-items: flex-start;
  }

  .panel[data-position^='center-'] {
    align-items: center;
  }

  .panel[data-position^='bottom-'] {
    align-items: flex-end;
  }

  .selection,
  .selection-bounds {
    position: absolute;
    left: 0;
    top: 0;
    box-sizing: border-box;
  }

  .focus-proxies {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .focus-proxies > [part~='flow-edge-focus'] {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* The sidebars float over the canvas, inset by the panel margin: the node library at the inline
     start, the inspector at the inline end. The canvas keeps its size, so neither moves anything
     under the pointer. */
  .root > tp-flow-palette,
  .root > tp-flow-inspector {
    position: absolute;
    inset-block: var(--_tp-flow-space);
    z-index: 7;
  }

  .root > tp-flow-palette {
    inset-inline-start: var(--_tp-flow-space);
    inline-size: min(var(--_tp-flow-palette), 100% - var(--_tp-flow-space) * 2);
  }

  /* During a drag from the menu library its portal stays (it holds the drag source) but shows
     the canvas through; its overlay still receives the drag, which the root accepts. */
  .root > [data-flow-dragging] {
    opacity: 0;
  }

  .root > tp-flow-inspector {
    inset-inline-end: var(--_tp-flow-space);
    inline-size: min(var(--_tp-flow-inspector), 100% - var(--_tp-flow-space) * 2);
  }

  .layer.editor > tp-flow-edge-editor {
    pointer-events: auto;
  }

  .node-toolbar {
    z-index: 6;
  }

  @keyframes tp-flow-dash {
    to {
      stroke-dashoffset: -20;
    }
  }

  @media (forced-colors: active) {
    [part~='flow-edge-path'] {
      stroke: CanvasText;
    }

    [part~='flow-edge'][data-selected] > [part~='flow-edge-path'] {
      stroke: Highlight;
    }

    .selection {
      border-color: Highlight;
    }
  }
`;

// Animate a local number so the zoom transform doesn't also promote and
// rerasterize a separate compositor surface for every editor in the graph.
registerProperty({
  name: '--_tp-flow-editor-opacity',
  syntax: '<number>',
  inherits: false,
  initialValue: '1',
});

/** Node host structure: an absolutely positioned box whose content is the shape template. */
export const flowNodeStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
    outline: none;
  }

  /* Let hit testing skip a panel's whole control tree outside its bounds.
     The outer ports, resize targets and focus rings extend past the card. */
  :host([data-panel-layout]) {
    clip-path: inset(
      calc(
        -2 *
          var(--_tp-flow-port-size, var(--tp-space-4)) - var(--tp-ring-width) - var(
            --tp-ring-offset
          )
      )
    );
  }

  .host {
    position: relative;
    display: block;
    min-inline-size: 0;
  }

  /* An expanded frame fills the box the layer sizes from the group's declared size, so its
     bottom and end border strips sit on the frame's edges; at low detail every node fills the box
     the layer sizes from its last measurement, so the shell meets the ports on its edges. */
  .host[data-shape='group']:not([data-collapsed]),
  :host([data-lod='low']) .host {
    block-size: 100%;
  }

  .ports {
    position: absolute;
    display: flex;
    gap: var(--tp-space-2);
    pointer-events: none;
  }

  .ports > * {
    pointer-events: auto;
  }

  .ports[data-side='left'],
  .ports[data-side='right'] {
    flex-direction: column;
    inset-block: 0;
    justify-content: center;
  }

  .ports[data-side='left'] {
    left: 0;
    transform: translateX(-50%);
  }

  .ports[data-side='right'] {
    right: 0;
    transform: translateX(50%);
  }

  .ports[data-side='top'],
  .ports[data-side='bottom'] {
    flex-direction: row;
    inset-inline: 0;
    justify-content: center;
  }

  .ports[data-side='top'] {
    inset-block-start: 0;
    transform: translateY(-50%);
  }

  .ports[data-side='bottom'] {
    inset-block-end: 0;
    transform: translateY(50%);
  }

  .header {
    display: flex;
    align-items: center;
    gap: var(--tp-space-2);
    min-inline-size: 0;
  }

  /* The compact shell fills the box sized by the layer. */
  .shell {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    inline-size: 100%;
    block-size: 100%;
    min-inline-size: 0;
    padding-inline: var(--tp-space-3);
    overflow: hidden;
  }

  .icon {
    --_tp-icon-extent: var(--tp-icon-size-md);

    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    box-sizing: border-box;
  }

  .icon[data-size='lg'] {
    --_tp-icon-extent: var(--tp-icon-size-lg);
  }

  .titles {
    display: grid;
    min-inline-size: 0;
  }

  .title,
  .description {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .body {
    display: grid;
    gap: var(--tp-space-2);
  }

  .footer {
    display: flex;
    align-items: center;
    inline-size: 100%;
    min-inline-size: 0;
  }

  .status {
    display: flex;
    align-items: center;
    gap: var(--tp-space-2);
    inline-size: 100%;
    min-inline-size: 0;
  }

  /* The detail fills what the pill leaves and never widens the card: a zero preferred size keeps
     a long error or waiting reason out of the card's min-content, so it ellipsizes instead. */
  .status-detail {
    flex: 1 1 0;
    inline-size: 0;
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .status-pill {
    margin-inline-start: auto;
    flex: none;
  }

  /* A running node's progress takes the detail's place in the status row. */
  .status-progress {
    flex: 1 1 0;
    inline-size: 0;
    min-inline-size: 0;
  }

  .status-warnings {
    flex: none;
  }

  .row-label {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .row-control {
    display: inline-flex;
    align-items: center;
    inline-size: calc(var(--_tp-flow-node-width, calc(var(--tp-spacing) * 60)) * 0.5);
  }

  .panel .row-control {
    inline-size: calc(var(--_tp-flow-node-width, calc(var(--tp-spacing) * 60)) * 0.55);
    max-inline-size: 100%;
  }

  .editor-stack {
    position: relative;
    display: grid;
    min-inline-size: 0;
    gap: inherit;
  }

  /* This decoration never contributes to the layout or intercepts an edit. */
  .skeletons {
    --_tp-flow-editor-opacity: 1;

    position: absolute;
    inset: 0;
    display: grid;
    grid-auto-rows: 1fr;
    gap: inherit;
    pointer-events: none;
    opacity: calc(1 - var(--_tp-flow-editor-opacity));
    transition: ${transitionCss(['--_tp-flow-editor-opacity'], 'normal')};
  }

  .editors {
    display: grid;
    min-inline-size: 0;
    gap: inherit;
  }

  /* Paint the live controls through the last frame of a departure. Discrete
     content visibility skips layout only at the end and restores it at the
     start of a reveal. Reversals continue from the current opacity. */
  .panel :is(.editors, .row-control) {
    --_tp-flow-editor-opacity: 1;

    opacity: var(--_tp-flow-editor-opacity);
    transition: ${transitionCss(['--_tp-flow-editor-opacity', 'content-visibility', 'visibility'], 'normal')};
    transition-behavior: allow-discrete;
  }

  :host([data-overview]) .panel :is(.editors, .row-control, .skeletons) {
    --_tp-flow-editor-opacity: 0;
  }

  /* Cold panels still lay out at their natural height before we skip the band. */
  :host([data-overview]) .panel :is(.editors, .row-control):not(.sized) {
    visibility: hidden;
  }

  :host([data-overview]) .panel :is(.editors, .row-control).sized {
    content-visibility: hidden;
  }

  /* The panel header tint is a recipe value bridged into the composed Card. */
  tp-card.panel::part(card-header) {
    background-color: var(--_tp-flow-node-header-fill, transparent);
  }

  /* A row that holds only a port and its label is compact, so stacked ports sit close together.
     The list item's box is a subgrid that ignores a minimum size, so its padding sets the height. */
  .port-row::part(list-item) {
    padding-block: var(--tp-space-0-5);
  }

  .row-port {
    position: relative;
  }

  .row-port > tp-flow-port {
    position: absolute;
    inset-block-start: 50%;
    transform: translate(-50%, -50%);
  }

  .row-port[data-direction='input'] > tp-flow-port {
    left: calc(var(--_tp-flow-space, var(--tp-space-3)) * -1);
  }

  .row-port[data-direction='output'] > tp-flow-port {
    left: auto;
    right: calc(var(--_tp-flow-space, var(--tp-space-3)) * -1);
    transform: translate(50%, -50%);
  }

  .ports[data-rows] {
    display: block;
    inset-block: 0;
    inline-size: 0;
    transform: none;
    justify-content: normal;
  }

  .ports[data-rows] > tp-flow-port {
    position: absolute;
    left: 0;
    transform: translate(-50%, -50%);
  }

  .ports[data-rows][data-side='right'] > tp-flow-port {
    left: auto;
    right: 0;
    transform: translate(50%, -50%);
  }

  .row-control > * {
    inline-size: 100%;
  }

  /* A node body row of an inline control: the control spans the body. */
  .field {
    display: block;
    min-inline-size: 0;
  }

  .field > * {
    inline-size: 100%;
  }

  .tile {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .tile-status {
    position: absolute;
    inset-block-end: calc(var(--tp-space-1) * -1);
    left: 50%;
    transform: translate(-50%, 50%);
  }

  /* The problem indicator sits on the tile's top inline-end corner. */
  .tile-problem {
    position: absolute;
    inset-block-start: 0;
    inset-inline-end: 0;
    translate: calc(50% * var(--_tp-flow-inline-sign, 1)) -50%;
  }

  /* The compact Card's content: the icon tile above a centered caption. */
  .compact-body {
    display: grid;
    justify-items: center;
    gap: var(--tp-space-1);
    text-align: center;
  }

  .group {
    position: relative;
    box-sizing: border-box;
    inline-size: 100%;
    block-size: 100%;
    padding: var(--tp-space-2);
  }

  /* The header strip in the frame's top padding: the label, the member count and the collapse
     Button in one row. Pointer events inherit, so the parts that take presses opt back in. */
  .group-header {
    position: absolute;
    inset-block-start: 0;
    inset-inline: 0;
    box-sizing: border-box;
    display: flex;
    align-items: center;

    /* The layout's group header padding (GROUP_HEADER_PADDING). */
    block-size: 40px;
    min-inline-size: 0;
    pointer-events: auto;
  }

  .group-header .title {
    flex: 0 1 auto;
    min-inline-size: 0;
  }

  .group-count {
    flex: none;
  }

  .group-header .group-toggle {
    margin-inline-start: auto;
  }

  /* The collapsed card's expand chevron points to the inline end. */
  .group-toggle[data-collapsed]:dir(rtl) {
    scale: -1 1;
  }

  /* Border strips: press targets centered on each frame edge. */
  .group-edge {
    --_tp-flow-group-edge: var(--tp-space-2);

    position: absolute;
    pointer-events: auto;
  }

  .group-edge[data-edge='top'],
  .group-edge[data-edge='bottom'] {
    left: 0;
    right: 0;
    block-size: var(--_tp-flow-group-edge);
  }

  .group-edge[data-edge='top'] {
    top: calc(var(--_tp-flow-group-edge) / -2);
  }

  .group-edge[data-edge='bottom'] {
    bottom: calc(var(--_tp-flow-group-edge) / -2);
  }

  .group-edge[data-edge='left'],
  .group-edge[data-edge='right'] {
    top: 0;
    bottom: 0;
    inline-size: var(--_tp-flow-group-edge);
  }

  .group-edge[data-edge='left'] {
    left: calc(var(--_tp-flow-group-edge) / -2);
  }

  .group-edge[data-edge='right'] {
    right: calc(var(--_tp-flow-group-edge) / -2);
  }

  tp-flow-node-resizer {
    pointer-events: auto;
  }
`;

/** Port structure: a native button sized by the recipe, with a coarse-pointer hit extension. */
export const flowPortStyles = css`
  :host {
    display: inline-flex;
    align-items: center;
    gap: var(--tp-space-1);
    position: relative;
  }

  button {
    position: relative;
    display: block;
    box-sizing: border-box;
    padding: 0;
    margin: 0;
    font: inherit;
    color: inherit;
    cursor: inherit;
  }

  button::after {
    content: '';
    position: absolute;
    inset: min(calc(var(--tp-space-2) * -1), calc((100% - var(--_tp-coarse-target, 0px)) / 2));
  }

  .label {
    white-space: nowrap;
  }
`;
