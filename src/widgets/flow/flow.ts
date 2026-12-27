import {
  html,
  nothing,
  render,
  type PropertyDeclaration,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import { TpFormElement } from '../../foundation/form-element.js';
import { composedContains, composedParent, deepActiveElement } from '../../foundation/focus.js';
import { ControllableState, orderedValuesEqual } from '../../foundation/controllable-state.js';
import { TpValueChangeEvent, type TpChangeEventOptions } from '../../foundation/events.js';
import { Scheduler, CleanupScope } from '../../foundation/services.js';
import { observeResize } from '../../foundation/observation.js';
import { createId } from '../../foundation/id.js';
import {
  interactiveTargetInPath,
  editableTargetInPath,
} from '../../foundation/interactive-target.js';
import { LiveAnnouncer } from '../../foundation/announcer.js';
import { containNestedEvents } from '../../foundation/nested-events.js';
import {
  resolvesReducedMotion,
  prepareMotion,
  resolveMotionTiming,
  stateRole,
  type MotionDriver,
  type MotionPlayback,
} from '../../foundation/motion.js';
import type { ChangeReason } from '../../foundation/types.js';
import type { PanZoomPolicy } from '../../foundation/pan-zoom.js';
import { wheelScrollContainer } from '../../foundation/scroll.js';
import { surfaceInteraction } from '../../foundation/surface-focus.js';
import { inspectorProperties } from '../../foundation/flow/defaults.js';
import {
  createRoutingPlanner,
  type FlowRoutingPlannerOptions,
} from '../../foundation/flow/router/planner.js';
import type {
  FlowRouter,
  FlowRoutingPlanner,
  FlowRoutingSource,
} from '../../foundation/flow/router/types.js';
import { resolveEndpoint } from '../../foundation/flow/edges/endpoints.js';
import { FlowModel, type FlowTransaction } from '../../foundation/flow/model/model.js';
import { FlowScopeView } from '../../foundation/flow/groups/view.js';
import {
  flowEdgeRelation,
  flowTerminalId,
  parseFlowTerminalId,
} from '../../foundation/flow/groups/relations.js';
import {
  exposeConnectionChanges,
  groupResizeChanges,
  groupResizeSnapshot,
  type FlowGroupResizeSnapshot,
  type FlowIdFactory,
} from '../../foundation/flow/groups/commands.js';
import { aggregateRunStatus } from '../../foundation/flow/run/state.js';
import { FlowScopeController, parseFlowPath } from './groups/scope-controller.js';
import {
  addGroupPortCommand,
  defaultGroupPortLabel,
  groupSelectionCommand,
  moveToGroupCommand,
  removeGroupPortCommand,
  toggleCollapsedCommand,
  ungroupCommand,
  updateGroupPortCommand,
  type FlowGroupCommandHost,
  type FlowGroupPortInput,
  type FlowGroupSelectionOptions,
} from './groups/group-commands.js';
import { moveOutTarget, renderGroupMenuItems } from './groups/menu.js';
import { flowBreadcrumb, renderFlowBreadcrumb } from './groups/breadcrumb.js';
import {
  GROUP_TOGGLE,
  TERMINAL_ADD_PORT,
  type FlowGroupToggleDetail,
  type FlowTerminalAddPortDetail,
} from './groups/events.js';
import { GroupDragTracker } from './interaction/drop.js';
import { KeyBindingOwner } from '../../foundation/key-bindings.js';
import { copyData } from '../../foundation/clipboard.js';
import { layoutFlow } from '../../foundation/flow/layout/layered-layout.js';
import {
  alignNodes,
  distributeNodes,
  type AlignItem,
  type AlignMode,
  type MovedItem,
} from '../../foundation/flow/layout/align.js';
import type {
  FlowLayoutEngine,
  FlowLayoutRequestDirection,
  FlowLayoutResult,
  FlowLayoutSource,
} from '../../foundation/flow/layout/types.js';
import type { FlowPortDirection } from '../../foundation/flow/edges/endpoints.js';
import { FlowPointerArbiter } from './interaction/arbiter.js';
import type { FlowInteractionHost } from './interaction/host.js';
type ConnectionStartInfo = {
  nodeId: string;
  portId: string | undefined;
  direction: FlowPortDirection;
};
import {
  FLOW_CLIPBOARD_TYPE,
  parseClipboardPayload,
  pasteChanges,
  serializeSelection,
  type FlowClipboardPayload,
} from './interaction/clipboard.js';
import { nextNodeInDirection, type FlowArrowKey } from './interaction/keyboard.js';
import { insertWaypoint } from './interaction/waypoints.js';
import { TpMenu } from '../../components/menu/menu.js';
import { TpMenuItem } from '../../components/menu/menu-item.js';
import { TpSeparator } from '../../components/separator/separator.js';
import { TpIcon } from '../../components/icon/icon.js';
import { TpKbd } from '../../components/kbd/kbd.js';
import { TpKbdGroup } from '../../components/kbd/kbd-group.js';
import { renderShortcutHint } from '../../components/kbd/shortcut-hint.js';
import { TpOpenChangeEvent } from '../../foundation/events.js';
import { TpButton } from '../../components/button/button.js';
import { TpAlertDialog } from '../../components/alert-dialog/alert-dialog.js';
import { TpDialog } from '../../components/dialog/dialog.js';
import { copyIcon } from '../../icons/copy.js';
import { trashIcon } from '../../icons/trash.js';
import { pinIcon } from '../../icons/pin.js';
import { settingsIcon } from '../../icons/settings.js';
import { copyPlusIcon } from '../../icons/copy-plus.js';
import { scissorsIcon } from '../../icons/scissors.js';
import { clipboardPasteIcon } from '../../icons/clipboard-paste.js';
import { pinOffIcon } from '../../icons/pin-off.js';
import { waypointsIcon } from '../../icons/waypoints.js';
import { squareDashedMousePointerIcon } from '../../icons/square-dashed-mouse-pointer.js';
import {
  alignHorizontalDistributeCenterIcon,
  alignStartHorizontalIcon,
  alignStartVerticalIcon,
  alignVerticalDistributeCenterIcon,
} from '../../icons/align.js';
import { scanIcon } from '../../icons/map.js';
import { workflowIcon } from '../../icons/workflow.js';
import { playIcon } from '../../icons/media.js';
import { folderOpenIcon } from '../../icons/folder-open.js';
import { chevronDownIcon } from '../../icons/chevron-down.js';
import { chevronRightIcon } from '../../icons/chevron-right.js';
import {
  COLLAPSE_KEYS,
  COPY_KEYS,
  CUT_KEYS,
  DELETE_KEYS,
  DUPLICATE_KEYS,
  ENTER_GROUP_KEYS,
  EXIT_GROUP_KEYS,
  GROUP_KEYS,
  PASTE_KEYS,
  RUN_KEYS,
  SELECT_ALL_KEYS,
  UNGROUP_KEYS,
  ZOOM_FIT_KEYS,
  ZOOM_IN_KEYS,
  ZOOM_OUT_KEYS,
  ZOOM_RESET_KEYS,
} from './shortcuts.js';
import {
  TpFlowControls,
  CONTROL_ACTION,
  EXECUTE_REQUEST,
  TOOL_REQUEST,
  RUN_ACTION,
  ZOOM_REQUEST,
  DEFAULT_ZOOM_PRESETS,
  controlActionsConverter,
  type FlowControlActionDetail,
  type FlowExecuteRequestDetail,
  type FlowToolRequestDetail,
  type FlowRunActionDetail,
  type FlowZoomRequestDetail,
} from './panels/controls.js';
import {
  TpFlowMinimap,
  MINIMAP_STEP,
  MINIMAP_PAN,
  type FlowMinimapStepDetail,
  type FlowMinimapPanDetail,
} from './panels/minimap.js';
import {
  TpFlowPalette,
  PALETTE_INSERT,
  PALETTE_CLOSE,
  PALETTE_DRAG_START,
  PALETTE_DRAG_END,
  PALETTE_DRAG_TYPE,
  type FlowPaletteInsertDetail,
} from './panels/palette.js';
import {
  TpFlowInspector,
  INSPECTOR_CHANGE,
  INSPECTOR_COMMIT,
  INSPECTOR_FOCUS_EDGE,
  INSPECTOR_CLOSE,
  INSPECTOR_PRESENCE,
  INSPECTOR_GROUP_LABEL,
  INSPECTOR_GROUP_COLLAPSED,
  INSPECTOR_PORT_ADD,
  INSPECTOR_PORT_UPDATE,
  INSPECTOR_PORT_REMOVE,
  type FlowInspectorGroupLabelDetail,
  type FlowInspectorGroupCollapsedDetail,
  type FlowInspectorPortAddDetail,
  type FlowInspectorPortUpdateDetail,
  type FlowInspectorPortRemoveDetail,
  type FlowInspectorChangeDetail,
  type FlowInspectorCommitDetail,
  type FlowInspectorFocusEdgeDetail,
  type FlowInspectorPresenceDetail,
} from './panels/inspector.js';
import { TpFlowNodeResizer, NODE_RESIZE, type FlowNodeResizeDetail } from './node/resizer.js';
import { TpFlowNodeToolbar } from './node/toolbar.js';
import {
  TpFlowEdgeEditor,
  EDGE_WAYPOINT,
  EDGE_WAYPOINT_REMOVE,
  EDGE_SEGMENT,
  EDGE_RECONNECT,
  EDGE_RECONNECT_KEY,
  type FlowEdgeWaypointDetail,
  type FlowEdgeWaypointRemoveDetail,
  type FlowEdgeSegmentDetail,
  type FlowEdgeReconnectDetail,
  type FlowEdgeReconnectKeyDetail,
} from './edge/edge-editor.js';
import type { ConnectionSession, ConnectionStart } from './interaction/connect.js';
import type { FlowChangeEvent, FlowMiddleware } from '../../foundation/flow/model/hooks.js';
import {
  parseFlowDocument,
  serializeFlowDocument,
} from '../../foundation/flow/model/serialization.js';
import type { FlowConnectionPredicate } from '../../foundation/flow/model/validation.js';
import {
  rectsIntersect,
  rectContains,
  expandRect,
  snapPoint,
} from '../../foundation/flow/geometry.js';
import { DEFAULT_NODE_SIZE_BY_SHAPE } from '../../foundation/flow/defaults.js';
import {
  clampViewport,
  visibleRect,
  zoomToPoint,
  centerOn,
  viewportForBounds,
} from '../../foundation/flow/viewport.js';
import type { FlowRenderHost, FlowRenderer } from '../../foundation/flow/renderer.js';
import { pathPolyline, type FlowEdgePath } from '../../foundation/flow/edges/paths.js';
import type {
  FlowChange,
  FlowConnection,
  FlowDocument,
  FlowEdge,
  FlowIssue,
  FlowNode,
  FlowPoint,
  FlowPortGeometry,
  FlowRect,
  FlowSchema,
  FlowSelection,
  FlowPortInstance,
  FlowSize,
  FlowViewport,
} from '../../foundation/flow/types.js';
import type {
  FlowEdgeRunState,
  FlowNodeRunState,
  FlowNodeRunStatus,
  FlowRun,
  FlowRunEvent,
  FlowRunScope,
  FlowRunSummary,
  FlowTrace,
} from '../../foundation/flow/run/types.js';
import { FlowRunPlayer } from '../../foundation/flow/run/player.js';
import { flowRunGraph, flowRunScope, flowRunSummary } from '../../foundation/flow/run/state.js';
import type { IconDefinition } from '../../icons/types.js';
import { flowPresentation } from '../../presentation/families/flow.js';
import { setPartComposition } from '../../presentation/controller.js';
import {
  TpFlowNode,
  NODE_PROPERTY,
  NODE_PORTS_MOVED,
  type FlowNodePropertyDetail,
  type FlowPortState,
} from './node/node.js';
import { TpFlowPort, PORT_ACTIVATE, type FlowPortActivateDetail } from './node/port.js';
import { TpFlowEdge } from './edge/flow-edge.js';
import { TpFlowEdgeLabel, LABEL_PRESS, LABEL_ADD } from './edge/edge-label.js';
import { TpFlowBackground } from './panels/background.js';
import { DocumentLane } from './document-lane.js';
import { ViewportOwner } from './viewport-owner.js';
import { NodeLayer } from './layers/node-layer.js';
import { EdgeLayer } from './layers/edge-layer.js';
import { LightDomAdoption } from './adoption.js';
import { SvgFlowRenderer } from './renderers/svg-renderer.js';
import { defaultPropertyControls } from './node/property-controls.js';
import { flowStyles } from './styles.js';
import { fillTemplate } from '../../foundation/template.js';
import { DEFAULT_STRINGS, resolveStrings } from './strings.js';
import {
  FLOW_HEADER_SLOTS,
  FLOW_PANEL_POSITIONS,
  FLOW_SLOT_REGIONS,
  type FlowControlAction,
  type FlowAutoLayout,
  type FlowBackground,
  type FlowChangeMetadata,
  type FlowConnectDetail,
  type FlowContextMenuTemplate,
  type FlowContextSubject,
  type FlowPanelPosition,
  type FlowRunControlState,
  type FlowRunRequestDetail,
  type FlowRunTransportState,
  type FlowEdgeTemplate,
  type FlowIssuesChangeDetail,
  type FlowInspectorPolicy,
  type FlowPaletteLayout,
  type FlowLod,
  type FlowMode,
  type FlowNodeTemplate,
  type FlowNodeToolbarTemplate,
  type FlowPropertyControls,
  type FlowSelectionMode,
  type FlowStrings,
  type FlowTool,
  type FlowWheelPolicy,
} from './types.js';

const EMPTY_DOCUMENT: FlowDocument = { version: 1, nodes: [], edges: [] };
const NO_ISSUES: readonly FlowIssue[] = [];
/** Changes that add or remove nodes and edges, or move an edge's endpoints. */
const STRUCTURAL_CHANGES: ReadonlySet<string> = new Set([
  'node-add',
  'node-remove',
  'node-replace',
  'edge-add',
  'edge-remove',
  'edge-replace',
  'edge-update',
]);
/** Changes that cannot change a validation result. */
const GEOMETRY_CHANGES: ReadonlySet<string> = new Set([
  'node-position',
  'node-size',
  'node-select',
  'node-measure',
  'edge-select',
  'edge-waypoints',
  'viewport',
  'layout-settings',
]);
const EMPTY_SELECTION: FlowSelection = { nodes: [], edges: [] };
const IDENTITY: FlowViewport = { x: 0, y: 0, zoom: 1 };
const MATERIALIZE_PER_FRAME = 12;
/**
 * New full hosts created per frame while the view moves; the overscan hides the lag. The cap
 * adapts to the measured frame interval: a frame that missed its deadline after creating hosts
 * halves it, frames within budget grow it back. Low-detail shells are cheap and take a flat cap.
 */
const CREATE_PER_FRAME_MAX = 8;
/** Quiet time after the last viewport change before deferred detail work resumes. */
const VIEW_SETTLE_MS = 120;
/** How long the first fit of an entered group waits for its terminals' measurement (ms). */
const SCOPE_FIT_WINDOW = 250;
/** Selection changes announced to assistive technology (keyboard, marquee and Escape). */
const ANNOUNCED_SELECTION_REASONS: ReadonlySet<ChangeReason> = new Set([
  'keyboard',
  'hotkey',
  'selection',
  'escape-key',
]);
/** Properties whose change re-renders already materialized hosts and edges. */
const RENDER_HOOK_PROPERTIES = [
  'getNodeAriaLabel',
  'getEdgeAriaLabel',
  'nodeTemplates',
  'edgeTemplates',
  'propertyControls',
  'icons',
  'strings',
  'showPorts',
] as const;
/**
 * Motion roles of the flow widget. `flow-layout` is the presentational transition after a layout
 * commit: moved nodes glide from their previous positions and the edge layers fade in at their
 * final routes; one step under reduced motion. A consumer may claim it through
 * `tp-motion-request`.
 */
export const flowMotionRoles = {
  layout: stateRole('flow-layout'),
} as const;

const CREATE_PER_FRAME_MIN = 1;
const CREATE_SHELLS_PER_FRAME = 16;
/** Frame interval (ms) treated as a missed deadline / as comfortably within budget. */
const FRAME_SLOW_MS = 20;
const FRAME_FAST_MS = 17;
const DEFAULT_CONTROLS: readonly FlowControlAction[] = [
  'zoom-in',
  'zoom-out',
  'fit',
  'tool',
  'undo',
  'redo',
  'lock',
];

/** Last copied payload, so paste works where the clipboard API is unavailable. */
let clipboardFallback: FlowClipboardPayload | undefined;

/** Milliseconds of routing work per frame; the planner resumes on the next frame. */
const ROUTE_BUDGET_MS = 4;
const OVERSCAN = 0.5;

const NESTED_EVENT_TYPES = [
  'tp-value-change',
  'tp-value-commit',
  'tp-field-value',
  'tp-open-change',
  'tp-open-change-complete',
  'tp-selection-change',
  'tp-viewport-change',
  'tp-tool-change',
  'tp-mode-change',
] as const;

function parseViewport(value: string | null): FlowViewport | undefined {
  if (value === null) return undefined;
  const [x, y, zoom] = value
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (![x, y, zoom].every((part) => Number.isFinite(part))) return undefined;
  return { x: x!, y: y!, zoom: zoom! };
}

function parseSelection(value: string | null): FlowSelection | undefined {
  if (value === null) return undefined;
  try {
    const parsed = JSON.parse(value) as Partial<FlowSelection>;
    return {
      nodes: Array.isArray(parsed.nodes) ? parsed.nodes.map(String) : [],
      edges: Array.isArray(parsed.edges) ? parsed.edges.map(String) : [],
    };
  } catch {
    return undefined;
  }
}

function selectionsEqual(a: FlowSelection, b: FlowSelection): boolean {
  return orderedValuesEqual(a.nodes, b.nodes) && orderedValuesEqual(a.edges, b.edges);
}

function viewportsEqual(a: FlowViewport, b: FlowViewport): boolean {
  return a.x === b.x && a.y === b.y && a.zoom === b.zoom;
}

/** `palette` alone (or any value but `menu` and `none`) is the sidebar; absent is none. */
const paletteLayoutConverter = {
  fromAttribute: (value: string | null): FlowPaletteLayout =>
    value === null || value === 'none' ? 'none' : value === 'menu' ? 'menu' : 'sidebar',
  toAttribute: (value: FlowPaletteLayout): string | null => (value === 'none' ? null : value),
};

const documentConverter = {
  fromAttribute: (value: string | null): FlowDocument | undefined => {
    if (value === null) return undefined;
    try {
      return parseFlowDocument(value).document;
    } catch {
      return undefined;
    }
  },
  toAttribute: (): null => null,
};

/**
 * A node graph editor and monitor: nodes with typed ports on a pannable, zoomable canvas, routed
 * edges, a schema that describes the node types and the control each property shows, a node
 * library, an inspector, automatic layout, optional run state and rendering of only what is in
 * view. The value is the flow document; the DOM-free engine in `@tweakpad/ui/flow` owns the
 * document, its history, routing, layout and run state. Form-associated: `name` submits the
 * document as JSON.
 *
 * @slot - `tp-flow-node` and `tp-flow-edge` children, adopted into the document by id.
 * @slot top-start - Content over the canvas at the top start corner, such as a panel or a bar.
 * @slot top-center - Content over the canvas at the middle of the top edge.
 * @slot top-end - Content over the canvas at the top end corner.
 * @slot center-start - Content over the canvas at the middle of the start edge.
 * @slot center-end - Content over the canvas at the middle of the end edge.
 * @slot bottom-start - Content over the canvas at the bottom start corner.
 * @slot bottom-center - Content over the canvas at the middle of the bottom edge.
 * @slot bottom-end - Content over the canvas at the bottom end corner.
 * @slot header-start - The start of a bar above the canvas, such as a breadcrumb; the bar shows
 * while one of its slots has content.
 * @slot header-center - The middle of the bar above the canvas, such as a run summary.
 * @slot header-end - The end of the bar above the canvas, such as actions.
 *
 * @fires tp-value-change - Cancelable document proposal; `detail.metadata.changes` lists the
 * fine-grained changes and `metadata.surface` where they came from.
 * @fires tp-value-commit - A settled document, once per gesture, connection, key or field commit.
 * @fires tp-viewport-change - Cancelable viewport proposal, at most once per frame.
 * @fires tp-selection-change - Cancelable selection proposal, `{ nodes, edges }`.
 * @fires tp-tool-change - Cancelable proposal of the select or pan tool.
 * @fires tp-mode-change - Cancelable proposal of design or view mode.
 * @fires tp-open-change - Cancelable proposal to open or close the inspector, the node library or
 * the context menu; `detail.metadata.surface` names which.
 * @fires tp-open-change-complete - After the inspector finishes entering or leaving.
 * @fires tp-connect - Cancelable, before a connection is added; `detail.connection` and the
 * `detail.edge` to add, which a listener may change.
 * @fires tp-delete - Cancelable, before a deletion; `detail.nodes` with their descendants and
 * every dependent `detail.edges`.
 * @fires tp-history-change - The undo history changed; `{ canUndo, canRedo, undoLabel, redoLabel,
 * depth }`, for a bar of your own.
 * @fires tp-layout-complete - A layout applied; `{ direction, stats, bounds }`.
 * @fires tp-run-request - With `runnable`, a request to run or stop the graph or part of it; the
 * widget never runs anything itself.
 * @fires tp-run-change - The run state changed; `{ run, summary }` and the stepper's position.
 * @fires tp-issues-change - The problems shown on nodes, ports and edges changed; `{ issues }`.
 * @fires tp-shortcut-change - The canvas's keyboard shortcuts changed, for hints that show them.
 * @fires tp-path-change - Cancelable proposal of the path into nested groups (`[]` for the root);
 * `detail.metadata.surface` names where it came from and `metadata.groupId` the group entered or
 * left.
 */
export class TpFlow extends TpFormElement<FlowDocument> {
  static tagName = 'tp-flow';
  static override presentation = flowPresentation;
  static override shadowRootOptions: ShadowRootInit = { mode: 'open', slotAssignment: 'manual' };
  static get elementDependencies() {
    return [
      TpFlowNode,
      TpFlowPort,
      TpFlowEdge,
      TpFlowEdgeLabel,
      TpFlowBackground,
      TpMenu,
      TpMenuItem,
      TpSeparator,
      TpIcon,
      TpKbd,
      TpKbdGroup,
      TpButton,
      TpAlertDialog,
      TpDialog,
      TpFlowControls,
      TpFlowMinimap,
      TpFlowPalette,
      TpFlowInspector,
      TpFlowNodeResizer,
      TpFlowNodeToolbar,
      TpFlowEdgeEditor,
      ...flowBreadcrumb.elements,
    ];
  }
  static override properties = {
    ...TpFormElement.properties,
    value: { converter: documentConverter, noAccessor: true },
    defaultValue: { converter: documentConverter, attribute: 'default-value' },
    viewport: {
      converter: { fromAttribute: parseViewport, toAttribute: () => null },
      noAccessor: true,
    },
    defaultViewport: {
      converter: { fromAttribute: parseViewport, toAttribute: () => null },
      attribute: 'default-viewport',
    },
    selection: {
      converter: { fromAttribute: parseSelection, toAttribute: () => null },
      noAccessor: true,
    },
    defaultSelection: {
      converter: { fromAttribute: parseSelection, toAttribute: () => null },
      attribute: 'default-selection',
    },
    tool: { type: String, noAccessor: true },
    defaultTool: { type: String, attribute: 'default-tool' },
    mode: { type: String, noAccessor: true },
    defaultMode: { type: String, attribute: 'default-mode' },
    inspectorOpen: { type: Boolean, noAccessor: true, attribute: 'inspector-open' },
    path: {
      converter: { fromAttribute: parseFlowPath, toAttribute: () => null },
      noAccessor: true,
    },
    defaultPath: {
      converter: { fromAttribute: parseFlowPath, toAttribute: () => null },
      attribute: 'default-path',
    },
    defaultInspectorOpen: { type: Boolean, attribute: 'default-inspector-open' },
    schema: { attribute: false },
    nodeTemplates: { attribute: false },
    edgeTemplates: { attribute: false },
    propertyControls: { attribute: false },
    icons: { attribute: false },
    renderer: { attribute: false },
    router: { attribute: false },
    layoutEngine: { attribute: false },
    autoLayout: { type: String, attribute: 'auto-layout', reflect: true },
    isValidConnection: { attribute: false },
    middleware: { attribute: false },
    nodeToolbar: { attribute: false },
    contextMenu: { attribute: false },
    getNodeAriaLabel: { attribute: false },
    getEdgeAriaLabel: { attribute: false },
    run: { attribute: false },
    snap: { type: Boolean },
    snapGrid: { type: Number, attribute: 'snap-grid' },
    minZoom: { type: Number, attribute: 'min-zoom' },
    maxZoom: { type: Number, attribute: 'max-zoom' },
    detailZoom: { type: Number, attribute: 'detail-zoom' },
    virtualize: {
      type: Boolean,
      converter: {
        fromAttribute: (value: string | null) => value !== 'false',
        toAttribute: (value: boolean) => (value ? null : 'false'),
      },
    },
    fitView: { type: Boolean, attribute: 'fit-view' },
    fitPadding: { type: Number, attribute: 'fit-padding' },
    background: { type: String, reflect: true },
    wheel: { type: String },
    cooperativeGestures: { type: Boolean, attribute: 'cooperative-gestures' },
    connectionRadius: { type: Number, attribute: 'connection-radius' },
    connectionMode: { type: String, attribute: 'connection-mode' },
    connectOnClick: { type: Boolean, attribute: 'connect-on-click' },
    selectionMode: { type: String, attribute: 'selection-mode' },
    size: { type: String, reflect: true },
    label: { type: String },
    locale: { type: String },
    strings: { attribute: false },
    showPortLabels: { type: Boolean, attribute: 'show-port-labels' },
    showPorts: { type: Boolean, attribute: 'show-ports' },
    inspector: { type: String },
    inspectorCommit: { type: String, attribute: 'inspector-commit' },
    controls: { converter: controlActionsConverter },
    zoomPresets: { attribute: false },
    controlsPosition: { type: String, attribute: 'controls-position' },
    controlsOrientation: { type: String, attribute: 'controls-orientation' },
    minimap: { type: Boolean },
    minimapPosition: { type: String, attribute: 'minimap-position' },
    palette: { converter: paletteLayoutConverter },
    paletteOpen: { type: Boolean, noAccessor: true, attribute: 'palette-open' },
    defaultPaletteOpen: { type: Boolean, attribute: 'default-palette-open' },
    paletteTrigger: { type: String, attribute: 'palette-trigger' },
    confirmDelete: { type: Boolean, attribute: 'confirm-delete' },
    runnable: { type: Boolean },
    validate: { type: Boolean },
    issues: { attribute: false },
    locked: { type: Boolean, reflect: true },
  };
  static override styles = [TpFormElement.styles, flowStyles];

  // ---- lanes -----------------------------------------------------------------------------------

  #providedValue: FlowDocument | undefined;
  /**
   * Starting document of an uncontrolled flow, as JSON in the attribute; form reset returns to it.
   */
  defaultValue: FlowDocument | undefined;
  #providedViewport: FlowViewport | undefined;
  /** Starting viewport of an uncontrolled viewport, as `x y zoom` in the attribute. */
  defaultViewport: FlowViewport | undefined;
  #providedSelection: FlowSelection | undefined;
  /** Starting selection of an uncontrolled selection, as JSON in the attribute. */
  defaultSelection: FlowSelection | undefined;
  #providedTool: FlowTool | undefined;
  /** Starting pointer tool of an uncontrolled tool choice. */
  defaultTool: FlowTool | undefined;
  #providedMode: FlowMode | undefined;
  /** Starting mode of an uncontrolled mode choice. */
  defaultMode: FlowMode | undefined;
  #providedInspectorOpen: boolean | undefined;
  /** Opens the inspector on first render, for an uncontrolled inspector. */
  defaultInspectorOpen: boolean | undefined;
  #providedPath: readonly string[] | undefined;
  /**
   * The group an uncontrolled view opens inside, as the path of group ids from the root; a JSON
   * array in the attribute.
   */
  defaultPath: readonly string[] | undefined;

  // ---- configuration ---------------------------------------------------------------------------

  /**
   * The node library: node types with their ports, properties and shapes, data types, categories
   * and connection rules.
   */
  schema: FlowSchema | undefined;
  /** Templates that replace the body of a node type, keyed by type. */
  nodeTemplates: Readonly<Record<string, FlowNodeTemplate>> = {};
  /** Templates that replace an edge's label content, keyed by edge id or kind. */
  edgeTemplates: Readonly<Record<string, FlowEdgeTemplate>> = {};
  /**
   * The control factories that edit node properties, keyed by control name; replace any built-in
   * one and supply `custom`.
   */
  propertyControls: FlowPropertyControls = defaultPropertyControls;
  /** Icon definitions, keyed by the names the schema's definitions use. */
  icons: Readonly<Record<string, IconDefinition>> = {};
  /**
   * What paints edges, the connection line and the marquee: the built-in SVG renderer or another
   * implementation of the renderer contract.
   */
  renderer: 'svg' | FlowRenderer = 'svg';
  /**
   * How edges are routed: obstacle-aware routing for orthogonal edges only, for every edge, for
   * none, or a router of your own.
   */
  router: 'auto' | 'orthogonal' | 'none' | FlowRouter = 'auto';
  /** Replaces the built-in layered layout used by `layout()` and automatic layout. */
  layoutEngine: FlowLayoutEngine | undefined;
  /**
   * Lays the graph out automatically after every change, in a direction or the one that fits best;
   * dragged nodes are pinned where they drop.
   */
  autoLayout: FlowAutoLayout = 'none';
  /**
   * Final check of a connection after the schema rules; return false, or a message, to refuse it.
   */
  isValidConnection: FlowConnectionPredicate | undefined;
  /**
   * Hooks that run inside the engine for every change, undo and redo included: rewrite or veto
   * changes before they apply, observe them after.
   */
  middleware: readonly FlowMiddleware[] = [];
  /** Content of the toolbar over a selected node; `false` hides the toolbar. */
  nodeToolbar: FlowNodeToolbarTemplate | false | undefined;
  /** Items of the context menu for a node, an edge or the pane; `false` removes the menu. */
  contextMenu: FlowContextMenuTemplate | false | undefined;
  /** Builds a node's accessible name; by default its label, type, run status and selection. */
  getNodeAriaLabel:
    | ((
        node: FlowNode,
        definition: ReturnType<FlowModel['definitionOf']>,
        status: FlowNodeRunState | undefined,
      ) => string)
    | undefined;
  /** Builds an edge's accessible name; by default the nodes it connects and its label. */
  getEdgeAriaLabel: ((edge: FlowEdge) => string) | undefined;
  /** A run snapshot, or a trace of run events played through the built-in stepper. */
  run: FlowRun | FlowTrace | null = null;
  /** Snaps dragged nodes to the grid. */
  snap = false;
  /** Grid spacing in flow units, for snapping, nudging and the background pattern. */
  snapGrid = 16;
  /** Smallest zoom factor. */
  minZoom = 0.1;
  /** Largest zoom factor. */
  maxZoom = 4;
  /** Zoom below which nodes show a compact body. The default of zero keeps full detail at every zoom. */
  detailZoom = 0;
  /** Renders only the nodes and edges in view; turn it off to keep every element in the page. */
  virtualize = true;
  /** Fits the graph into view on first render. */
  fitView = false;
  /** Padding in pixels around the graph when fitting it into view. */
  fitPadding = 48;
  /** The pattern behind the graph, drawn at the grid spacing. */
  background: FlowBackground = 'dots';
  /**
   * What a plain mouse wheel does over the canvas: pan, zoom, or nothing so the page scrolls; a
   * pinch always zooms.
   */
  wheel: FlowWheelPolicy = 'pan';
  /**
   * Leaves plain wheel and one-finger gestures to the page, for a flow embedded in a scrolling
   * document.
   */
  cooperativeGestures = false;
  /** Distance in pixels within which a dragged connection snaps to a port. */
  connectionRadius = 20;
  /** Connects outputs to inputs only, or any two ports. */
  connectionMode: 'strict' | 'loose' = 'strict';
  /** Lets a click on one port and then another connect them, as an alternative to dragging. */
  connectOnClick = true;
  /** Whether the marquee selects the nodes it touches or only those it encloses. */
  selectionMode: FlowSelectionMode = 'partial';
  /** Scales the nodes, ports, edges, grid, panels and the minimum height together. */
  size: 'sm' | 'default' | 'lg' = 'default';
  /** Accessible name of the canvas; a surrounding Field supplies it otherwise. */
  label = '';
  /** Locale used to format the numbers in node and inspector fields. */
  locale = '';
  /** Replaces built-in texts and accessible names for localization. */
  strings: Partial<FlowStrings> = {};
  /** Shows each port's label beside it. */
  showPortLabels = false;
  /** Keeps ports visible in `mode="view"` (they hide there by default). */
  showPorts = false;
  /**
   * When the inspector panel shows: opened from a node by a double press, its toolbar or its menu;
   * only through the open state; or never.
   */
  inspector: FlowInspectorPolicy = 'auto';
  /** Whether inspector edits apply as they happen, or wait for its Save button. */
  inspectorCommit: 'live' | 'explicit' = 'live';
  /** Built-in controls; `layout`, `undo`, `redo` and `run` opt in. */
  controls: readonly FlowControlAction[] = DEFAULT_CONTROLS;
  /** Zoom levels the zoom field's menu offers (1 is 100%). */
  zoomPresets: readonly number[] = DEFAULT_ZOOM_PRESETS;
  /** Where the built-in controls bar sits over the canvas. */
  controlsPosition: FlowPanelPosition = 'bottom-start';
  /** Lays the built-in controls bar out in a column or a row. */
  controlsOrientation: 'vertical' | 'horizontal' = 'vertical';
  /** Shows an overview of the whole graph that pans and zooms the view. */
  minimap = false;
  /** Where the minimap sits over the canvas. */
  minimapPosition: FlowPanelPosition = 'bottom-end';
  /** The node library: a sidebar at the inline start, a menu over the widget, or none. */
  palette: FlowPaletteLayout = 'none';
  /** Opens the node library on first render, for an uncontrolled library. */
  defaultPaletteOpen: boolean | undefined;
  /** Where the floating "+" that opens the library sits; `none` leaves opening to the API. */
  paletteTrigger: FlowPanelPosition | 'none' = 'top-start';
  /** User deletions that remove nodes ask first, in a dialog over the blurred widget. */
  confirmDelete = false;
  /**
   * Run requests (opt-in): the node toolbar's Run, the context menu's run items, Mod+Enter and
   * the `execute` control dispatch `tp-run-request`. The widget never executes anything.
   */
  runnable = false;
  /** Shows the document's validation issues (opt-in): it validates after load and each change. */
  validate = false;
  /** Further problems to show (a backend's lint), merged with the validation issues. */
  issues: readonly FlowIssue[] = [];
  /** The lock control: editing refused while locked (pan, zoom and selection stay). */
  locked = false;
  /**
   * Called synchronously with each `tp-value-change` proposal, before listeners; a controlled owner
   * writes `value` back here to accept it.
   */
  onValueChange: ((event: TpValueChangeEvent<FlowDocument>) => void) | undefined;
  /** Called with each settled document, once per gesture, connection, key or field commit. */
  onValueCommitted:
    ((value: FlowDocument, previous: FlowDocument, reason: ChangeReason) => void) | undefined;
  /**
   * Called synchronously with each `tp-path-change` proposal, before listeners; a controlled owner
   * writes `path` back here to accept it.
   */
  onPathChange: ((event: TpValueChangeEvent<readonly string[]>) => void) | undefined;

  // ---- internals -------------------------------------------------------------------------------

  /** A unique id of this flow, prefixed on the ids its rendering creates. */
  readonly flowId = createId('tp-flow');
  readonly #model: FlowModel;
  /** The read surface of the current scope: every read goes through it, writes go to the model. */
  readonly #view: FlowScopeView;
  readonly #scopes: FlowScopeController;
  /** The pending first fit of an entered scope, run by the frame loop. */
  #scopeFit: { reason: ChangeReason; until: number } | undefined;
  /** Group membership tracking of the node drag in progress. */
  #groupDrag: GroupDragTracker | undefined;
  /** The group marked as the drop target of the drag in progress. */
  #dropTarget: string | undefined;
  /** The canvas top before a render that shows or hides the header (viewport compensation). */
  #canvasTopBefore: number | undefined;
  /** At the resize start of a group: its members, frame and terminals. */
  #groupResize: FlowGroupResizeSnapshot | undefined;
  /** The routing planner reads another graph (scope or collapse change): rebuilt next frame. */
  #routerStale = false;
  /** Run states of edge segments, from the run's leaf-to-leaf edges (nested documents). */
  #runSegments: { run: FlowRun; states: Map<string, FlowEdgeRunState> } | undefined;
  /** Leaf members of each group, for the status a collapsed group shows. */
  #runGroups:
    { document: FlowDocument; groups: ReadonlyMap<string, readonly string[]> } | undefined;
  /** The aggregate states collapsed groups show, kept while their status is unchanged. */
  readonly #groupStatus = new Map<string, FlowNodeRunState>();
  readonly #lane: DocumentLane;
  readonly #viewportState: ControllableState<FlowViewport>;
  readonly #selectionState: ControllableState<FlowSelection>;
  readonly #toolState: ControllableState<FlowTool>;
  readonly #modeState: ControllableState<FlowMode>;
  readonly #inspectorState: ControllableState<boolean>;
  readonly #paletteState: ControllableState<boolean>;
  #providedPaletteOpen: boolean | undefined;
  readonly #viewportOwner: ViewportOwner;
  readonly #nodeLayer: NodeLayer;
  readonly #edgeLayer: EdgeLayer;
  readonly #adoption: LightDomAdoption;
  readonly #announcer: LiveAnnouncer;
  #renderer: FlowRenderer = new SvgFlowRenderer();
  #rendererInstance: 'svg' | FlowRenderer = 'svg';
  #scheduler: Scheduler | undefined;
  #scope: CleanupScope | undefined;
  #frame: (() => void) | undefined;
  #createCap = CREATE_PER_FRAME_MAX;
  #movedAt = Number.NEGATIVE_INFINITY;
  #settleTimer: (() => void) | undefined;
  #createdLastFrame = 0;
  #lastFrameAt = 0;
  #size: FlowSize = { width: 0, height: 0 };
  #fitted = false;
  #userPanned = false;
  /** Inside a viewport lane proposal: the update it requests is a frame tick the root skips. */
  #viewportTick = false;
  /** Anything but a viewport tick asked for an update: the root renders. */
  #renderRequested = false;
  #resolvedStrings: FlowStrings = DEFAULT_STRINGS;
  #focusedNode: string | undefined;
  #hoveredEdge: string | undefined;
  /** The edge whose focus proxy holds DOM focus (keyboard Delete and E cycling start there). */
  #focusedEdge: string | undefined;
  /** The same edge while its proxy shows keyboard focus: the only one drawn as focused. */
  #focusVisibleEdge: string | undefined;
  /** A user deletion waiting for the confirmation dialog, and what follows once it is done. */
  #pendingDeletion:
    | {
        ids: { nodes: readonly string[]; edges: readonly string[] };
        reason: ChangeReason;
        focusAfter?: string;
      }
    | undefined;
  /** The node that takes focus after a confirmed deletion closes the dialog. */
  #deletedFocus: string | undefined;
  /** A definition armed by a click in the library: the next press on the pane places it. */
  #placing: { type: string } | undefined;
  /** A drag from the menu: the menu turns see-through and the root takes the drop. */
  #menuDrag = false;
  /** The node an insertion from the menu added: the menu's close focuses it, not the trigger. */
  #menuInserted: string | undefined;
  /** The menu Dialog whose content width the widget composed. */
  #composedMenu: TpDialog | undefined;
  /** The confirmation's title, fixed when it opens so the exit motion keeps it. */
  #deleteTitle = '';
  /** The node the inspector shows; kept while the panel slides out after closing. */
  #inspectorNode: FlowNode | undefined;
  /** The inspected node last kept clear of the panel (one reveal per node while open). */
  #revealedInspectorNode: string | undefined;
  /** Reveals start after the first update: an inspector open from the start keeps that view. */
  #revealArmed = false;
  #portStates = new Map<string, Record<string, FlowPortState>>();
  #composed = new WeakSet<HTMLElement>();
  #composition: unknown;
  #unsubscribeModel: (() => void) | undefined;
  #pendingPaths = new Map<string, FlowEdgePath>();
  #planner: FlowRoutingPlanner | undefined;
  #unsubscribePlanner: (() => void) | undefined;
  #arbiter: FlowPointerArbiter | undefined;
  #keys: KeyBindingOwner | undefined;
  #contextSubject: FlowContextSubject | undefined;
  #player: FlowRunPlayer | undefined;
  #unsubscribePlayer: (() => void) | undefined;
  #runState: FlowRun | undefined;
  /** Node statuses already announced: each change is announced once, a new run silently. */
  readonly #announced = new Map<string, FlowNodeRunStatus>();
  #runControl: { key: string; state: FlowRunControlState } | undefined;
  #problems: readonly FlowIssue[] = [];
  #problemsKey = '[]';
  readonly #nodeIssues = new Map<string, FlowIssue[]>();
  readonly #edgeIssues = new Map<string, FlowIssue['severity']>();
  #validationQueued = false;
  #headerShown = false;
  #pendingInsert: { at: FlowPoint; source?: ConnectionStartInfo } | undefined;
  #resize:
    | {
        id: string;
        start: FlowRect;
        min: FlowSize;
        max: FlowSize | undefined;
        transaction: FlowTransaction;
      }
    | undefined;
  #waypointTransaction: FlowTransaction | undefined;
  /** After a waypoint is deleted: the waypoint to select next (-1 returns focus to the edge). */
  #refocusWaypoint: { edgeId: string; index: number } | undefined;
  #segment: { waypoints: FlowPoint[]; a: FlowPoint; b: FlowPoint } | undefined;
  #reconnectSession: ConnectionSession | undefined;
  readonly #viewportTicks = new Set<() => void>();

  constructor() {
    super();
    this.#model = new FlowModel({ history: {} });
    this.#view = new FlowScopeView(this.#model);
    this.#scopes = new FlowScopeController({
      host: this,
      model: this.#model,
      view: this.#view,
      strings: () => this.#resolvedStrings,
      nodeLabel: (id) => this.#nodeLabel(id),
      announce: (message) => this.#announcer.announce(message),
      readControlledPath: () => this.#providedPath,
      readDefaultPath: () => this.defaultPath,
      onPathChange: (event) => this.onPathChange?.(event),
      diagnose: (message) => this.diagnose('flow-path', message),
      scopeChanged: () => this.#scopeChanged(),
      select: (ids, reason) =>
        this.#selectionState.set({ nodes: [...ids], edges: [] }, reason, undefined, {
          metadata: { surface: 'api' },
        }),
      viewport: () => this.viewport,
      moveTo: (viewport, reason) =>
        void this.#viewportOwner.animateTo(this.#clamp(viewport), reason),
      fitScope: (reason) => {
        // The first fit waits for the terminals' measurement (their size places them), at most
        // SCOPE_FIT_WINDOW; the frame loop runs it once.
        this.#scopeFit = { reason, until: performance.now() + SCOPE_FIT_WINDOW };
        this.#schedule();
      },
      focusNode: (id) => void this.focusNode(id, { reveal: false }),
      focusCanvas: () => this.#canvas?.focus({ preventScroll: true }),
      rtl: () => getComputedStyle(this).direction === 'rtl',
    });
    this.#lane = new DocumentLane({
      host: this,
      model: this.#model,
      readControlledValue: () => this.#providedValue,
      readDefaultValue: () => this.defaultValue,
      hasDefaultValue: () => this.defaultValue !== undefined,
      onChange: (event) => this.onValueChange?.(event),
      onCommitted: (value, previous, reason) => this.#committed(value, previous, reason),
      diagnostic: (message) => this.diagnose('flow-state', message),
    });
    this.#viewportState = new ControllableState<FlowViewport>({
      host: this,
      initialValue: IDENTITY,
      readControlledValue: () => this.#providedViewport,
      readDefaultValue: () => this.defaultViewport,
      hasDefaultValue: () => this.defaultViewport !== undefined,
      equals: viewportsEqual,
      eventFactory: (value, previous, reason, sourceEvent, options) =>
        new TpValueChangeEvent(value, previous, reason, sourceEvent, options, 'tp-viewport-change'),
      onCommit: () => this.#viewportCommitted(),
    });
    this.#selectionState = new ControllableState<FlowSelection>({
      host: this,
      initialValue: EMPTY_SELECTION,
      readControlledValue: () => this.#providedSelection,
      readDefaultValue: () => this.defaultSelection,
      hasDefaultValue: () => this.defaultSelection !== undefined,
      equals: selectionsEqual,
      eventFactory: (value, previous, reason, sourceEvent, options) =>
        new TpValueChangeEvent(
          value,
          previous,
          reason,
          sourceEvent,
          options,
          'tp-selection-change',
        ),
      onCommit: (value, previous, reason) => {
        this.#nodeLayer.rebind(new Set([...previous.nodes, ...value.nodes]));
        this.#edgeLayer.invalidate();
        this.#selectionChanged(value, reason);
        this.#releaseNodeFocus(value);
        this.#schedule();
      },
    });
    this.#toolState = new ControllableState<FlowTool>({
      host: this,
      initialValue: 'select',
      readControlledValue: () => this.#providedTool,
      readDefaultValue: () => this.defaultTool,
      hasDefaultValue: () => this.defaultTool !== undefined,
      eventFactory: (value, previous, reason, sourceEvent, options) =>
        new TpValueChangeEvent(value, previous, reason, sourceEvent, options, 'tp-tool-change'),
    });
    this.#modeState = new ControllableState<FlowMode>({
      host: this,
      initialValue: 'design',
      readControlledValue: () => this.#providedMode,
      readDefaultValue: () => this.defaultMode,
      hasDefaultValue: () => this.defaultMode !== undefined,
      eventFactory: (value, previous, reason, sourceEvent, options) =>
        new TpValueChangeEvent(value, previous, reason, sourceEvent, options, 'tp-mode-change'),
    });
    this.#inspectorState = new ControllableState<boolean>({
      host: this,
      initialValue: false,
      readControlledValue: () => this.#providedInspectorOpen,
      readDefaultValue: () => this.defaultInspectorOpen,
      hasDefaultValue: () => this.defaultInspectorOpen !== undefined,
      eventFactory: (value, previous, reason, sourceEvent, options) =>
        new TpValueChangeEvent(
          value,
          previous,
          reason,
          sourceEvent,
          { ...options, metadata: { ...options?.metadata, surface: 'inspector' } },
          'tp-open-change',
        ),
      onCommit: () => this.requestUpdate(),
    });
    this.#paletteState = new ControllableState<boolean>({
      host: this,
      initialValue: false,
      readControlledValue: () => this.#providedPaletteOpen,
      readDefaultValue: () => this.defaultPaletteOpen,
      hasDefaultValue: () => this.defaultPaletteOpen !== undefined,
      eventFactory: (value, previous, reason, sourceEvent, options) =>
        new TpValueChangeEvent(
          value,
          previous,
          reason,
          sourceEvent,
          { ...options, metadata: { ...options?.metadata, surface: 'palette' } },
          'tp-open-change',
        ),
      onCommit: (open) => {
        if (!open) this.#pendingInsert = undefined;
        else this.#menuInserted = undefined;
        this.requestUpdate();
      },
    });
    this.#viewportOwner = new ViewportOwner({
      pane: () => this.#pane,
      wheelTarget: () => this.#canvas,
      transformTarget: () => this.#viewportElement,
      viewport: () => this.#viewportState.value,
      size: () => this.#size,
      limits: () => ({ minZoom: this.minZoom, maxZoom: this.maxZoom }),
      policy: () => this.#panPolicy(),
      filter: (event) => this.#panFilter(event),
      propose: (viewport, reason, sourceEvent, animated) =>
        this.#proposeViewport(viewport, reason, sourceEvent, animated),
      beforeTransform: (viewport) => this.#syncNodeToolbar(viewport),
      onFrame: () => this.#viewportFrame(),
      onGestureStart: (reason) => {
        this.#userPanned = true;
        this.#scopeFit = undefined;
        // The grabbing cursor belongs to a pointer drag, not wheel zoom.
        if (reason === 'drag') this.#pane?.toggleAttribute('data-panning', true);
      },
      onGestureEnd: (reason) => {
        if (reason === 'drag') this.#pane?.toggleAttribute('data-panning', false);
      },
      reducedMotion: () => this.#reducedMotion(),
    });
    this.#nodeLayer = new NodeLayer({
      model: () => this.#view,
      container: () => this.#nodesContainer,
      slot: () => this.#nodeSlot,
      authored: () => this.#adoption.nodes,
      createHost: () => this.ownerDocument.createElement('tp-flow-node') as TpFlowNode,
      bind: (host, node) => this.#bindNode(host, node),
      zoom: () => this.#viewportState.value.zoom,
      lod: () => this.lod,
      onMeasured: (id, size, ports) => this.#measured(id, size, ports),
      onHostAdded: (host) => this.#hostAdded(host),
    });
    this.#edgeLayer = new EdgeLayer({
      model: () => this.#view,
      flowId: this.flowId,
      rendererHost: () => this.#rendererHost(),
      renderer: () => this.#renderer,
      labels: () => this.#labelsContainer,
      proxies: () => this.#proxiesContainer,
      createLabel: () => this.ownerDocument.createElement('tp-flow-edge-label') as TpFlowEdgeLabel,
      strings: () => this.#resolvedStrings,
      edgeTemplates: () => this.edgeTemplates,
      route: (edge) => this.#pendingPaths.get(edge.id),
      selected: () => new Set(this.#selectionState.value.edges),
      hovered: () => this.#hoveredEdge,
      focused: () => this.#focusVisibleEdge,
      runEdge: (id) => this.#runEdge(id),
      issueEdge: (id) => this.#edgeIssues.get(id),
      interactive: () => !this.effectiveDisabled,
      addable: () => this.palette !== 'none' && this.editable,
      nodeLabel: (id) => this.#nodeLabel(id),
      edgeAriaLabel: (edge) =>
        this.getEdgeAriaLabel?.(edge) ??
        EdgeLayer.ariaLabel(edge, this.#resolvedStrings, (id) => this.#nodeLabel(id)),
      viewport: () => this.#viewportState.value,
    });
    this.#adoption = new LightDomAdoption({
      host: this,
      model: () => this.#model,
      adopt: (changes) => this.#adoptChanges(changes),
      conflict: (id) =>
        this.diagnose(
          'flow-adoption-conflict',
          `Duplicate node or edge id "${id}" in the authored children.`,
        ),
      onChanged: () => {
        this.assignPanels();
        // Authored control bars take the current state as soon as they are slotted.
        this.#syncAuthoredControlBars();
        // The header shows only while one of its slots has content.
        if (this.#hasHeader() !== this.#headerShown) this.requestUpdate();
        this.#schedule();
      },
    });
    this.#announcer = new LiveAnnouncer({
      root: () => (this.renderRoot instanceof ShadowRoot ? this.renderRoot : this),
    });
    // Events of authored light-DOM content pass unchanged (uwg-fl-req-evt-3): seen from the
    // shadow root, their target stays in the light DOM.
    const authored = (_event: Event, origin: Node) => origin.getRootNode() !== this.renderRoot;
    // Content rendered directly in the shadow root stops on the way in.
    containNestedEvents(this, {
      types: NESTED_EVENT_TYPES,
      on: 'host',
      passes: authored,
      contained: (event, origin) => this.#nestedContained(event, origin),
    });
    // A constituent rendered there (the node library, the inspector, a pooled node) handles the
    // events of its own shadow root first; they stop at this shadow root, retargeted to it.
    containNestedEvents(this, { types: NESTED_EVENT_TYPES, on: 'root', passes: authored });
    // Internal constituent events are not composed: authored (light-DOM) hosts reach the
    // element, pooled hosts reach the shadow root. Listen on both.
    this.#listenInternal(this);
  }

  #listenInternal(target: EventTarget): void {
    target.addEventListener(NODE_PROPERTY, this.#nodeProperty as EventListener);
    target.addEventListener(NODE_PORTS_MOVED, this.#nodePortsMoved as EventListener);
    target.addEventListener(LABEL_PRESS, this.#labelPress as EventListener);
    target.addEventListener(LABEL_ADD, this.#labelAdd as EventListener);
    target.addEventListener(PORT_ACTIVATE, this.#portActivate as EventListener);
    target.addEventListener(CONTROL_ACTION, this.#controlAction as EventListener);
    target.addEventListener(TOOL_REQUEST, this.#toolRequest as EventListener);
    target.addEventListener(RUN_ACTION, this.#runAction as EventListener);
    target.addEventListener(EXECUTE_REQUEST, this.#executeRequest as EventListener);
    target.addEventListener(ZOOM_REQUEST, this.#zoomRequest as EventListener);
    target.addEventListener(MINIMAP_STEP, this.#minimapStep as EventListener);
    target.addEventListener(MINIMAP_PAN, this.#minimapPan as EventListener);
    target.addEventListener(PALETTE_INSERT, this.#paletteInsert as EventListener);
    target.addEventListener(PALETTE_CLOSE, this.#paletteClose as EventListener);
    target.addEventListener(PALETTE_DRAG_START, this.#paletteDragStart as EventListener);
    target.addEventListener(PALETTE_DRAG_END, this.#paletteDragEnd as EventListener);
    target.addEventListener(INSPECTOR_CHANGE, this.#inspectorChange as EventListener);
    target.addEventListener(INSPECTOR_COMMIT, this.#inspectorCommit as EventListener);
    target.addEventListener(INSPECTOR_FOCUS_EDGE, this.#inspectorFocusEdge as EventListener);
    target.addEventListener(INSPECTOR_CLOSE, this.#inspectorClose as EventListener);
    target.addEventListener(INSPECTOR_PRESENCE, this.#inspectorPresence as EventListener);
    target.addEventListener(NODE_RESIZE, this.#nodeResize as EventListener);
    target.addEventListener(EDGE_WAYPOINT, this.#edgeWaypoint as EventListener);
    target.addEventListener(EDGE_WAYPOINT_REMOVE, this.#edgeWaypointRemove as EventListener);
    target.addEventListener(EDGE_SEGMENT, this.#edgeSegment as EventListener);
    target.addEventListener(EDGE_RECONNECT, this.#edgeReconnect as EventListener);
    target.addEventListener(EDGE_RECONNECT_KEY, this.#edgeReconnectKey as EventListener);
    target.addEventListener(GROUP_TOGGLE, this.#groupToggle as EventListener);
    target.addEventListener(TERMINAL_ADD_PORT, this.#terminalAddPort as EventListener);
    target.addEventListener(INSPECTOR_GROUP_LABEL, this.#inspectorGroupLabel as EventListener);
    target.addEventListener(
      INSPECTOR_GROUP_COLLAPSED,
      this.#inspectorGroupCollapsed as EventListener,
    );
    target.addEventListener(INSPECTOR_PORT_ADD, this.#inspectorPortAdd as EventListener);
    target.addEventListener(INSPECTOR_PORT_UPDATE, this.#inspectorPortUpdate as EventListener);
    target.addEventListener(INSPECTOR_PORT_REMOVE, this.#inspectorPortRemove as EventListener);
  }
  #internalRoot: EventTarget | undefined;

  // ---- lane accessors --------------------------------------------------------------------------

  override get value(): FlowDocument {
    return this.#lane.state.value;
  }

  override set value(next: FlowDocument | string | undefined) {
    const previous = this.value;
    const document = typeof next === 'string' ? documentConverter.fromAttribute(next) : next;
    if (typeof next === 'string' && !document)
      this.diagnose('flow-state', 'The value is not a flow document; the empty document is used.');
    // Assigning `value` makes the lane controlled (the owner writes back); programmatic loads
    // use `load()`/`setValue()` and `defaultValue` seeds an uncontrolled instance.
    this.#providedValue = document ?? (typeof next === 'string' ? EMPTY_DOCUMENT : undefined);
    if (this.hasUpdated) this.#lane.sync();
    this.requestUpdate('value', previous);
  }

  /** The pan and zoom of the canvas, `x y zoom` as an attribute. */
  get viewport(): FlowViewport {
    return this.#viewportState.value;
  }

  set viewport(next: FlowViewport | string | undefined) {
    const previous = this.viewport;
    const viewport = typeof next === 'string' ? parseViewport(next) : next;
    if (!this.hasUpdated || this.#viewportState.controlled) {
      this.#providedViewport = viewport;
      if (this.hasUpdated) this.#viewportState.sync();
    } else if (viewport) this.#proposeViewport(this.#clamp(viewport), 'programmatic', null, false);
    this.requestUpdate('viewport', previous);
  }

  /** The selected nodes and edges, JSON as an attribute; never written into the document. */
  get selection(): FlowSelection {
    return this.#selectionState.value;
  }

  set selection(next: FlowSelection | string | undefined) {
    const previous = this.selection;
    const selection = typeof next === 'string' ? parseSelection(next) : next;
    if (!this.hasUpdated || this.#selectionState.controlled) {
      this.#providedSelection = selection;
      if (this.hasUpdated) this.#selectionState.sync();
    } else if (selection)
      this.#selectionState.set(this.#normalizeSelection(selection), 'programmatic');
    this.requestUpdate('selection', previous);
  }

  /**
   * The pointer tool: select, where a drag on the pane draws a marquee, or pan.
   * @default 'select'
   */
  get tool(): FlowTool {
    return this.#toolState.value;
  }

  set tool(next: FlowTool | undefined) {
    const previous = this.tool;
    if (!this.hasUpdated || this.#toolState.controlled) {
      this.#providedTool = next;
      if (this.hasUpdated) this.#toolState.sync();
    } else if (next) this.#toolState.set(next, 'programmatic');
    this.requestUpdate('tool', previous);
  }

  /**
   * Design for editing, or view for reading and monitoring with editing off.
   * @default 'design'
   */
  get mode(): FlowMode {
    return this.#modeState.value;
  }

  set mode(next: FlowMode | undefined) {
    const previous = this.mode;
    if (!this.hasUpdated || this.#modeState.controlled) {
      this.#providedMode = next;
      if (this.hasUpdated) this.#modeState.sync();
    } else if (next) this.#modeState.set(next, 'programmatic');
    this.requestUpdate('mode', previous);
  }

  /** Whether the node library shows. */
  get paletteOpen(): boolean {
    return this.#paletteState.value;
  }

  set paletteOpen(next: boolean | undefined) {
    const previous = this.paletteOpen;
    if (!this.hasUpdated || this.#paletteState.controlled) {
      this.#providedPaletteOpen = next;
      if (this.hasUpdated) this.#paletteState.sync();
    } else if (next !== undefined) this.#paletteState.set(next, 'programmatic');
    this.requestUpdate('paletteOpen', previous);
  }

  /** Whether the inspector panel shows. */
  get inspectorOpen(): boolean {
    return this.#inspectorState.value;
  }

  set inspectorOpen(next: boolean | undefined) {
    const previous = this.inspectorOpen;
    if (!this.hasUpdated || this.#inspectorState.controlled) {
      this.#providedInspectorOpen = next;
      if (this.hasUpdated) this.#inspectorState.sync();
    } else if (next !== undefined) this.#inspectorState.set(next, 'programmatic');
    this.requestUpdate('inspectorOpen', previous);
  }

  /**
   * The group whose inside the canvas shows, as the path of group ids from the root (`[]` is the
   * root); a JSON array as an attribute. Assigning it makes the path controlled.
   */
  get path(): readonly string[] {
    return this.#scopes.path;
  }

  set path(next: readonly string[] | string | undefined) {
    const previous = this.path;
    const path = typeof next === 'string' ? parseFlowPath(next) : next;
    this.#providedPath = path;
    if (this.hasUpdated) this.#scopes.state.sync();
    this.requestUpdate('path', previous);
  }

  // ---- read-only API ---------------------------------------------------------------------------

  /**
   * The live engine model, for queries such as incomers, outgoers or cycles; change the graph
   * through the widget's methods.
   */
  get model(): FlowModel {
    return this.#model;
  }

  /** The nodes of the current document. */
  get nodes(): readonly FlowNode[] {
    return this.#model.nodes;
  }

  /** The edges of the current document. */
  get edges(): readonly FlowEdge[] {
    return this.#model.edges;
  }

  /** Whether the document is owned by the application through `value`. */
  get controlled(): boolean {
    return this.#lane.state.controlled;
  }

  /** Whether the history has a step to undo. */
  get canUndo(): boolean {
    return this.#model.history.canUndo;
  }

  /** Whether the history has a step to redo. */
  get canRedo(): boolean {
    return this.#model.history.canRedo;
  }

  /** The node that holds or last held keyboard focus. */
  get focusedNodeId(): string | undefined {
    return this.#focusedNode;
  }

  /** The nodes currently rendered: those in view plus a margin. */
  get visibleNodeIds(): readonly string[] {
    return [...this.#nodeLayer.visibleIds];
  }

  /** The edges currently rendered. */
  get visibleEdgeIds(): readonly string[] {
    return [...this.#edgeLayer.rendered.keys()];
  }

  /** What the active renderer supports, such as painting edge focus itself. */
  get rendererCapabilities() {
    return this.#renderer.capabilities;
  }

  /** Whether nodes are being dragged. */
  get dragging(): boolean {
    return this.#arbiter?.dragging ?? false;
  }

  /** Whether a connection is being drawn. */
  get connecting(): boolean {
    return this.#arbiter?.connection !== undefined;
  }

  /** Whether a marquee selection is being drawn. */
  get selecting(): boolean {
    return this.#arbiter?.selecting ?? false;
  }

  /** Whether the graph accepts edits: design mode, not read-only, disabled or locked. */
  get editable(): boolean {
    return this.mode === 'design' && !this.readOnly && !this.effectiveDisabled && !this.locked;
  }

  /** The level of detail nodes render at, low below `detailZoom`. */
  get lod(): FlowLod {
    return this.viewport.zoom < this.detailZoom ? 'low' : 'high';
  }

  /** The canvas box in screen pixels. */
  get canvasSize(): FlowSize {
    return this.#size;
  }

  /**
   * The layer that renders the node hosts in view; used by the widget's own parts.
   * @internal
   */
  get nodeLayer(): NodeLayer {
    return this.#nodeLayer;
  }

  /**
   * The layer that resolves the edges in view and hands them to the renderer; used by the widget's
   * own parts.
   * @internal
   */
  get edgeLayer(): EdgeLayer {
    return this.#edgeLayer;
  }

  /**
   * The live region that announces moves, connections and run changes; used by the widget's own
   * parts.
   * @internal
   */
  get announcer(): LiveAnnouncer {
    return this.#announcer;
  }

  /** The built-in strings with `strings` applied. */
  get resolvedStrings(): FlowStrings {
    return this.#resolvedStrings;
  }

  /**
   * The controller that pans, zooms and animates the canvas; used by the widget's own parts.
   * @internal
   */
  get viewportOwner(): ViewportOwner {
    return this.#viewportOwner;
  }

  /**
   * The controller of the document's proposals, commits and rollbacks; used by the widget's own
   * parts.
   * @internal
   */
  get lane(): DocumentLane {
    return this.#lane;
  }

  // ---- methods ---------------------------------------------------------------------------------

  /**
   * Replaces the document from an object or JSON text as one proposal; returns whether it was
   * accepted.
   */
  setValue(
    document: FlowDocument | string,
    reason: ChangeReason = 'programmatic',
    sourceEvent?: Event,
  ): boolean {
    const parsed = this.#coerceDocument(document);
    if (!parsed) {
      this.diagnose('flow-state', 'The value is not a flow document.');
      return false;
    }
    return this.#lane.load(parsed, reason, sourceEvent);
  }

  /** Lenient parse of a JSON string or object: missing arrays become empty, issues are diagnosed. */
  #coerceDocument(document: unknown): FlowDocument | undefined {
    try {
      const { document: parsed, issues } = parseFlowDocument(document);
      for (const issue of issues.slice(0, 3)) this.diagnose('flow-state', issue.message);
      return parsed;
    } catch {
      return undefined;
    }
  }

  /** Replaces the document programmatically; returns whether it was accepted. */
  load(document: FlowDocument | string): boolean {
    return this.setValue(document, 'programmatic');
  }

  /**
   * The canonical document, without runtime state, with the current viewport unless `viewport` is
   * false and the selection flags when `selection` is true.
   */
  toJSON(options: { selection?: boolean; viewport?: boolean } = {}): FlowDocument {
    const serialized = serializeFlowDocument(this.#model.document, {
      selection: options.selection ?? false,
      viewport: false,
    });
    if (options.viewport !== false) serialized.viewport = { ...this.viewport };
    return serialized;
  }

  /**
   * Proposes a list of fine-grained changes on the document lane; follow with `commit()` to settle
   * them.
   */
  propose(
    changes: readonly FlowChange[],
    reason: ChangeReason = 'imperative-action',
    metadata: Partial<FlowChangeMetadata> = {},
    sourceEvent?: Event,
  ) {
    return this.#lane.propose(changes, {
      reason,
      ...(sourceEvent ? { sourceEvent } : {}),
      metadata,
    });
  }

  /** Settles the proposed changes as one history entry and one `tp-value-commit`. */
  commit(
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
    metadata?: Partial<FlowChangeMetadata>,
  ): boolean {
    return this.#lane.commit(reason, sourceEvent, metadata);
  }

  /** Adds nodes, creating ids where missing; returns the ids, or none when refused. */
  addNodes(
    nodes: readonly (Omit<FlowNode, 'id'> & { id?: string })[],
    reason: ChangeReason = 'imperative-action',
  ): string[] {
    const ids: string[] = [];
    const changes: FlowChange[] = nodes.map((input) => {
      const id = input.id ?? createId('tp-flow-node');
      ids.push(id);
      return { type: 'node-add', node: { ...input, id } as FlowNode };
    });
    const result = this.propose(changes, reason, { surface: 'api' });
    if (result.applied) this.commit(reason);
    return result.applied ? ids : [];
  }

  /** Adds edges, creating ids where missing; returns the ids, or none when refused. */
  addEdges(
    edges: readonly (Omit<FlowEdge, 'id'> & { id?: string })[],
    reason: ChangeReason = 'imperative-action',
  ): string[] {
    const ids: string[] = [];
    const changes: FlowChange[] = edges.map((input) => {
      const id = input.id ?? createId('tp-flow-edge');
      ids.push(id);
      return { type: 'edge-add', edge: { ...input, id } as FlowEdge };
    });
    const result = this.propose(changes, reason, { surface: 'api' });
    if (result.applied) this.commit(reason);
    return result.applied ? ids : [];
  }

  /** Changes a node's position, data or other fields; returns whether it was accepted. */
  updateNode(
    id: string,
    patch: Extract<FlowChange, { type: 'node-update' }>['patch'] & {
      position?: FlowPoint;
      data?: Record<string, unknown>;
    },
    reason: ChangeReason = 'imperative-action',
  ): boolean {
    const { position, data, ...rest } = patch;
    const changes: FlowChange[] = [];
    if (position) changes.push({ type: 'node-position', id, position });
    if (data) changes.push({ type: 'node-data', id, data });
    if (Object.keys(rest).length) changes.push({ type: 'node-update', id, patch: rest });
    const result = this.propose(changes, reason, { surface: 'api', nodeId: id });
    if (result.applied) this.commit(reason);
    return result.applied;
  }

  /** Merges values into a node's data; returns whether it was accepted. */
  updateNodeData(
    id: string,
    data: Record<string, unknown>,
    reason: ChangeReason = 'imperative-action',
  ): boolean {
    const node = this.#model.getNode(id);
    if (!node) return false;
    const result = this.propose(
      [{ type: 'node-data', id, data: { ...node.data, ...data } }],
      reason,
      { surface: 'api', nodeId: id },
    );
    if (result.applied) this.commit(reason);
    return result.applied;
  }

  /** Changes an edge's fields; returns whether it was accepted. */
  updateEdge(
    id: string,
    patch: Extract<FlowChange, { type: 'edge-update' }>['patch'],
    reason: ChangeReason = 'imperative-action',
  ): boolean {
    const result = this.propose([{ type: 'edge-update', id, patch }], reason, {
      surface: 'api',
      edgeId: id,
    });
    if (result.applied) this.commit(reason);
    return result.applied;
  }

  /** Deletes nodes (with descendants and incident edges) and edges after a cancelable `tp-delete`. */
  deleteElements(
    ids: { nodes?: readonly string[]; edges?: readonly string[] },
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): boolean {
    const plan = this.#deletionPlan(ids);
    if (!plan || !this.#dispatchDelete(plan, reason, sourceEvent)) return false;
    return this.#applyDeletion(plan, reason, sourceEvent);
  }

  /** The deletable nodes with their descendants and every edge that depends on them. */
  #deletionPlan(ids: {
    nodes?: readonly string[];
    edges?: readonly string[];
  }): { nodes: FlowNode[]; edges: FlowEdge[] } | undefined {
    const nodes = (ids.nodes ?? [])
      .map((id) => this.#model.getNode(id))
      .filter((node): node is FlowNode => Boolean(node) && node!.deletable !== false);
    const nodeIds = new Set(nodes.map((node) => node.id));
    for (const node of nodes)
      for (const child of this.#model.descendants(node.id)) nodeIds.add(child);
    const edgeIds = new Set(
      (ids.edges ?? []).filter((id) => this.#model.getEdge(id)?.deletable !== false),
    );
    for (const edge of this.#model.connectedEdges([...nodeIds])) edgeIds.add(edge.id);
    const edges = [...edgeIds]
      .map((id) => this.#model.getEdge(id))
      .filter((edge): edge is FlowEdge => Boolean(edge));
    const nodeRecords = [...nodeIds]
      .map((id) => this.#model.getNode(id))
      .filter((node): node is FlowNode => Boolean(node));
    if (!nodeRecords.length && !edges.length) return undefined;
    return { nodes: nodeRecords, edges };
  }

  /** The cancelable `tp-delete`; false when a listener refused the deletion. */
  #dispatchDelete(
    plan: { nodes: FlowNode[]; edges: FlowEdge[] },
    reason: ChangeReason,
    sourceEvent?: Event,
  ): boolean {
    return this.emit(
      'tp-delete',
      { nodes: plan.nodes, edges: plan.edges, reason, sourceEvent },
      { cancelable: true },
    );
  }

  #applyDeletion(
    plan: { nodes: FlowNode[]; edges: FlowEdge[] },
    reason: ChangeReason,
    sourceEvent?: Event,
  ): boolean {
    const changes: FlowChange[] = [
      ...plan.edges.map((edge): FlowChange => ({ type: 'edge-remove', id: edge.id })),
      ...plan.nodes.map((node): FlowChange => ({ type: 'node-remove', id: node.id })),
    ];
    const result = this.propose(changes, reason, { surface: 'api' }, sourceEvent);
    if (!result.applied) return false;
    this.#selectionState.set(this.#normalizeSelection(this.selection), reason, sourceEvent);
    this.commit(reason, sourceEvent);
    this.#announcer.announce(
      fillTemplate(this.#resolvedStrings.announceDeleted, {
        nodes: plan.nodes.length,
        edges: plan.edges.length,
      }),
    );
    return true;
  }

  /**
   * A user deletion (the Delete key, the node toolbar, the context menu). After `tp-delete`, one
   * that removes nodes waits for the confirmation dialog when `confirmDelete` is set; `focusAfter`
   * names the node that takes focus once the nodes are gone.
   */
  #requestDeletion(
    ids: { nodes?: readonly string[]; edges?: readonly string[] },
    reason: ChangeReason,
    sourceEvent?: Event,
    focusAfter?: string,
  ): boolean {
    const plan = this.#deletionPlan(ids);
    if (!plan || !this.#dispatchDelete(plan, reason, sourceEvent)) return false;
    if (this.confirmDelete && plan.nodes.length) {
      const strings = this.#resolvedStrings;
      this.#deleteTitle =
        plan.nodes.length === 1
          ? fillTemplate(strings.confirmDeleteNode, { name: this.#nodeLabel(plan.nodes[0]!.id) })
          : fillTemplate(strings.confirmDeleteNodes, { count: plan.nodes.length });
      this.#pendingDeletion = {
        ids: { nodes: plan.nodes.map((node) => node.id), edges: plan.edges.map((edge) => edge.id) },
        reason,
        ...(focusAfter ? { focusAfter } : {}),
      };
      this.requestUpdate();
      void this.updateComplete.then(() => {
        const dialog = this.#deleteDialog;
        if (!dialog || !this.#pendingDeletion) return;
        dialog.container = this.#root;
        // The widget opens it on the user's behalf; the source event keeps the input modality.
        dialog.setOpen(true, 'imperative-action', sourceEvent);
      });
      return true;
    }
    const deleted = this.#applyDeletion(plan, reason, sourceEvent);
    if (deleted && focusAfter) void this.focusNode(focusAfter);
    return deleted;
  }

  get #deleteDialog(): TpAlertDialog | null {
    return (
      this.renderRoot?.querySelector<TpAlertDialog>('tp-alert-dialog.delete-confirmation') ?? null
    );
  }

  /** Confirm: the same nodes and edges (as they are now) go in one change, then the dialog closes. */
  #confirmDeletion = (event: Event): void => {
    const pending = this.#pendingDeletion;
    this.#pendingDeletion = undefined;
    const plan = pending ? this.#deletionPlan(pending.ids) : undefined;
    if (pending && plan && this.#applyDeletion(plan, pending.reason, event))
      this.#deletedFocus = pending.focusAfter;
    this.#deleteDialog?.setOpen(false, 'close-action', event);
  };

  /**
   * The dialog closed (its events stop at the widget boundary): after a confirmed deletion focus
   * moves to the nearest remaining node; Cancel drops the request and restores focus.
   */
  #deleteFinalFocus = (): HTMLElement | null => {
    const id = this.#deletedFocus;
    this.#deletedFocus = undefined;
    this.#pendingDeletion = undefined;
    if (!id || !this.#model.getNode(id)) return null;
    this.#setFocusedNode(id);
    this.#frameNow();
    return this.#nodeLayer.hostOf(id) ?? null;
  };

  /** The confirmation of a user deletion: an Alert dialog modal to the widget over a blur. */
  #renderDeleteConfirmation(): TemplateResult | typeof nothing {
    if (!this.confirmDelete) return nothing;
    const strings = this.#resolvedStrings;
    return html`<tp-alert-dialog
      class="delete-confirmation"
      modality="container"
      backdrop="blur"
      label=${this.#deleteTitle}
      description=${strings.confirmDeleteDescription}
      .finalFocus=${this.#deleteFinalFocus}
    >
      <tp-button slot="cancel" variant="outline">${strings.cancel}</tp-button>
      <tp-button slot="confirm" variant="destructive" @click=${this.#confirmDeletion}
        >${strings.delete}</tp-button
      >
    </tp-alert-dialog>`;
  }

  /** The widget's `isValidConnection` predicate joins every validation (gesture or API). */
  #validationOptions(ignoreEdge?: string): {
    ignoreEdge?: string;
    isValidConnection?: FlowConnectionPredicate;
  } {
    return {
      ...(ignoreEdge ? { ignoreEdge } : {}),
      ...(this.isValidConnection ? { isValidConnection: this.isValidConnection } : {}),
    };
  }

  /**
   * Connects two ports after validation and a cancelable `tp-connect`. Ends at different group
   * levels connect through group ports, exposed along the way (`detail.exposed`), in one change.
   */
  connect(
    connection: FlowConnection,
    edge: Partial<FlowEdge> = {},
    reason: ChangeReason = 'connect',
    sourceEvent?: Event,
  ): string | undefined {
    const model = this.#model;
    // Terminal ends stand for the group they belong to.
    connection = this.#view.resolve(connection);
    const validation = model.validateConnection(connection, {
      ...this.#validationOptions(),
      boundary: 'expose',
    });
    if (!validation.valid) return undefined;
    const proposed: FlowEdge = {
      id: edge.id ?? createId('tp-flow-edge'),
      ...edge,
      source: connection.source,
      target: connection.target,
    };
    if (connection.sourcePort !== undefined) proposed.sourcePort = connection.sourcePort;
    if (connection.targetPort !== undefined) proposed.targetPort = connection.targetPort;
    const crossing = model.nested && flowEdgeRelation(model, connection) === 'crossing';
    const exposed = crossing
      ? exposeConnectionChanges(
          model,
          { connection, edge: { ...edge, id: proposed.id } },
          this.#idFactory,
        )
      : undefined;
    const detail: FlowConnectDetail = {
      connection,
      edge: exposed?.edges[0] ?? proposed,
      reason,
      sourceEvent,
      exposed: { ports: exposed?.ports ?? [], edges: exposed?.edges ?? [] },
    };
    if (!this.emit<FlowConnectDetail>('tp-connect', detail, { cancelable: true })) return undefined;
    const added = detail.edge;
    const result = exposed
      ? this.#lane.propose(exposed.changes, {
          reason,
          clamp: false,
          cascade: false,
          ...(sourceEvent ? { sourceEvent } : {}),
          metadata: {
            surface: 'api',
            edgeId: added.id,
            group: { action: 'expose', groupId: exposed.ports[0]?.nodeId ?? '' },
          },
        })
      : this.propose(
          [{ type: 'edge-add', edge: added }],
          reason,
          { surface: 'api', edgeId: added.id },
          sourceEvent,
        );
    if (!result.applied) return undefined;
    this.commit(reason, sourceEvent);
    this.#announcer.announce(
      fillTemplate(this.#resolvedStrings.announceConnected, {
        source: this.#nodeLabel(connection.source),
        target: this.#nodeLabel(connection.target),
      }),
    );
    return added.id;
  }

  // ---- groups ------------------------------------------------------------------------------------

  /**
   * Opens the sub-view of a group, proposing its path on the path lane (`tp-path-change`); returns
   * whether it was accepted.
   */
  enterGroup(id: string, reason: ChangeReason = 'imperative-action', sourceEvent?: Event): boolean {
    return this.#scopes.enter(id, reason, sourceEvent, 'api');
  }

  /**
   * Returns to the view the current group sits in (`tp-path-change`); returns whether it was
   * accepted.
   */
  exitGroup(reason: ChangeReason = 'imperative-action', sourceEvent?: Event): boolean {
    return this.#scopes.exit(reason, sourceEvent, 'api');
  }

  /**
   * Wraps nodes (the selection by default), which must share one parent, in a new group sized to
   * them; edges that would cross its border go through new group ports. One history entry;
   * returns the new group's id, or `undefined` when refused.
   */
  groupSelection(
    options: FlowGroupSelectionOptions = {},
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): string | undefined {
    const ids = options.ids ?? this.selection.nodes;
    const id = groupSelectionCommand(this.#groupHost(), ids, options, reason, sourceEvent);
    if (id) {
      this.#selectionState.set({ nodes: [id], edges: [] }, reason, sourceEvent);
      this.#setFocusedNode(id);
    }
    return id;
  }

  /**
   * Dissolves a group (the single selected one by default): its members move to its parent and
   * its port chains become direct edges again. One history entry; returns whether it did.
   */
  ungroup(id?: string, reason: ChangeReason = 'imperative-action', sourceEvent?: Event): boolean {
    const target = id ?? this.#focusedGroup();
    if (target === undefined) return false;
    const members = [...this.#model.children(target)];
    if (!ungroupCommand(this.#groupHost(), target, reason, sourceEvent)) return false;
    this.#selectionState.set(this.#normalizeSelection({ nodes: members, edges: [] }), reason);
    return true;
  }

  /**
   * Collapses a group to one node or expands it again (`collapsed` absent toggles). One history
   * entry; returns whether it changed.
   */
  toggleCollapsed(
    id: string,
    collapsed?: boolean,
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): boolean {
    return toggleCollapsedCommand(this.#groupHost(), id, collapsed, reason, sourceEvent);
  }

  /**
   * Moves nodes into a group, or to the root with `null`, keeping them in place and rewiring the
   * edges that would cross a border through group ports. One history entry; returns whether it
   * did.
   */
  moveToGroup(
    ids: readonly string[],
    groupId: string | null,
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): boolean {
    return moveToGroupCommand(this.#groupHost(), ids, groupId, reason, sourceEvent);
  }

  /**
   * Adds a port to a group's interface; its id is derived from `port.id`, its label or its
   * direction and made unique in the group. Returns the port id, or `undefined` when refused.
   */
  addGroupPort(
    groupId: string,
    port: FlowGroupPortInput,
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): string | undefined {
    return addGroupPortCommand(this.#groupHost(), groupId, port, reason, sourceEvent);
  }

  /** Changes a group port's label or other fields; returns whether it was accepted. */
  updateGroupPort(
    groupId: string,
    portId: string,
    patch: Partial<Omit<FlowPortInstance, 'id' | 'direction'>>,
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): boolean {
    return updateGroupPortCommand(this.#groupHost(), groupId, portId, patch, reason, sourceEvent);
  }

  /**
   * Removes a port the group itself declares, with the edges on both of its sides; returns
   * whether it did.
   */
  removeGroupPort(
    groupId: string,
    portId: string,
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): boolean {
    return removeGroupPortCommand(this.#groupHost(), groupId, portId, reason, sourceEvent);
  }

  /** Ids the widget creates for nodes and edges. */
  readonly #idFactory: FlowIdFactory = (kind) => createId(`tp-flow-${kind}`);

  #groupHost(): FlowGroupCommandHost {
    const editable = (): boolean => this.editable;
    const strings = (): FlowStrings => this.#resolvedStrings;
    return {
      model: this.#model,
      get editable() {
        return editable();
      },
      get strings() {
        return strings();
      },
      idFactory: this.#idFactory,
      apply: (changes, options) => {
        const result = this.#lane.propose(changes, {
          reason: options.reason,
          label: options.label,
          clamp: false,
          cascade: false,
          metadata: options.metadata,
          ...(options.sourceEvent ? { sourceEvent: options.sourceEvent } : {}),
        });
        if (!result.applied) return false;
        this.commit(options.reason, options.sourceEvent, options.metadata);
        return true;
      },
      announce: (message) => this.#announcer.announce(message),
      nodeLabel: (id) => this.#nodeLabel(id),
      rootLabel: () => this.#name,
    };
  }

  /** The group a keyboard command acts on: the focused node, else the single selected one. */
  #focusedGroup(): string | undefined {
    const focused = this.#focusedNode;
    if (focused !== undefined && this.#model.isGroup(focused)) return focused;
    const single = this.#singleSelectedNode();
    return single && this.#model.isGroup(single) ? single.id : undefined;
  }

  /** The group the view shows the inside of; `undefined` at the root (never reads it there). */
  get #scopeId(): string | undefined {
    return this.#view.path.length ? this.#view.scope : undefined;
  }

  /**
   * The effective scope changed (a path change, a truncation): routing follows the scoped graph,
   * the layers re-bind and the header shows or hides its path.
   */
  #scopeChanged(): void {
    this.#routerStale = true;
    this.#nodeLayer.rebind();
    this.#edgeLayer.invalidate();
    this.#schedule();
    this.requestUpdate();
  }

  /** Undoes the last history step through the value lane; returns whether it applied. */
  undo(reason: ChangeReason = 'imperative-action', sourceEvent?: Event): boolean {
    if (!this.editable) return false;
    const done = this.#lane.withProposal(
      { ...(sourceEvent ? { sourceEvent } : {}), metadata: { surface: 'api' } },
      () => this.#model.undo(reason),
    );
    if (done) this.commit(reason, sourceEvent, { history: 'undo' });
    return done;
  }

  /** Redoes the next history step through the value lane; returns whether it applied. */
  redo(reason: ChangeReason = 'imperative-action', sourceEvent?: Event): boolean {
    if (!this.editable) return false;
    const done = this.#lane.withProposal(
      { ...(sourceEvent ? { sourceEvent } : {}), metadata: { surface: 'api' } },
      () => this.#model.redo(reason),
    );
    if (done) this.commit(reason, sourceEvent, { history: 'redo' });
    return done;
  }

  /** Proposes a selection of nodes and edges; returns whether it was accepted. */
  select(
    selection: Partial<FlowSelection>,
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): boolean {
    return this.#selectionState.set(
      this.#normalizeSelection({ nodes: selection.nodes ?? [], edges: selection.edges ?? [] }),
      reason,
      sourceEvent,
    );
  }

  /** Selects every selectable node and edge. */
  selectAll(reason: ChangeReason = 'imperative-action', sourceEvent?: Event): boolean {
    return this.select(
      {
        nodes: this.#view.nodes.filter((node) => node.selectable !== false).map((node) => node.id),
        edges: this.#view.edges.filter((edge) => edge.selectable !== false).map((edge) => edge.id),
      },
      reason,
      sourceEvent,
    );
  }

  /** Clears the selection. */
  clearSelection(reason: ChangeReason = 'imperative-action', sourceEvent?: Event): boolean {
    return this.select({}, reason, sourceEvent);
  }

  /** Proposes another pointer tool; returns whether it was accepted. */
  setTool(tool: FlowTool, reason: ChangeReason = 'programmatic', sourceEvent?: Event): boolean {
    return this.#toolState.set(tool, reason, sourceEvent);
  }

  /** Proposes another mode; returns whether it was accepted. */
  setMode(mode: FlowMode, reason: ChangeReason = 'programmatic', sourceEvent?: Event): boolean {
    return this.#modeState.set(mode, reason, sourceEvent);
  }

  /** Opens or closes the node library (`palette`), proposing on its open lane. */
  setPaletteOpen(
    open: boolean,
    reason: ChangeReason = 'programmatic',
    sourceEvent?: Event,
  ): boolean {
    if (this.palette === 'none') return false;
    return this.#paletteState.set(open, reason, sourceEvent);
  }

  /** Proposes to open or close the inspector; returns whether it was accepted. */
  setInspectorOpen(
    open: boolean,
    reason: ChangeReason = 'programmatic',
    sourceEvent?: Event,
  ): boolean {
    return this.#inspectorState.set(open, reason, sourceEvent);
  }

  /** Moves the view to a viewport, animated over `duration`; resolves when it settles. */
  async setViewport(
    viewport: FlowViewport,
    options: { duration?: number; reason?: ChangeReason } = {},
  ): Promise<boolean> {
    return this.#viewportOwner.animateTo(
      this.#clamp(viewport),
      options.reason ?? 'imperative-action',
      options.duration ?? 0,
    );
  }

  /**
   * Fits the graph, or the given nodes, into view; resolves when the view settles. The fit never
   * magnifies past 1 unless `maxZoom` allows it.
   */
  async fitViewTo(
    options: {
      padding?: number;
      duration?: number;
      nodes?: readonly string[];
      reason?: ChangeReason;
      /** Upper zoom bound of the fit; defaults to 1 so small graphs do not magnify. */
      maxZoom?: number;
    } = {},
  ): Promise<boolean> {
    const bounds = this.#view.bounds(options.nodes);
    if (!bounds.width && !bounds.height) return false;
    const target = this.#fitTarget(
      bounds,
      options.padding ?? this.fitPadding,
      Math.min(options.maxZoom ?? 1, this.maxZoom),
    );
    return this.#viewportOwner.animateTo(
      target,
      options.reason ?? 'imperative-action',
      options.duration,
    );
  }

  /** Zooms to a factor around a point, the center by default; resolves when the view settles. */
  async zoomTo(
    zoom: number,
    options: { duration?: number; point?: FlowPoint; reason?: ChangeReason } = {},
  ): Promise<boolean> {
    const point = options.point ?? { x: this.#size.width / 2, y: this.#size.height / 2 };
    const target = zoomToPoint(this.viewport, zoom, point, {
      minZoom: this.minZoom,
      maxZoom: this.maxZoom,
    });
    return this.#viewportOwner.animateTo(
      target,
      options.reason ?? 'imperative-action',
      options.duration,
    );
  }

  /** Zooms in one step. */
  zoomIn(options: { duration?: number; reason?: ChangeReason } = {}): Promise<boolean> {
    return this.zoomTo(this.viewport.zoom * 1.2, options);
  }

  /** Zooms out one step. */
  zoomOut(options: { duration?: number; reason?: ChangeReason } = {}): Promise<boolean> {
    return this.zoomTo(this.viewport.zoom / 1.2, options);
  }

  /**
   * Centers the view on a point in flow coordinates, optionally at a zoom; resolves when the view
   * settles.
   */
  async setCenter(
    point: FlowPoint,
    options: { zoom?: number; duration?: number; reason?: ChangeReason } = {},
  ): Promise<boolean> {
    const target = centerOn(point, this.#size, options.zoom ?? this.viewport.zoom);
    return this.#viewportOwner.animateTo(
      this.#clamp(target),
      options.reason ?? 'imperative-action',
      options.duration,
    );
  }

  /** Client (viewport) coordinates → flow coordinates. */
  screenToFlow(point: FlowPoint): FlowPoint {
    return this.#viewportOwner.screenToFlow(
      this.#viewportOwner.paneOffset({ clientX: point.x, clientY: point.y }),
    );
  }

  /** Flow coordinates → client (viewport) coordinates. */
  flowToScreen(point: FlowPoint): FlowPoint {
    const local = this.#viewportOwner.flowToScreen(point);
    const origin = this.#viewportOwner.paneOffset({ clientX: 0, clientY: 0 });
    return { x: local.x - origin.x, y: local.y - origin.y };
  }

  /** The box around the given nodes, or around every node, in flow coordinates. */
  getNodesBounds(ids?: readonly string[]): FlowRect {
    return this.#model.bounds(ids);
  }

  /** The nodes inside a rectangle in flow coordinates, or touching it when `partially` is true. */
  getIntersectingNodes(rect: FlowRect, partially = true): string[] {
    return this.#model.nodesInRect(rect, partially);
  }

  /** The edges connected to a node. */
  getNodeConnections(id: string): FlowEdge[] {
    return this.#model.connectedEdges([id]);
  }

  /** Focuses a node, first bringing it into view unless `reveal` is false. */
  async focusNode(id: string, options: { reveal?: boolean } = {}): Promise<void> {
    if (!this.#view.getNode(id)) return;
    this.#setFocusedNode(id);
    if (options.reveal !== false) {
      const rect = this.#view.nodeRect(id);
      const visible = visibleRect(this.viewport, this.#size);
      if (rect && !rectsIntersect(rect, visible))
        await this.setCenter({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    }
    this.#frameNow();
    this.#nodeLayer.hostOf(id)?.focus({ preventScroll: true });
  }

  /** Focuses an edge. */
  focusEdge(id: string, options?: FocusOptions): void {
    this.#frameNow();
    const proxy = this.#edgeLayer.proxyElement(id);
    if (proxy) {
      this.#focusedEdge = id;
      proxy.focus({ preventScroll: true, ...options });
    }
  }

  /** Focuses a port of a node. */
  focusPort(nodeId: string, portId: string): void {
    this.#setFocusedNode(nodeId);
    this.#frameNow();
    this.#nodeLayer.hostOf(nodeId)?.portElement(portId)?.focus({ preventScroll: true });
  }

  override focus(options?: FocusOptions): void {
    if (this.#focusedNode && this.#nodeLayer.hostOf(this.#focusedNode))
      this.#nodeLayer.hostOf(this.#focusedNode)!.focus(options);
    // The canvas is the focusable element (`tabindex`); the pane inside it only takes pointers.
    else this.#canvas?.focus(options);
  }

  // ---- lifecycle ---------------------------------------------------------------------------------

  override connectedCallback(): void {
    super.connectedCallback();
    // Field discovers its control through this marker (Field's selector list is closed).
    this.setAttribute('data-field-control', '');
    if (this.#internalRoot !== this.renderRoot) {
      this.#internalRoot = this.renderRoot;
      this.#listenInternal(this.renderRoot);
    }
    const view = this.ownerDocument.defaultView;
    this.#scheduler = new Scheduler(view ?? undefined);
    this.#scope = new CleanupScope();
    this.#lane.install();
    // The view forwards the model's events, widened by the terminals they move.
    this.#unsubscribeModel = this.#view.subscribe((event) => this.#modelChanged(event));
    this.#adoption.connect();
    if (this.hasUpdated) this.#connectLayers();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#viewportOwner.disconnect();
    this.#edgeLayer.detach();
    this.#nodeLayer.clear();
    this.#coverage = undefined;
    this.#framedViewport = undefined;
    this.#disposePlanner();
    this.#arbiter?.disconnect();
    this.#arbiter = undefined;
    this.#unsubscribePlayer?.();
    this.#unsubscribePlayer = undefined;
    this.#player?.dispose();
    this.#player = undefined;
    this.#keys?.dispose();
    this.#keys = undefined;
    this.#adoption.disconnect();
    this.#unsubscribeModel?.();
    this.#unsubscribeModel = undefined;
    this.#lane.dispose();
    this.#scope?.dispose();
    this.#scope = undefined;
    this.#frame?.();
    this.#frame = undefined;
    this.#scheduler?.dispose();
    this.#settleTimer = undefined;
    this.#scheduler = undefined;
    this.#announcer.dispose();
  }

  override requestUpdate(
    name?: PropertyKey,
    oldValue?: unknown,
    options?: PropertyDeclaration,
    useNewValue?: boolean,
    newValue?: unknown,
  ): void {
    // Lit requests the first update from its constructor, before the fields exist.
    if (#viewportTick in this && name === undefined && !this.#viewportTick)
      this.#renderRequested = true;
    super.requestUpdate(name, oldValue, options, useNewValue, newValue);
  }

  /** Viewport ticks alone render nothing (the frame loop writes the transform); others do. */
  protected override shouldUpdate(changed: PropertyValues<this>): boolean {
    const tick = this.hasUpdated && changed.size === 0 && !this.#renderRequested;
    this.#renderRequested = false;
    return !tick && super.shouldUpdate(changed);
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    this.#lane.state.initialize();
    this.#viewportState.initialize();
    this.#selectionState.initialize();
    this.#toolState.initialize();
    this.#modeState.initialize();
    this.#inspectorState.initialize();
    this.#paletteState.initialize();
    this.#scopes.sync();
    // The header shows or hides with this render: keep the canvas content where it is on screen.
    if (this.hasUpdated && this.#hasHeader() !== this.#headerShown)
      this.#canvasTopBefore = this.#canvas?.getBoundingClientRect().top;
    if (changed.has('strings')) this.#resolvedStrings = resolveStrings(this.strings);
    if (changed.has('schema')) this.#model.schema = this.schema;
    if (changed.has('middleware')) this.#syncMiddleware();
    if (changed.has('renderer')) this.#syncRenderer();
    if (changed.has('router')) this.#syncRouter();
    if (changed.has('run')) this.#syncRun();
    if (changed.has('validate') || changed.has('issues') || changed.has('schema'))
      this.#queueValidation();
    if (changed.has('locked')) {
      this.#nodeLayer.rebind();
      this.#schedule();
    }
    // Render hooks assigned after the first render re-bind the materialized hosts and edges.
    if (this.hasUpdated && RENDER_HOOK_PROPERTIES.some((key) => changed.has(key))) {
      this.#nodeLayer.rebind();
      this.#edgeLayer.invalidate();
      this.#schedule();
    }
    if (changed.has('minZoom') || changed.has('maxZoom')) {
      const clamped = this.#clamp(this.viewport);
      if (!viewportsEqual(clamped, this.viewport)) this.#viewportState.reconcile(clamped);
    }
  }

  protected override firstUpdated(changed: PropertyValues<this>): void {
    super.firstUpdated(changed);
    if (this.isConnected) this.#connectLayers();
  }

  // firstUpdated only runs once. Reattach the camera, resize observation and
  // input owners whenever a mounted graph returns to the document.
  #connectLayers(): void {
    const canvas = this.#canvas;
    if (canvas && this.#scope) {
      this.#scope.add(
        observeResize(canvas, (entry) => {
          const box = entry.borderBoxSize?.[0];
          this.#size = {
            width: box ? box.inlineSize : entry.contentRect.width,
            height: box ? box.blockSize : entry.contentRect.height,
          };
          this.#sizeChanged();
        }),
      );
      const rect = canvas.getBoundingClientRect();
      this.#size = { width: rect.width, height: rect.height };
    }
    this.#viewportOwner.connect();
    this.#edgeLayer.attach();
    this.#syncRouter();
    this.#syncFormValue(this.#model.document);
    this.#arbiter = new FlowPointerArbiter(this.#interactionHost());
    this.#arbiter.connect();
    this.#installKeys();
    this.assignPanels();
    this.#scope?.add(
      this.#model.on('history', (state) => {
        this.requestUpdate();
        this.emit('tp-history-change', state);
      }),
    );
    this.#schedule();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    this.#syncAuthoredControlBars();
    this.#revealInspectedNode();
    this.#revealArmed = true;
    this.#syncPaletteMenu();
    this.#syncComposition();
    // Both write lanes (the viewport, the selection): they run once this update completes, still
    // before the frame paints, so they never request an update from inside this one.
    void this.updateComplete.then(() => {
      this.#compensateHeader();
      this.#scopes.settle();
    });
    if (
      changed.has('run') ||
      changed.has('tool') ||
      changed.has('mode') ||
      changed.has('disabled') ||
      changed.has('readOnly') ||
      changed.has('icons') ||
      changed.has('nodeTemplates') ||
      changed.has('propertyControls') ||
      changed.has('showPortLabels') ||
      changed.has('showPorts') ||
      changed.has('strings') ||
      changed.has('schema')
    ) {
      this.#nodeLayer.rebind();
      this.#edgeLayer.invalidate();
      this.#schedule();
    }
    if (changed.has('detailZoom') || changed.has('virtualize')) this.#schedule();
    // A minimap turned on later paints its scene on the next frame, not at the next pan.
    if (changed.has('edgeTemplates') || changed.has('minimap')) this.#schedule();
  }

  /**
   * The header row appeared or disappeared above the canvas: the viewport moves by the same
   * distance in the same frame, so the content stays where it was on screen.
   */
  #compensateHeader(): void {
    const before = this.#canvasTopBefore;
    this.#canvasTopBefore = undefined;
    const canvas = this.#canvas;
    if (before === undefined || !canvas) return;
    const delta = canvas.getBoundingClientRect().top - before;
    if (!delta) return;
    const viewport = this.viewport;
    if (this.#proposeViewport({ ...viewport, y: viewport.y - delta }, 'programmatic', null, false))
      this.#viewportOwner.apply(this.viewport);
  }

  override formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state !== 'string') return;
    const document = documentConverter.fromAttribute(state);
    if (document) this.#lane.load(document, 'programmatic');
  }

  protected override resetFormValue(): void {
    this.#lane.state.reset();
  }

  protected override focusTarget(): HTMLElement | null {
    return this.#canvas ?? super.focusTarget();
  }

  /** A Field's label names the application region; the association writes the same name. */
  override setFieldAssociation(association: {
    label?: string;
    description?: string;
    error?: string;
  }): void {
    if ('label' in association && (association.label ?? '') !== this.#fieldLabel) {
      this.#fieldLabel = association.label ?? '';
      this.requestUpdate();
    }
    super.setFieldAssociation(association);
  }
  #fieldLabel = '';

  /** The graph's name: a Field label wins (as for every library control), else `label`. */
  get #name(): string {
    return this.#fieldLabel || this.label || this.#resolvedStrings.label;
  }

  protected override associationTarget(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('[part~="flow"]');
  }

  // ---- model and lanes ---------------------------------------------------------------------------

  #committed(value: FlowDocument, _previous: FlowDocument, reason: ChangeReason): void {
    this.#syncFormValue(value);
    this.onValueCommitted?.(value, _previous, reason);
  }

  /** The form value is the canonical JSON of the committed (or loaded) document. */
  #syncFormValue(value: FlowDocument): void {
    const json = JSON.stringify(serializeFlowDocument(value));
    this.setFormValue(value.nodes.length ? json : null, json);
    this.setRequiredValidity(
      this.required && value.nodes.length === 0,
      'Please add at least one node.',
    );
  }

  #modelChanged(event: FlowChangeEvent): void {
    if (event.origin === 'external' && !this.#userPanned) this.#fitted = false;
    if (event.origin !== 'measure') {
      // Runtime bounds are programmatic too, but never change the serialized document.
      if (
        event.origin === 'external' ||
        event.reason === 'form-reset' ||
        event.reason === 'programmatic'
      )
        this.#syncFormValue(event.document);
      for (const change of event.changes)
        if (change.type === 'node-position' || change.type === 'node-size') {
          const node = this.#model.getNode(change.id);
          if (node) this.#adoption.writeBack(node);
        }
      if (this.#nodeLayer.visibleIds.size) {
        const affected = new Set(event.affectedNodes);
        for (const edge of this.#edgeEndpointsOf(event)) affected.add(edge);
        if (this.#model.nested || this.#view.path.length) this.#groupsAffected(event, affected);
        this.#nodeLayer.rebind(affected);
      }
      if (this.#model.nested || this.#view.path.length) {
        this.#runSegments = undefined;
        this.#scopes.documentChanged();
        // Collapsing changes what routes around what: the planner starts over on the new graph.
        if (
          event.changes.some(
            (change) =>
              (change.type === 'node-update' && 'collapsed' in change.patch) ||
              change.type === 'node-replace',
          )
        )
          this.#routerStale = true;
      }
      if (event.changes.some((change) => change.type === 'layout-settings'))
        this.#remeasureVisiblePorts();
      // A live run follows the edited graph; problems follow every change but geometry.
      if (this.#player && event.changes.some((change) => STRUCTURAL_CHANGES.has(change.type)))
        this.#player.setGraph(flowRunGraph(this.#model));
      if (this.validate && event.changes.some((change) => !GEOMETRY_CHANGES.has(change.type)))
        this.#queueValidation();
    }
    this.#schedule();
  }

  /**
   * A direction change moves ports to other sides without resizing the hosts, so no resize
   * observation fires: re-measure every materialized host once it has rendered its new ports.
   */
  #remeasureVisiblePorts(): void {
    for (const id of this.#nodeLayer.visibleIds) {
      const host = this.#nodeLayer.hostOf(id);
      if (!host) continue;
      void host.updateComplete.then(() =>
        this.#scheduler?.animationFrame(() => {
          if (this.#nodeLayer.hostOf(id) === host) this.#nodeLayer.remeasurePorts(id);
        }),
      );
    }
  }

  /**
   * Hosts a change re-binds beyond its own nodes in a nested document: the groups whose members
   * changed (member count) and the terminals of the current group (its ports).
   */
  #groupsAffected(event: FlowChangeEvent, affected: Set<string>): void {
    const model = this.#model;
    let previous: Map<string, FlowNode> | undefined;
    for (const id of [...affected]) {
      let parent = model.getNode(id)?.parentId;
      if (parent === undefined && !model.getNode(id)) {
        previous ??= new Map(event.previousDocument.nodes.map((node) => [node.id, node]));
        parent = previous.get(id)?.parentId;
      }
      if (parent !== undefined) affected.add(parent);
    }
    const scope = this.#scopeId;
    if (scope !== undefined && affected.has(scope))
      for (const id of this.#view.terminalIds) affected.add(id);
  }

  /** Nodes whose port connectivity changed because an incident edge was added, removed or re-targeted. */
  #edgeEndpointsOf(event: FlowChangeEvent): Set<string> {
    const ids = new Set<string>();
    if (event.affectedEdges.size === 0) return ids;
    const previousEdges = new Map(event.previousDocument.edges.map((edge) => [edge.id, edge]));
    for (const edgeId of event.affectedEdges) {
      for (const edge of [this.#model.getEdge(edgeId), previousEdges.get(edgeId)])
        if (edge) {
          ids.add(edge.source);
          ids.add(edge.target);
        }
    }
    return ids;
  }

  #adoptChanges(changes: readonly FlowChange[]): void {
    if (this.#lane.state.controlled) {
      // Controlled: the owner's document wins; authored children only supply hosts.
      return;
    }
    const result = this.#lane.propose(changes, {
      reason: 'programmatic',
      history: false,
      metadata: { surface: 'api' },
    });
    if (result.applied) this.#lane.commit('programmatic');
  }

  #proposeViewport(
    viewport: FlowViewport,
    reason: ChangeReason,
    sourceEvent: Event | null,
    animated: boolean,
  ): boolean {
    const options: TpChangeEventOptions = { metadata: { animated } };
    this.#viewportTick = true;
    try {
      return this.#viewportState.set(viewport, reason, sourceEvent ?? undefined, options);
    } finally {
      this.#viewportTick = false;
    }
  }

  /** The viewport the previous frame rendered; a different object means the view is moving. */
  #framedViewport: FlowViewport | undefined;

  /** Keyboard zoom changes are announced as a percentage (pointer zoom is self-evident). */
  #announceZoom(): void {
    this.#announcer.announce(
      fillTemplate(this.#resolvedStrings.announceZoom, {
        percent: Math.round(this.viewport.zoom * 100),
      }),
    );
  }

  #viewportCommitted(): void {
    this.#viewportOwner.apply(this.viewport);
    for (const listener of this.#viewportTicks) listener();
  }

  #clamp(viewport: FlowViewport): FlowViewport {
    return clampViewport(viewport, {
      size: this.#size,
      minZoom: this.minZoom,
      maxZoom: this.maxZoom,
    });
  }

  #normalizeSelection(selection: FlowSelection): FlowSelection {
    return {
      nodes: selection.nodes.filter((id) => this.#model.getNode(id)),
      edges: selection.edges.filter((id) => this.#model.getEdge(id)),
    };
  }

  #syncMiddleware(): void {
    for (const release of this.#middlewareReleases) release();
    this.#middlewareReleases = this.middleware.map((entry) => this.#model.use(entry));
  }
  #middlewareReleases: Array<() => void> = [];
  #unknownTypes = new Set<string>();

  #syncRenderer(): void {
    if (this.renderer === this.#rendererInstance) return;
    this.#edgeLayer.detach();
    this.#rendererInstance = this.renderer;
    this.#renderer = this.renderer === 'svg' ? new SvgFlowRenderer() : this.renderer;
    if (this.hasUpdated) {
      this.#edgeLayer.attach();
      this.#schedule();
    }
  }

  // ---- editing: clipboard, nudging, layout, reconnect ----------------------------------------

  /** Copies the selection to the clipboard (and an in-memory fallback). */
  async copy(): Promise<boolean> {
    const payload = this.#copyPayload();
    if (!payload) return false;
    const json = JSON.stringify(payload);
    const result = await copyData(this.ownerDocument, {
      [FLOW_CLIPBOARD_TYPE]: json,
      'text/plain': json,
    });
    return result.copied || clipboardFallback === payload;
  }

  /** Copies the selection to the clipboard and deletes it; resolves with whether it did. */
  async cut(reason: ChangeReason = 'imperative-action', sourceEvent?: Event): Promise<boolean> {
    if (!this.editable) return false;
    const copied = await this.copy();
    if (!copied) return false;
    return this.deleteElements(
      { nodes: this.selection.nodes, edges: this.selection.edges },
      reason,
      sourceEvent,
    );
  }

  /** Pastes a payload (default: the last copied one) one grid step away or at `at`. */
  paste(
    payload: FlowClipboardPayload | undefined = clipboardFallback,
    options: { at?: FlowPoint; reason?: ChangeReason; sourceEvent?: Event } = {},
  ): string[] {
    if (!payload || !this.editable) return [];
    const reason = options.reason ?? 'input-paste';
    const step = this.snapGrid > 0 ? this.snapGrid : 16;
    let offset: FlowPoint = { x: step, y: step };
    if (options.at && payload.nodes.length) {
      const minX = Math.min(...payload.nodes.map((node) => node.position.x));
      const minY = Math.min(...payload.nodes.map((node) => node.position.y));
      offset = { x: options.at.x - minX, y: options.at.y - minY };
    }
    // Into the group under the paste point, else the group the view shows.
    const parentId = (options.at ? this.#view.groupAt(options.at) : undefined) ?? this.#scopeId;
    const origin = parentId !== undefined ? this.#model.absolutePosition(parentId) : undefined;
    const { changes, nodeIds, edgeIds } = pasteChanges(payload, {
      idFactory: this.#idFactory,
      offset,
      taken: (id) => Boolean(this.#model.getNode(id) || this.#model.getEdge(id)),
      ...(parentId !== undefined && origin ? { parent: { id: parentId, origin } } : {}),
    });
    if (!changes.length) return [];
    const result = this.propose(changes, reason, { surface: 'keyboard' }, options.sourceEvent);
    if (!result.applied) return [];
    this.commit(reason, options.sourceEvent);
    this.#selectionState.set({ nodes: nodeIds, edges: edgeIds }, reason, options.sourceEvent);
    if (nodeIds[0]) this.#setFocusedNode(nodeIds[0]);
    return nodeIds;
  }

  /** Duplicates the selection one grid step away. */
  duplicate(reason: ChangeReason = 'imperative-action', sourceEvent?: Event): string[] {
    const payload = this.#copyPayload(false);
    if (!payload) return [];
    return this.paste(payload, { reason, ...(sourceEvent ? { sourceEvent } : {}) });
  }

  /** Moves the selected nodes by a delta in flow units (keyboard nudges coalesce in history). */
  /** Aligns the selected nodes (two or more) to the selection's edge or centre; one transaction. */
  alignSelection(
    mode: AlignMode,
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): boolean {
    return this.#moveSelection(alignNodes(this.#selectionItems(), mode), reason, sourceEvent);
  }

  /** Distributes the selected nodes (three or more) evenly, or by `spacing`, along an axis. */
  distributeSelection(
    axis: 'x' | 'y',
    spacing: number | 'even' = 'even',
    reason: ChangeReason = 'imperative-action',
    sourceEvent?: Event,
  ): boolean {
    return this.#moveSelection(
      distributeNodes(this.#selectionItems(), axis, spacing),
      reason,
      sourceEvent,
    );
  }

  #selectionItems(): AlignItem[] {
    const items: AlignItem[] = [];
    for (const id of this.selection.nodes) {
      const node = this.#model.getNode(id);
      const rect = this.#model.nodeRect(id);
      if (node && rect && node.draggable !== false) items.push({ id, rect });
    }
    return items;
  }

  #moveSelection(moved: readonly MovedItem[], reason: ChangeReason, sourceEvent?: Event): boolean {
    if (!this.editable || !moved.length) return false;
    const changes: FlowChange[] = moved.map(({ id, position }) => ({
      type: 'node-position',
      id,
      position: this.#model.toRelativePosition(position, this.#model.getNode(id)?.parentId),
    }));
    const result = this.propose(changes, reason, { surface: 'api' }, sourceEvent);
    if (!result.applied) return false;
    this.commit(reason, sourceEvent);
    return true;
  }

  /**
   * Moves the selected nodes, or the focused one, by a delta; successive nudges share one history
   * step.
   */
  nudgeSelection(
    delta: FlowPoint,
    reason: ChangeReason = 'keyboard',
    sourceEvent?: Event,
  ): boolean {
    if (!this.editable) return false;
    const ids = this.selection.nodes.length
      ? this.selection.nodes
      : this.#focusedNode
        ? [this.#focusedNode]
        : [];
    let changes: FlowChange[] = [];
    for (const id of ids) {
      // A focused terminal nudges too; its move lands in the group's `terminals`.
      const node = this.#view.getNode(id);
      if (!node || node.draggable === false) continue;
      changes.push({
        type: 'node-position',
        id,
        position: { x: node.position.x + delta.x, y: node.position.y + delta.y },
      });
    }
    changes = this.#view.rewrite(changes);
    if (!changes.length) return false;
    const result = this.#lane.propose(changes, {
      reason,
      coalesce: 'nudge',
      ...(sourceEvent ? { sourceEvent } : {}),
      metadata: { surface: 'keyboard' },
    });
    if (!result.applied) return false;
    this.commit(reason, sourceEvent);
    const moved = this.#view.getNode(ids[0]!)?.position;
    this.#announcer.announce(
      fillTemplate(this.#resolvedStrings.announceMoved, {
        label: this.#nodeLabel(ids[0]!),
        x: Math.round(moved?.x ?? 0),
        y: Math.round(moved?.y ?? 0),
      }),
    );
    return true;
  }

  /** Re-targets one end of an edge after validation (`metadata.reconnect`). */
  reconnect(
    edgeId: string,
    end: 'source' | 'target',
    connection: FlowConnection,
    sourceEvent?: Event,
  ): boolean {
    const model = this.#model;
    const edge = model.getEdge(edgeId);
    if (!edge || !this.editable) return false;
    connection = this.#view.resolve(connection);
    if (
      !model.validateConnection(connection, {
        ...this.#validationOptions(edgeId),
        boundary: 'expose',
      }).valid
    )
      return false;
    if (model.nested && flowEdgeRelation(model, connection) === 'crossing') {
      // Re-targeted across a border: the edge is replaced by a chain through group ports, its
      // first segment keeping the edge's id and fields.
      const { id, source, target, sourcePort, targetPort, waypoints, ...fields } = edge;
      void source;
      void target;
      void sourcePort;
      void targetPort;
      void waypoints;
      const without = new FlowModel({
        document: { ...model.document, edges: model.edges.filter((item) => item !== edge) },
        ...(model.schema ? { schema: model.schema } : {}),
        history: false,
      });
      const exposed = exposeConnectionChanges(
        without,
        { connection, edge: { ...fields, id } },
        this.#idFactory,
      );
      const result = this.#lane.propose([{ type: 'edge-remove', id }, ...exposed.changes], {
        reason: 'connect',
        clamp: false,
        cascade: false,
        ...(sourceEvent ? { sourceEvent } : {}),
        metadata: {
          surface: 'edge',
          edgeId,
          reconnect: { edgeId, end },
          group: { action: 'expose', groupId: exposed.ports[0]?.nodeId ?? '' },
        },
      });
      if (!result.applied) return false;
      this.commit('connect', sourceEvent, { reconnect: { edgeId, end } });
      return true;
    }
    const patch: Partial<FlowEdge> =
      end === 'source' ? { source: connection.source } : { target: connection.target };
    if (end === 'source' && connection.sourcePort !== undefined)
      patch.sourcePort = connection.sourcePort;
    if (end === 'target' && connection.targetPort !== undefined)
      patch.targetPort = connection.targetPort;
    const result = this.propose(
      [{ type: 'edge-update', id: edgeId, patch }],
      'connect',
      { surface: 'edge', edgeId, reconnect: { edgeId, end } },
      sourceEvent,
    );
    if (!result.applied) return false;
    this.commit('connect', sourceEvent, { reconnect: { edgeId, end } });
    return true;
  }

  /**
   * Keeps the anchor node at its screen position (viewport compensated the same frame) and plays
   * the `flow-layout` role: moved hosts glide from where they were, the edge and label layers
   * fade in at their final routes. Routing already runs on the committed positions.
   */
  #transitionLayout(
    previous: ReadonlyMap<string, FlowPoint>,
    anchorId: string | undefined,
    anchorBefore: FlowPoint | undefined,
  ): void {
    const viewport = this.viewport;
    let shift: FlowPoint = { x: 0, y: 0 };
    const anchorAfter = anchorId ? this.#model.absolutePosition(anchorId) : undefined;
    if (anchorBefore && anchorAfter) {
      shift = { x: anchorAfter.x - anchorBefore.x, y: anchorAfter.y - anchorBefore.y };
      if (shift.x || shift.y)
        void this.#viewportOwner.animateTo(
          this.#clamp({
            x: viewport.x - shift.x * viewport.zoom,
            y: viewport.y - shift.y * viewport.zoom,
            zoom: viewport.zoom,
          }),
          'programmatic',
          0,
        );
    }
    this.#frameNow();
    const moves: Array<{ host: HTMLElement; dx: number; dy: number }> = [];
    for (const [id, before] of previous) {
      const host = this.#nodeLayer.hostOf(id);
      const after = this.#model.absolutePosition(id);
      if (!host || !after) continue;
      // Old screen point expressed in the compensated viewport's flow space.
      const dx = before.x + shift.x - after.x;
      const dy = before.y + shift.y - after.y;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) moves.push({ host, dx, dy });
    }
    const layers = [this.#edgesContainer, this.#labelsContainer].filter(
      (layer): layer is HTMLElement => Boolean(layer),
    );
    const target = this.#nodesContainer;
    if (!moves.length || !target) return;
    const timing = resolveMotionTiming(this);
    const { duration } = timing;
    const driver: MotionDriver = {
      play: (): MotionPlayback => {
        const animations = [
          ...moves.map(({ host, dx, dy }) =>
            host.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], timing),
          ),
          ...layers.map((layer) => layer.animate([{ opacity: 0 }, { opacity: 1 }], timing)),
        ];
        return {
          finished: Promise.all(animations.map((animation) => animation.finished)).then(
            () => undefined,
            () => undefined,
          ),
          cancel: () => {
            for (const animation of animations) animation.cancel();
          },
        };
      },
    };
    this.#layoutMotion?.cancel();
    if (!(duration > 0)) return;
    this.#layoutMotion = prepareMotion(
      this,
      target,
      flowMotionRoles.layout,
      { phase: 'change', context: { moved: moves.length } },
      driver,
    );
    this.#layoutMotion.start();
  }
  #layoutMotion: ReturnType<typeof prepareMotion> | undefined;

  /**
   * Runs the layout engine and applies its positions as one `layout` transaction, then
   * dispatches `tp-layout-complete`.
   */
  layout(
    direction?: FlowLayoutRequestDirection,
    options: { ids?: Iterable<string>; sourceEvent?: Event; before?: readonly FlowChange[] } = {},
  ): FlowLayoutResult | undefined {
    if (!this.editable) return undefined;
    const resolved: FlowLayoutRequestDirection =
      direction ??
      (this.autoLayout === 'none'
        ? ((this.#model.layoutDirection === 'none' ? undefined : this.#model.layoutDirection) ??
          'horizontal')
        : this.autoLayout);
    const settings = this.#model.document.layout;
    const proposal = {
      ...(options.sourceEvent ? { sourceEvent: options.sourceEvent } : {}),
      metadata: { surface: 'api' as const },
    };
    // The node that keeps its screen position (focused, else the single selected one) and the
    // materialized hosts' positions feed the transition after the commit.
    const anchorId =
      this.#focusedNode ??
      (this.selection.nodes.length === 1 ? this.selection.nodes[0] : undefined);
    const anchorBefore = anchorId ? this.#model.absolutePosition(anchorId) : undefined;
    const previous = new Map<string, FlowPoint>();
    for (const id of this.#nodeLayer.visibleIds) {
      const point = this.#model.absolutePosition(id);
      if (point) previous.set(id, { ...point });
    }
    // `before` changes (the pin of a dropped node) join the layout transaction: one entry,
    // one commit, and the engine sees them when it computes.
    const transaction = this.#model.transaction({ label: 'layout', reason: 'layout' });
    let changed = false;
    if (options.before?.length) {
      const before = options.before;
      changed = this.#lane.withProposal(proposal, () =>
        transaction.apply(before, { reason: 'layout', origin: 'user' }),
      ).applied;
    }
    this.#root?.setAttribute('aria-busy', 'true');
    let result: FlowLayoutResult;
    try {
      result = layoutFlow(this.#layoutSource(), resolved, {
        ...(this.layoutEngine ? { engine: this.layoutEngine } : {}),
        ...(options.ids ? { ids: options.ids } : {}),
        ...(settings?.nodeSpacing !== undefined ? { nodeSpacing: settings.nodeSpacing } : {}),
        ...(settings?.rankSpacing !== undefined ? { rankSpacing: settings.rankSpacing } : {}),
        ...(settings?.componentSpacing !== undefined
          ? { componentSpacing: settings.componentSpacing }
          : {}),
        ...(settings?.pack !== undefined ? { pack: settings.pack } : {}),
        viewportAspect: this.#size.height > 0 ? this.#size.width / this.#size.height : 1.6,
      });
    } catch (error) {
      transaction.rollback('layout');
      throw error;
    } finally {
      this.#root?.removeAttribute('aria-busy');
    }
    // The document keeps the direction it was laid out in: default port sides follow it.
    const directionChange: FlowChange[] =
      this.#model.document.layout?.direction !== result.direction
        ? [
            {
              type: 'layout-settings',
              layout: { ...(this.#model.document.layout ?? {}), direction: result.direction },
            },
          ]
        : [];
    // A terminal laid out inside a group keeps its place in the group's `terminals`.
    const layoutChanges = [...directionChange, ...this.#view.rewrite(result.changes)];
    if (layoutChanges.length)
      changed =
        this.#lane.withProposal(proposal, () =>
          transaction.apply(layoutChanges, { reason: 'layout', origin: 'layout' }),
        ).applied || changed;
    if (changed) {
      transaction.commit();
      this.commit('layout', options.sourceEvent);
      this.#transitionLayout(previous, anchorId, anchorBefore);
    } else transaction.rollback('layout');
    this.emit('tp-layout-complete', {
      direction: result.direction,
      stats: result.stats,
      bounds: result.bounds,
    });
    this.#announcer.announce(
      fillTemplate(this.#resolvedStrings.announceLayout, { count: result.positions.size }),
    );
    return result;
  }

  #copyPayload(remember = true): FlowClipboardPayload | undefined {
    const selection = this.selection;
    if (!selection.nodes.length && !selection.edges.length) return undefined;
    const payload = serializeSelection(this.#model, selection);
    if (!payload.nodes.length && !payload.edges.length) return undefined;
    if (remember) clipboardFallback = payload;
    return payload;
  }

  #clipboardCopy = (event: ClipboardEvent): void => {
    if (interactiveTargetInPath(event, this.#canvas ?? this)) return;
    const payload = this.#copyPayload();
    if (!payload || !event.clipboardData) return;
    const json = JSON.stringify(payload);
    event.clipboardData.setData(FLOW_CLIPBOARD_TYPE, json);
    event.clipboardData.setData('text/plain', json);
    event.preventDefault();
  };

  #clipboardCut = (event: ClipboardEvent): void => {
    if (interactiveTargetInPath(event, this.#canvas ?? this)) return;
    this.#clipboardCopy(event);
    if (event.defaultPrevented)
      this.deleteElements(
        { nodes: this.selection.nodes, edges: this.selection.edges },
        'hotkey',
        event,
      );
  };

  #clipboardPaste = (event: ClipboardEvent): void => {
    if (interactiveTargetInPath(event, this.#canvas ?? this)) return;
    const text =
      event.clipboardData?.getData(FLOW_CLIPBOARD_TYPE) ||
      event.clipboardData?.getData('text/plain') ||
      '';
    const payload = parseClipboardPayload(text) ?? clipboardFallback;
    if (!payload) return;
    event.preventDefault();
    this.paste(payload, { reason: 'input-paste', sourceEvent: event });
  };

  /**
   * The graph a layout reads: the current scope's nodes and terminals, with the edge ends on the
   * scope group drawn to its terminals; members of the scope group come out relative to it.
   */
  #layoutSource(): FlowLayoutSource {
    const model = this.#view;
    const empty: FlowRect = { x: 0, y: 0, width: 0, height: 0 };
    const scope = this.#scopeId;
    const edges = (): readonly FlowEdge[] => {
      if (scope === undefined) return model.edges;
      const inputs = flowTerminalId(scope, 'inputs');
      const outputs = flowTerminalId(scope, 'outputs');
      return model.edges.map((edge) =>
        edge.source === scope || edge.target === scope
          ? {
              ...edge,
              source: edge.source === scope ? inputs : edge.source,
              target: edge.target === scope ? outputs : edge.target,
            }
          : edge,
      );
    };
    return {
      get nodes() {
        return model.nodes;
      },
      get edges() {
        return edges();
      },
      nodeRect: (id) => model.nodeRect(id) ?? empty,
      absolutePosition: (id) => model.absolutePosition(id) ?? { x: 0, y: 0 },
      ports: (id) => model.ports(id),
      definitionOf: (node) => model.definitionOf(node),
      getNode: (id) => model.getNode(id),
    };
  }

  // ---- interaction host, keyboard --------------------------------------------------------------

  #endpointOf(nodeId: string, portId: string | undefined, direction: FlowPortDirection) {
    const model = this.#view;
    return resolveEndpoint({
      nodeId,
      rect: model.nodeRect(nodeId) ?? { x: 0, y: 0, width: 0, height: 0 },
      ports: model.ports(nodeId),
      portId,
      direction,
      layout: model.layoutDirection,
      kind: 'orthogonal',
      loose: true,
    });
  }

  #interactionHost(): FlowInteractionHost {
    const model = (): FlowScopeView => this.#view;
    const canvas = (): HTMLElement | null => this.#canvas;
    const editable = (): boolean => this.editable;
    const disabled = (): boolean => this.effectiveDisabled;
    const tool = (): FlowTool => this.tool;
    const zoom = (): number => this.viewport.zoom;
    const selection = (): FlowSelection => this.selection;
    const snap = (): boolean => this.snap;
    const snapGrid = (): number => this.snapGrid;
    const selectionMode = (): FlowSelectionMode => this.selectionMode;
    const connectionRadius = (): number => this.connectionRadius;
    const connectionMode = (): 'strict' | 'loose' => this.connectionMode;
    const connectOnClick = (): boolean => this.connectOnClick;
    const strings = (): FlowStrings => this.#resolvedStrings;
    return {
      get model() {
        return model();
      },
      get canvas() {
        return canvas();
      },
      get editable() {
        return editable();
      },
      get disabled() {
        return disabled();
      },
      get tool() {
        return tool();
      },
      get zoom() {
        return zoom();
      },
      get selection() {
        return selection();
      },
      get snap() {
        return snap();
      },
      get snapGrid() {
        return snapGrid();
      },
      get selectionMode() {
        return selectionMode();
      },
      get connectionRadius() {
        return connectionRadius();
      },
      get connectionMode() {
        return connectionMode();
      },
      get connectOnClick() {
        return connectOnClick();
      },
      get strings() {
        return strings();
      },
      screenToFlow: (point) => this.screenToFlow(point),
      paneOffset: (event) => this.#viewportOwner.paneOffset(event),
      // Terminal moves become the scope group's `terminals`.
      propose: (changes, reason, metadata, sourceEvent) =>
        this.propose(this.#view.rewrite(changes), reason, metadata ?? {}, sourceEvent),
      proposeIn: (transaction, changes, reason, metadata, sourceEvent) =>
        this.#lane.withProposal(
          { ...(sourceEvent ? { sourceEvent } : {}), metadata: metadata ?? {} },
          () => transaction.apply(this.#view.rewrite(changes), { reason }),
        ),
      rollback: (transaction, reason, sourceEvent) => {
        this.#lane.withProposal(
          { ...(sourceEvent ? { sourceEvent } : {}), metadata: { surface: 'node' } },
          () => transaction.rollback(reason),
        );
        this.#lane.commit(reason, sourceEvent ?? undefined);
      },
      commit: (reason, sourceEvent, metadata) => this.commit(reason, sourceEvent, metadata),
      transaction: (label) => this.#model.transaction({ label, reason: 'drag' }),
      setSelection: (next, reason, sourceEvent, metadata) =>
        this.#selectionState.set(
          this.#normalizeSelection(next),
          reason,
          sourceEvent,
          metadata ? { metadata } : undefined,
        ),
      setDragging: (ids, dragging) => {
        for (const id of ids) {
          const host = this.#nodeLayer.hostOf(id);
          if (host) host.dragging = dragging;
        }
        this.#root?.toggleAttribute('data-dragging', dragging);
        if (!dragging) {
          this.#groupDrag?.clear();
          this.#groupDrag = undefined;
        }
      },
      beforeDragFrame: (ids) => this.#dragTracker(ids).before(),
      afterDragFrame: (_ids, transaction, event) => this.#groupDrag?.after(transaction, event),
      beforeDrop: (_ids, transaction, event) => {
        const moved = this.#groupDrag?.drop(transaction, event);
        if (!moved?.moved.length) return;
        const target = this.#groupDrag?.target;
        this.#announcer.announce(
          fillTemplate(this.#resolvedStrings.announceMovedToGroup, {
            count: moved.moved.length,
            label: target === undefined ? this.#name : this.#nodeLabel(target),
          }),
        );
      },
      setPortState: (nodeId, portId, state) => this.setPortState(nodeId, portId, state),
      clearPortStates: () => this.clearPortStates(),
      setConnectionLine: (line) => {
        this.#edgeLayer.setConnectionLine(line);
        this.#root?.toggleAttribute('data-connecting', line !== null);
      },
      setMarquee: (rect) => this.#setMarquee(rect),
      autoPan: (point) => {
        if (point) this.#viewportOwner.autoPan(point);
        else this.#viewportOwner.stopAutoPan();
      },
      announce: (message) => this.#announcer.announce(message),
      nodeLabel: (id) => this.#nodeLabel(id),
      portLabel: (nodeId, portId) =>
        this.#view.ports(nodeId).find((port) => port.id === portId)?.label || portId || '',
      connect: (connection, edge, reason, sourceEvent) =>
        this.connect(connection, edge, reason, sourceEvent),
      reconnect: (edgeId, end, connection, sourceEvent) =>
        this.reconnect(edgeId, end, connection, sourceEvent),
      // Terminal ends are the group's; ends at different levels are checked as their leaf pair.
      validateConnection: (connection, ignoreEdge) =>
        this.#model.validateConnection(this.#view.resolve(connection), {
          fast: true,
          ...this.#validationOptions(ignoreEdge),
          boundary: 'expose',
        }),
      portEndpoint: (nodeId, portId, direction) => this.#endpointOf(nodeId, portId, direction),
      edgeKind: () => this.schema?.rules?.defaultEdgeKind ?? 'smoothstep',
      nodeHostInPath: (event) => this.#nodeHostInPath(event),
      portInPath: (event) => this.#portInPath(event),
      edgeInPath: (event) => this.#edgeInPath(event),
      interactiveInPath: (event, within) => interactiveTargetInPath(event, within),
      setFocusedNode: (id) => this.#setFocusedNode(id),
      settleDrop: (ids, sourceEvent) => this.#settleDrop(ids, sourceEvent),
      openPaletteAt: (point, source) => this.#openPaletteAnchored({ at: point, source }),
      onViewportTick: (listener) => {
        this.#viewportTicks.add(listener);
        return () => this.#viewportTicks.delete(listener);
      },
      schedule: () => this.#schedule(),
    };
  }

  /** The group membership tracking of the node drag in progress (created on its first frame). */
  #dragTracker(ids: readonly string[]): GroupDragTracker {
    if (this.#groupDrag) return this.#groupDrag;
    const view = this.#view;
    const scope = (): string | undefined => this.#scopeId;
    const tracker = new GroupDragTracker(
      {
        model: this.#model,
        view,
        get scope() {
          return scope();
        },
        idFactory: this.#idFactory,
        proposeIn: (transaction, changes, metadata, sourceEvent) =>
          this.#lane.withProposal({ sourceEvent, metadata }, () =>
            transaction.apply(changes, { reason: 'drag', clamp: false, cascade: false }),
          ),
        markTarget: (id) => this.#markDropTarget(id),
        toFlow: (event) => this.screenToFlow({ x: event.clientX, y: event.clientY }),
      },
      ids,
    );
    this.#groupDrag = tracker;
    return tracker;
  }

  /** Marks the group the dragged nodes would move into (`data-drop-target`). */
  #markDropTarget(id: string | undefined): void {
    const previous = this.#dropTarget;
    if (previous === id) return;
    this.#dropTarget = id;
    this.#nodeLayer.rebind([previous, id].filter((item): item is string => item !== undefined));
  }

  #portInPath(event: Event): TpFlowPort | undefined {
    for (const target of event.composedPath()) {
      if (target instanceof Element && target.localName === 'tp-flow-port')
        return target as TpFlowPort;
      if (target === this.#canvas) break;
    }
    return undefined;
  }

  #setMarquee(rect: FlowRect | null): void {
    const marquee = this.renderRoot.querySelector<HTMLElement>('.marquee');
    const selecting = rect !== null;
    if (marquee) {
      marquee.hidden = !selecting;
      if (rect) {
        marquee.style.transform = `translate(${rect.x}px, ${rect.y}px)`;
        marquee.style.inlineSize = `${rect.width}px`;
        marquee.style.blockSize = `${rect.height}px`;
      }
    }
    this.#root?.toggleAttribute('data-selecting', selecting);
    this.#pane?.toggleAttribute('data-selecting', selecting);
  }

  /** Auto-layout modes: the dropped nodes stay pinned where they landed and the rest re-flows. */
  #settleDrop(ids: readonly string[], sourceEvent: Event): void {
    if (this.autoLayout === 'none') return;
    const before: FlowChange[] = ids
      .filter((id) => this.#model.getNode(id) && !this.#model.getNode(id)!.pinned)
      .map((id) => ({ type: 'node-update', id, patch: { pinned: true } }));
    this.layout(this.autoLayout, { sourceEvent, before });
  }

  #portActivate = (event: CustomEvent<FlowPortActivateDetail>): void => {
    const detail = event.detail;
    const arbiter = this.#arbiter;
    // Pointer presses on ports are arbitrated on pointerdown (drag or click-to-connect); only
    // keyboard activations arrive here.
    if (!arbiter || !this.editable || !detail.keyboard) return;
    const session = arbiter.connection;
    if (session) {
      if (session.isStart(detail.nodeId, detail.portId)) {
        if (session.mode === 'keyboard') session.confirm(event);
        else session.cancel();
      } else session.completeWith(detail.nodeId, detail.portId, event);
      arbiter.finishConnection();
      return;
    }
    const started = arbiter.startConnection(
      { nodeId: detail.nodeId, portId: detail.portId, direction: detail.direction },
      'keyboard',
    );
    if (started && !started.cycle(1)) {
      started.cancel();
      arbiter.finishConnection();
    }
  };

  #installKeys(): void {
    const canvas = this.#canvas;
    if (!canvas || this.#keys) return;
    const keys = new KeyBindingOwner(canvas, {
      disabled: () => this.effectiveDisabled,
      // Text fields inside nodes keep every key, modified ones too (select all, undo, copy).
      ownsKey: (event) => editableTargetInPath(event, canvas),
      ...(this.#scope ? { scope: this.#scope } : {}),
    });
    this.#keys = keys;
    const arrows: FlowArrowKey[] = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'];
    keys.register({
      keys: arrows,
      action: 'focus-next',
      repeat: true,
      handler: (event) => this.#arrowKey(event, event.key as FlowArrowKey),
    });
    keys.register({ keys: 'Home', action: 'focus-first', handler: () => this.#focusEdgeNode(0) });
    keys.register({ keys: 'End', action: 'focus-last', handler: () => this.#focusEdgeNode(-1) });
    keys.register({
      keys: arrows.map((key) => `Shift+${key}`),
      action: 'nudge',
      repeat: true,
      handler: (event) => this.#nudgeKey(event, 1),
    });
    keys.register({
      keys: arrows.map((key) => `Mod+Shift+${key}`),
      action: 'nudge-large',
      repeat: true,
      handler: (event) => this.#nudgeKey(event, 4),
    });
    keys.register({ keys: 'Enter', action: 'enter', handler: (event) => this.#enterKey(event) });
    keys.register({
      keys: [...DELETE_KEYS],
      action: 'delete',
      handler: (event) => this.#deleteSelection(event),
    });
    keys.register({
      keys: 'Mod+Z',
      action: 'undo',
      handler: (event) => this.undo('hotkey', event),
    });
    keys.register({
      keys: 'Mod+Shift+Z',
      action: 'redo',
      handler: (event) => this.redo('hotkey', event),
    });
    keys.register({
      keys: DUPLICATE_KEYS,
      action: 'duplicate',
      handler: (event) => this.duplicate('hotkey', event).length > 0,
    });
    keys.register({
      keys: RUN_KEYS,
      action: 'run',
      handler: (event) => this.#requestRun('run', 'graph', undefined, 'hotkey', event),
    });
    keys.register({
      keys: SELECT_ALL_KEYS,
      action: 'select-all',
      handler: (event) => this.selectAll('hotkey', event),
    });
    keys.register({
      keys: [ZOOM_IN_KEYS, '='],
      action: 'zoom-in',
      handler: () => void this.zoomIn({ reason: 'hotkey' }).then(() => this.#announceZoom()),
    });
    keys.register({
      keys: ZOOM_OUT_KEYS,
      action: 'zoom-out',
      handler: () => void this.zoomOut({ reason: 'hotkey' }).then(() => this.#announceZoom()),
    });
    keys.register({
      keys: ZOOM_FIT_KEYS,
      action: 'fit',
      handler: () => void this.fitViewTo({ reason: 'hotkey' }).then(() => this.#announceZoom()),
    });
    keys.register({
      keys: ZOOM_RESET_KEYS,
      action: 'zoom-reset',
      handler: () => void this.zoomTo(1, { reason: 'hotkey' }).then(() => this.#announceZoom()),
    });
    keys.register({
      keys: 'V',
      action: 'tool-select',
      handler: (event) => this.setTool('select', 'hotkey', event),
    });
    keys.register({
      keys: 'H',
      action: 'tool-pan',
      handler: (event) => this.setTool('pan', 'hotkey', event),
    });
    keys.register({ keys: 'E', action: 'edges', handler: () => this.#cycleFocusedEdges() });
    keys.register({
      keys: ENTER_GROUP_KEYS,
      action: 'enter-group',
      handler: (event) => {
        const id = this.#focusedGroup();
        return id !== undefined && this.#scopes.enter(id, 'hotkey', event, 'keyboard');
      },
    });
    keys.register({
      keys: EXIT_GROUP_KEYS,
      action: 'exit-group',
      handler: (event) => this.#scopes.exit('hotkey', event, 'keyboard'),
    });
    keys.register({
      keys: GROUP_KEYS,
      action: 'group',
      handler: (event) => this.groupSelection({}, 'hotkey', event) !== undefined,
    });
    keys.register({
      keys: UNGROUP_KEYS,
      action: 'ungroup',
      handler: (event) => this.ungroup(undefined, 'hotkey', event),
    });
    keys.register({
      keys: COLLAPSE_KEYS,
      action: 'collapse',
      handler: (event) => {
        if (interactiveTargetInPath(event, this.#canvas ?? this)) return false;
        const id = this.#focusedGroup();
        return id !== undefined && this.toggleCollapsed(id, undefined, 'hotkey', event);
      },
    });
  }

  #arrowKey(event: KeyboardEvent, key: FlowArrowKey): boolean {
    const connection = this.#arbiter?.connection;
    if (connection && connection.mode === 'keyboard') {
      connection.cycle(key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1);
      return true;
    }
    if (interactiveTargetInPath(event, this.#canvas ?? this)) return false;
    const from = this.#focusedNode ?? this.selection.nodes[0];
    if (!from) return this.#focusEdgeNode(0);
    const next = nextNodeInDirection(this.#view, from, key);
    if (!next) return true;
    void this.focusNode(next, { reveal: true });
    return true;
  }

  #focusEdgeNode(index: 0 | -1): boolean {
    const nodes = this.#view.nodes.filter((node) => !node.hidden);
    const node = index === 0 ? nodes[0] : nodes[nodes.length - 1];
    if (!node) return false;
    void this.focusNode(node.id, { reveal: true });
    return true;
  }

  #nudgeKey(event: KeyboardEvent, factor: number): boolean {
    if (interactiveTargetInPath(event, this.#canvas ?? this)) return false;
    const step = (this.snapGrid > 0 ? this.snapGrid : 16) * factor;
    const delta =
      event.key === 'ArrowRight'
        ? { x: step, y: 0 }
        : event.key === 'ArrowLeft'
          ? { x: -step, y: 0 }
          : event.key === 'ArrowDown'
            ? { x: 0, y: step }
            : { x: 0, y: -step };
    return this.nudgeSelection(delta, 'keyboard', event);
  }

  #enterKey(event: KeyboardEvent): boolean {
    const connection = this.#arbiter?.connection;
    if (connection && connection.mode === 'keyboard') {
      connection.confirm(event);
      this.#arbiter?.finishConnection();
      return true;
    }
    const host = this.#nodeHostInPath(event);
    if (!host || event.composedPath()[0] !== host) return false;
    const target = host.renderRoot.querySelector<HTMLElement>(
      'tp-flow-port, button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    if (!target) return false;
    target.focus();
    return true;
  }

  #toggleFocusedSelection(event: KeyboardEvent): boolean {
    const host = this.#nodeHostInPath(event);
    if (!host || event.composedPath()[0] !== host || !host.nodeId) return false;
    const id = host.nodeId;
    const current = this.selection;
    const nodes = current.nodes.includes(id)
      ? current.nodes.filter((item) => item !== id)
      : [...current.nodes, id];
    return this.#selectionState.set({ nodes, edges: current.edges }, 'keyboard', event, {
      metadata: { surface: 'keyboard' },
    });
  }

  #deleteSelection(event: KeyboardEvent): boolean {
    if (interactiveTargetInPath(event, this.#canvas ?? this)) return false;
    const edges = [...this.selection.edges];
    if (this.#focusedEdge && !edges.includes(this.#focusedEdge)) edges.push(this.#focusedEdge);
    const nodes = this.selection.nodes.length
      ? this.selection.nodes
      : this.#focusedNode && !edges.length
        ? [this.#focusedNode]
        : [];
    if (!nodes.length && !edges.length) return false;
    const nearest = nodes[0] ? this.#nearestRemaining(nodes[0], new Set(nodes)) : undefined;
    return this.#requestDeletion({ nodes, edges }, 'hotkey', event, nearest);
  }

  #nearestRemaining(id: string, removed: ReadonlySet<string>): string | undefined {
    const view = this.#view;
    const origin = view.nodeRect(id);
    if (!origin) return undefined;
    let best: { id: string; distance: number } | undefined;
    for (const node of view.nodes) {
      if (removed.has(node.id) || node.hidden) continue;
      const rect = view.nodeRect(node.id);
      if (!rect) continue;
      const distance = Math.hypot(rect.x - origin.x, rect.y - origin.y);
      if (!best || distance < best.distance) best = { id: node.id, distance };
    }
    return best?.id;
  }

  #cycleFocusedEdges(): boolean {
    const from = this.#focusedNode ?? this.selection.nodes[0];
    if (!from) return false;
    const edges = this.#model.connectedEdges([from]);
    if (!edges.length) return false;
    const index = this.#focusedEdge ? edges.findIndex((edge) => edge.id === this.#focusedEdge) : -1;
    const next = edges[(index + 1) % edges.length]!;
    this.focusEdge(next.id);
    return true;
  }

  #keyboardContextReturn: HTMLElement | null = null;

  /**
   * Keyboard context invocation (Shift+F10, ContextMenu) anchors the menu at the focused node or
   * edge (the Menu's own keyboard anchor is its target, the canvas), focuses the first command
   * and returns focus when the menu closes.
   */
  #openContextMenuFromKeyboard(event: KeyboardEvent): boolean {
    if (this.contextMenu === false || this.effectiveDisabled) return false;
    const menu = this.renderRoot.querySelector<TpMenu>('tp-menu.context-menu');
    if (!menu) return false;
    const host = this.#nodeHostInPath(event);
    const proxy = this.#focusedEdge ? this.#edgeLayer.proxyElement(this.#focusedEdge) : undefined;
    const anchor: Element | null = host ?? proxy ?? this.#canvas;
    if (!anchor) return false;
    const rect = anchor.getBoundingClientRect();
    // Inside the anchor (not on its edge): an anchor point on the pane boundary reads as
    // clipped and the surface stays hidden.
    const point =
      anchor === this.#canvas
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : {
            x: rect.left + Math.min(24, rect.width / 2),
            y: rect.top + Math.min(24, rect.height / 2),
          };
    this.#keyboardContextReturn = (event.composedPath()[0] as HTMLElement | undefined) ?? null;
    anchor.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        composed: true,
        cancelable: true,
        button: 2,
        clientX: point.x,
        clientY: point.y,
      }),
    );
    void menu.updateComplete.then(() => {
      if (!menu.open) return;
      this.#scheduler?.animationFrame(() =>
        this.#scheduler?.animationFrame(() => {
          if (menu.open) menu.querySelector<HTMLElement>('tp-menu-item:not([disabled])')?.focus();
        }),
      );
    });
    return true;
  }

  // ---- constituents: panels, inspector, toolbar, editor ----------------------------------------

  #runTransportState(): FlowRunTransportState | undefined {
    const player = this.#player;
    return player
      ? { playing: player.playing, index: player.index, length: player.length }
      : undefined;
  }

  /** Bars the root keeps in sync: the built-in one and authored ones slotted into panels. */
  #controlBars(): TpFlowControls[] {
    const bars: TpFlowControls[] = [];
    const builtIn = this.renderRoot?.querySelector<TpFlowControls>('tp-flow-controls.controls');
    if (builtIn) bars.push(builtIn);
    for (const region of FLOW_SLOT_REGIONS)
      for (const element of this.#adoption.panel(region))
        if (element.localName === 'tp-flow-controls') bars.push(element as TpFlowControls);
    return bars;
  }

  /** Authored bars receive the state the built-in bar gets from the template. */
  #syncAuthoredControlBars(): void {
    for (const bar of this.#controlBars()) {
      if (bar.classList.contains('controls') && bar.getRootNode() === this.renderRoot) continue;
      bar.tool = this.tool;
      bar.locked = this.locked;
      bar.paletteOpen = this.paletteOpen;
      bar.canUndo = this.canUndo;
      bar.canRedo = this.canRedo;
      bar.readOnly = !this.editable;
      bar.disabled = this.effectiveDisabled;
      bar.strings = this.#resolvedStrings;
      bar.zoom = this.viewport.zoom;
      bar.zoomPresets = this.zoomPresets;
      bar.runState = this.#runTransportState();
      bar.runControl = this.#runControlState();
    }
  }

  #renderBuiltInPanels(position: FlowPanelPosition): TemplateResult | typeof nothing {
    const strings = this.#resolvedStrings;
    // The floating "+" that opens the node library: a bar of its own, outside view mode.
    const trigger =
      this.palette !== 'none' && this.paletteTrigger === position && this.mode !== 'view'
        ? html`<tp-flow-controls
            class="controls palette-trigger"
            .actions=${['palette']}
            orientation=${this.controlsOrientation}
            .paletteOpen=${this.paletteOpen}
            .readOnly=${!this.editable}
            .strings=${strings}
          ></tp-flow-controls>`
        : nothing;
    const controls =
      this.controls.length && this.controlsPosition === position
        ? html`<tp-flow-controls
            class="controls"
            .actions=${this.controls}
            orientation=${this.controlsOrientation}
            .tool=${this.tool}
            .locked=${this.locked}
            .paletteOpen=${this.paletteOpen}
            .canUndo=${this.canUndo}
            .canRedo=${this.canRedo}
            .readOnly=${!this.editable}
            .strings=${strings}
            .zoom=${this.viewport.zoom}
            .zoomPresets=${this.zoomPresets}
            .runState=${this.#runTransportState()}
            .runControl=${this.#runControlState()}
          ></tp-flow-controls>`
        : nothing;
    const minimap =
      this.minimap && this.minimapPosition === position
        ? html`<tp-flow-minimap class="minimap" .strings=${strings}></tp-flow-minimap>`
        : nothing;
    if (trigger === nothing && controls === nothing && minimap === nothing) return nothing;
    return html`${trigger}${controls}${minimap}`;
  }

  /**
   * The node library: a sidebar floating over the canvas at the inline start, or a menu in a
   * Dialog modal to the widget (`palette="menu"`), its categories as columns.
   */
  #renderPalette(): TemplateResult | typeof nothing {
    if (this.palette === 'none') return nothing;
    const strings = this.#resolvedStrings;
    const palette = html`<tp-flow-palette
      class="palette"
      layout=${this.palette}
      .open=${this.paletteOpen}
      .definitions=${this.schema?.nodes ?? []}
      .categories=${this.schema?.categories ?? []}
      .icons=${this.icons}
      .strings=${strings}
      .label=${fillTemplate(strings.paletteLabel, { flow: this.#name })}
      ?disabled=${!this.editable}
    ></tp-flow-palette>`;
    if (this.palette === 'sidebar') return palette;
    return html`<tp-dialog
      class="palette-menu"
      modality="container"
      backdrop="blur"
      label=${strings.addNode}
      .open=${this.paletteOpen}
      .finalFocus=${this.#paletteFinalFocus}
      >${palette}</tp-dialog
    >`;
  }

  get #paletteMenu(): TpDialog | null {
    return this.renderRoot?.querySelector<TpDialog>('tp-dialog.palette-menu') ?? null;
  }

  /** The menu Dialog is modal to the widget and wide enough for its category columns. */
  #syncPaletteMenu(): void {
    const menu = this.#paletteMenu;
    if (!menu) return;
    if (menu.container !== this.#root) menu.container = this.#root;
    if (this.#composedMenu === menu) return;
    this.#composedMenu = menu;
    setPartComposition(menu, this, {
      'dialog-content': {
        styleHook: {
          'inline-size': 'min(100% - var(--_tp-flow-space) * 4, calc(var(--tp-spacing) * 240))',
          'max-inline-size': 'none',
          'max-block-size': 'calc(100% - var(--_tp-flow-space) * 4)',
        },
      },
    });
  }

  #renderInspector(): TemplateResult {
    // Open, it follows the selection; closing, it keeps the last node through its exit motion.
    const node = this.inspectorOpen ? this.#inspectedNode() : this.#inspectorNode;
    if (this.inspectorOpen) this.#inspectorNode = node;
    const id = node?.id;
    const connected = id ? this.#model.connectedEdges([id]) : [];
    const label = (edge: FlowEdge) => this.#edgeAriaLabelOf(edge);
    return html`<tp-flow-inspector
      class="inspector"
      .node=${node}
      .definition=${node ? this.#model.definitionOf(node) : undefined}
      .propertyControls=${this.propertyControls}
      .icons=${this.icons}
      .strings=${this.#resolvedStrings}
      .label=${fillTemplate(this.#resolvedStrings.inspectorLabel, { flow: this.#name })}
      .connections=${{
        incoming: connected
          .filter((edge) => edge.target === id)
          .map((edge) => ({ edge, label: label(edge) })),
        outgoing: connected
          .filter((edge) => edge.source === id)
          .map((edge) => ({ edge, label: label(edge) })),
      }}
      .run=${id ? this.#runNode(id) : undefined}
      commit=${this.inspectorCommit}
      .open=${this.inspectorOpen}
      .readOnly=${!this.editable}
    ></tp-flow-inspector>`;
  }

  #renderNodeToolbarContent(): TemplateResult | typeof nothing {
    const node = this.#singleSelectedNode();
    if (!node || this.nodeToolbar === false) return nothing;
    if (this.nodeToolbar)
      return this.nodeToolbar({ node, definition: this.#model.definitionOf(node) });
    const strings = this.#resolvedStrings;
    // Run requests reach monitors too: without editing the toolbar holds Run alone.
    const run = this.#runRequests
      ? html`<tp-button
          variant="ghost"
          size="icon-xs"
          .icon=${playIcon}
          .ariaLabel=${strings.runNode}
          @click=${this.#toolbarRun}
        ></tp-button>`
      : nothing;
    // A group opens from its toolbar too, and collapses or expands there.
    const group = this.#model.isGroup(node)
      ? html`<tp-button
            variant="ghost"
            size="icon-xs"
            .icon=${folderOpenIcon}
            .ariaLabel=${strings.enterGroup}
            @click=${this.#toolbarEnter}
          ></tp-button>
          ${
            this.editable
              ? html`<tp-button
                  variant="ghost"
                  size="icon-xs"
                  .icon=${node.collapsed ? chevronRightIcon : chevronDownIcon}
                  .ariaLabel=${node.collapsed ? strings.expandGroup : strings.collapseGroup}
                  @click=${this.#toolbarCollapse}
                ></tp-button>`
              : nothing
          }`
      : nothing;
    if (!this.editable) return html`${run}${group}`;
    return html`
      ${run}${group}
      ${
        this.#inspectable(node)
          ? html`<tp-button
              variant="ghost"
              size="icon-xs"
              .icon=${settingsIcon}
              .ariaLabel=${strings.settings}
              @click=${this.#toolbarSettings}
            ></tp-button>`
          : nothing
      }
      <tp-button
        variant="ghost"
        size="icon-xs"
        .icon=${copyIcon}
        .ariaLabel=${strings.duplicate}
        @click=${this.#toolbarDuplicate}
      ></tp-button>
      ${
        this.autoLayout === 'none'
          ? nothing
          : html`<tp-button
              variant="ghost"
              size="icon-xs"
              .icon=${pinIcon}
              .ariaLabel=${strings.pin}
              aria-pressed=${node.pinned ? 'true' : 'false'}
              @click=${this.#toolbarPin}
            ></tp-button>`
      }
      <tp-button
        variant="ghost"
        size="icon-xs"
        .icon=${trashIcon}
        .ariaLabel=${strings.delete}
        @click=${this.#toolbarDelete}
      ></tp-button>
    `;
  }

  /** Run requests are on: `runnable` and not disabled. */
  get #runRequests(): boolean {
    return this.runnable && !this.effectiveDisabled;
  }

  #toolbarRun = (event: Event): void => {
    const node = this.#singleSelectedNode();
    if (node) this.#requestRun('run', 'node', node.id, 'trigger-press', event);
  };

  #toolbarEnter = (event: Event): void => {
    const node = this.#singleSelectedNode();
    if (node) this.#scopes.enter(node.id, 'item-press', event, 'node');
  };

  #toolbarCollapse = (event: Event): void => {
    const node = this.#singleSelectedNode();
    if (node) this.toggleCollapsed(node.id, undefined, 'trigger-press', event);
  };

  #toolbarDuplicate = (event: Event): void => {
    this.duplicate('trigger-press', event);
  };

  /** Settings opens the inspector by activation: its first field takes focus once shown. */
  #toolbarSettings = (event: Event): void => {
    this.#openSettings('trigger-press', event);
  };

  #openSettings(reason: ChangeReason, event: Event): void {
    const opened = this.inspectorOpen || this.setInspectorOpen(true, reason, event);
    if (opened) this.#focusInspectorWhenShown();
  }

  /**
   * Whether a node offers the inspector: it is a group (its section edits the label, the collapsed
   * state and the ports) or its definition places at least one property there (the schema
   * decides; a node that shows all of its settings has no panel to open).
   */
  #inspectable(node: FlowNode | undefined): boolean {
    return (
      this.inspector !== 'none' &&
      node !== undefined &&
      (this.#model.isGroup(node) || inspectorProperties(this.#model.definitionOf(node)).length > 0)
    );
  }

  /** The panel mounts with the lane's render; focus lands once the panel can take it. */
  #focusInspectorWhenShown(attempts = 8): void {
    const inspector = this.#inspectorElement;
    if (!inspector || attempts <= 0 || !this.inspectorOpen) return;
    inspector.focus();
    // A shadow host matches :focus-within while focus is anywhere in its shadow tree.
    if (!inspector.matches(':focus-within'))
      this.#scheduler?.animationFrame(() => this.#focusInspectorWhenShown(attempts - 1));
  }

  /**
   * The inspector floats over the canvas at its inline end: when it opens on a node, or follows
   * the selection to another, a node it covers pans clear of it by the least distance.
   */
  #revealInspectedNode(): void {
    const id = this.inspectorOpen ? this.#inspectorNode?.id : undefined;
    if (id === this.#revealedInspectorNode) return;
    this.#revealedInspectorNode = id;
    if (!id || !this.#revealArmed) return;
    this.#scheduler?.animationFrame(() => {
      const inspector = this.#inspectorElement;
      const rect = this.#model.nodeRect(id);
      if (!inspector || !rect || id !== this.#revealedInspectorNode || !this.#canvas) return;
      const canvas = this.#canvas.getBoundingClientRect();
      const panel = inspector.getBoundingClientRect();
      const panelStart = panel.left - canvas.left;
      const panelEnd = panel.right - canvas.left;
      const start = this.#viewportOwner.flowToScreen(rect).x;
      const end = this.#viewportOwner.flowToScreen({ x: rect.x + rect.width, y: rect.y }).x;
      // Only a node the panel covers moves; it stops the panel's gap away from it.
      if (end <= panelStart || start >= panelEnd) return;
      const rtl = getComputedStyle(this).direction === 'rtl';
      const gap = rtl ? panelStart : canvas.width - panelEnd;
      // The free extent lies between the sidebars (the palette covers the other side).
      const covered = this.#coveredSides();
      const freeLeft = covered.left + gap;
      const freeRight = canvas.width - covered.right - gap;
      // A node wider than the free extent keeps its start in view.
      const dx = rtl
        ? Math.min(freeLeft - start, freeRight - end)
        : Math.max(freeRight - end, freeLeft - start);
      const viewport = this.viewport;
      void this.#viewportOwner.animateTo(
        this.#clamp({ ...viewport, x: viewport.x + dx }),
        'imperative-action',
      );
    });
  }

  #toolbarPin = (event: Event): void => {
    const node = this.#singleSelectedNode();
    if (!node || !this.editable) return;
    const result = this.propose(
      [{ type: 'node-update', id: node.id, patch: { pinned: !node.pinned } }],
      'trigger-press',
      { surface: 'toolbar', nodeId: node.id },
      event,
    );
    if (result.applied) this.commit('trigger-press', event);
  };

  #toolbarDelete = (event: Event): void => {
    this.#requestDeletion(
      { nodes: this.selection.nodes, edges: this.selection.edges },
      'trigger-press',
      event,
    );
  };

  #singleSelectedNode(): FlowNode | undefined {
    const selection = this.selection;
    if (selection.nodes.length !== 1 || selection.edges.length) return undefined;
    return this.#model.getNode(selection.nodes[0]!);
  }

  #inspectedNode(): FlowNode | undefined {
    const node = this.#singleSelectedNode();
    return this.#inspectable(node) ? node : undefined;
  }

  #singleSelectedEdge(): FlowEdge | undefined {
    const selection = this.selection;
    if (selection.edges.length !== 1 || selection.nodes.length) return undefined;
    return this.#model.getEdge(selection.edges[0]!);
  }

  #edgeAriaLabelOf(edge: FlowEdge): string {
    if (this.getEdgeAriaLabel) return this.getEdgeAriaLabel(edge);
    const strings = this.#resolvedStrings;
    const base = fillTemplate(strings.edgeFrom, {
      source: this.#nodeLabel(edge.source),
      target: this.#nodeLabel(edge.target),
    });
    const text = edge.label ?? edge.labels?.[0]?.text;
    return text ? `${base}, ${text}` : base;
  }

  /**
   * A field inside a node keeps the caret only while its node is selected: once the selection
   * leaves that node, focus moves to the canvas, so the field commits and keys reach the flow.
   */
  #releaseNodeFocus(selection: FlowSelection): void {
    const active = deepActiveElement(this.ownerDocument);
    if (!active || !composedContains(this, active)) return;
    for (let node: Node | null = active; node && node !== this; node = composedParent(node)) {
      if ((node as Element).localName !== 'tp-flow-node') continue;
      // A focused node host is the node's own keyboard focus, not a field inside it.
      const id = (node as Element & { nodeId: string }).nodeId;
      if (node !== active && !selection.nodes.includes(id))
        this.#canvas?.focus({ preventScroll: true, focusVisible: false });
      return;
    }
  }

  #selectionChanged(value: FlowSelection, reason: ChangeReason): void {
    const single = value.nodes.length === 1 && value.edges.length === 0;
    // Keyboard and marquee selections are announced; pointer presses are self-evident.
    if (ANNOUNCED_SELECTION_REASONS.has(reason)) {
      const count = value.nodes.length + value.edges.length;
      this.#announcer.announce(
        count
          ? fillTemplate(this.#resolvedStrings.announceSelected, { count })
          : this.#resolvedStrings.announceCleared,
      );
    }
    // A double press opens the inspector; while open it follows a single node that has
    // inspector settings and closes when the selection leaves them.
    if (this.inspector === 'auto' && this.inspectorOpen) {
      const node = single ? this.#model.getNode(value.nodes[0]!) : undefined;
      if (!this.#inspectable(node))
        this.#inspectorState.set(false, reason, undefined, { metadata: { surface: 'inspector' } });
    }
    this.requestUpdate();
  }

  get #minimapElement(): TpFlowMinimap | null {
    return this.renderRoot.querySelector<TpFlowMinimap>('tp-flow-minimap.minimap');
  }

  get #toolbarElement(): TpFlowNodeToolbar | null {
    return this.renderRoot.querySelector<TpFlowNodeToolbar>('tp-flow-node-toolbar.node-toolbar');
  }

  get #editorElement(): TpFlowEdgeEditor | null {
    return this.renderRoot.querySelector<TpFlowEdgeEditor>('tp-flow-edge-editor.edge-editor');
  }

  get #inspectorElement(): TpFlowInspector | null {
    return this.renderRoot.querySelector<TpFlowInspector>('tp-flow-inspector');
  }

  get #paletteElement(): TpFlowPalette | null {
    return this.renderRoot.querySelector<TpFlowPalette>('tp-flow-palette.palette');
  }

  // Client coordinates require a pane bounds read. Do this before writing the
  // viewport, grid and detail styles, which would otherwise force layout here.
  #syncNodeToolbar(viewport: FlowViewport): void {
    const toolbar = this.#toolbarElement;
    if (toolbar) {
      const node = this.#singleSelectedNode();
      const rect =
        node && (this.editable || this.#runRequests) && this.nodeToolbar !== false
          ? this.#view.nodeRect(node.id)
          : undefined;
      if (rect) {
        const origin = this.flowToScreen({ x: rect.x, y: rect.y });
        toolbar.setAnchor({
          x: origin.x,
          y: origin.y,
          width: rect.width * viewport.zoom,
          height: rect.height * viewport.zoom,
        });
        if (!toolbar.open) toolbar.open = true;
      } else if (toolbar.open || toolbar.anchor) {
        toolbar.setAnchor(null);
        toolbar.open = false;
      }
    }
  }

  /** Per-frame state of the minimap and edge editor (no layout reads). */
  #syncOverlays(viewport: FlowViewport): void {
    const model = this.#view;
    // The zoom field follows the view without re-rendering the root.
    if (viewport.zoom !== this.#publishedZoom) {
      this.#publishedZoom = viewport.zoom;
      for (const bar of this.#controlBars()) bar.zoom = viewport.zoom;
    }
    const minimap = this.#minimapElement;
    if (minimap) {
      const selected = new Set(this.selection.nodes);
      const nodes: { rect: FlowRect; tone?: string; selected?: boolean }[] = [];
      for (const node of model.nodes) {
        if (node.hidden) continue;
        const rect = model.nodeRect(node.id);
        if (!rect) continue;
        const tone = model.definitionOf(node)?.tone;
        nodes.push({
          rect,
          ...(tone ? { tone } : {}),
          ...(selected.has(node.id) ? { selected: true } : {}),
        });
      }
      minimap.setScene({
        bounds: model.bounds(),
        nodes,
        viewport: visibleRect(viewport, this.#size),
      });
    }
    const editor = this.#editorElement;
    if (editor) {
      const edge = this.#singleSelectedEdge();
      const path = edge ? this.#edgeLayer.paths.get(edge.id) : undefined;
      if (edge && path && this.editable) {
        editor.hidden = false;
        editor.edgeId = edge.id;
        editor.points = path.points;
        editor.waypoints = edge.waypoints ?? [];
        const refocus = this.#refocusWaypoint;
        if (refocus?.edgeId === edge.id) {
          this.#refocusWaypoint = undefined;
          void editor.updateComplete.then(() => {
            if (refocus.index >= 0) editor.focusWaypoint(refocus.index);
            else this.focusEdge(refocus.edgeId);
          });
        }
        editor.kind = model.edgeKind(edge);
        editor.zoom = viewport.zoom;
        editor.editable = true;
        editor.reconnectable = edge.reconnectable ?? true;
        const rendered = this.#edgeLayer.rendered.get(edge.id);
        editor.routed = rendered?.routed ?? false;
        if (rendered) {
          editor.sourceSide = rendered.source.side;
          editor.targetSide = rendered.target.side;
        }
        editor.label = this.#edgeAriaLabelOf(edge);
      } else if (!editor.hidden) {
        editor.hidden = true;
        editor.edgeId = '';
      }
    }
  }

  // ---- constituent events ------------------------------------------------------------------------

  #controlAction = (event: CustomEvent<FlowControlActionDetail>): void => {
    event.stopPropagation();
    const source = event.detail.sourceEvent ?? undefined;
    switch (event.detail.action) {
      case 'zoom-in':
        void this.zoomIn({ reason: 'trigger-press' });
        break;
      case 'zoom-out':
        void this.zoomOut({ reason: 'trigger-press' });
        break;
      case 'fit':
        void this.fitViewTo({ reason: 'trigger-press' });
        break;
      case 'lock':
        this.locked = !this.locked;
        break;
      case 'palette':
        this.#placing = undefined;
        if (this.setPaletteOpen(!this.paletteOpen, 'trigger-press', source) && this.paletteOpen)
          this.#focusPaletteWhenShown();
        break;
      case 'layout':
        this.layout(undefined, { sourceEvent: source });
        break;
      case 'undo':
        this.undo('trigger-press', source);
        break;
      case 'redo':
        this.redo('trigger-press', source);
        break;
      default:
        break;
    }
  };

  /** The zoom field: a typed level (Enter) or a menu choice (fit, a preset). */
  #zoomRequest = (event: CustomEvent<FlowZoomRequestDetail>): void => {
    event.stopPropagation();
    const { zoom, fit, sourceEvent } = event.detail;
    const reason: ChangeReason = sourceEvent?.type.startsWith('key') ? 'keyboard' : 'trigger-press';
    if (fit) void this.fitViewTo({ reason });
    else if (zoom !== undefined) void this.zoomTo(zoom, { reason });
  };

  #toolRequest = (event: CustomEvent<FlowToolRequestDetail>): void => {
    event.stopPropagation();
    this.setTool(event.detail.tool, 'trigger-press', event.detail.sourceEvent ?? undefined);
    this.requestUpdate();
  };

  #runAction = (event: CustomEvent<FlowRunActionDetail>): void => {
    event.stopPropagation();
    const { action, index } = event.detail;
    this.runTransport(action, index);
  };

  #minimapStep = (event: CustomEvent<FlowMinimapStepDetail>): void => {
    event.stopPropagation();
    const viewport = this.viewport;
    void this.setViewport(
      {
        x: viewport.x - event.detail.dx * viewport.zoom,
        y: viewport.y - event.detail.dy * viewport.zoom,
        zoom: viewport.zoom,
      },
      { duration: 0, reason: 'trigger-press' },
    );
  };

  #minimapPan = (event: CustomEvent<FlowMinimapPanDetail>): void => {
    event.stopPropagation();
    if (event.detail.phase === 'cancel') return;
    void this.setCenter(event.detail.center, { duration: 0, reason: 'drag' });
  };

  /**
   * An activated library item: at a pending anchor it inserts there; a pointer click arms
   * placement (the next pane press places it); the keyboard inserts at the uncovered center.
   */
  #paletteInsert = (event: CustomEvent<FlowPaletteInsertDetail>): void => {
    event.stopPropagation();
    const { type, mode } = event.detail;
    const source = event.detail.sourceEvent ?? undefined;
    const pending = this.#pendingInsert;
    if (!pending && mode === 'place') {
      this.#armPlacing(type, source);
      return;
    }
    this.#pendingInsert = undefined;
    const at = pending?.at ?? this.#viewportCenter();
    const id = this.#insertNode(type, at, 'item-press', source, pending?.source);
    if (this.palette !== 'menu') return;
    this.#menuInserted = id;
    this.setPaletteOpen(false, 'item-press', source);
  };

  /** A click armed a definition: the pane shows the placing cursor until a press places it. */
  #armPlacing(type: string, sourceEvent?: Event): void {
    const definition = this.schema?.nodes.find((item) => item.type === type);
    if (!definition || !this.editable) return;
    this.#placing = { type };
    if (this.palette === 'menu') this.setPaletteOpen(false, 'item-press', sourceEvent);
    this.#announcer.announce(
      fillTemplate(this.#resolvedStrings.announcePlacing, { label: definition.label }),
    );
    this.requestUpdate();
  }

  #disarmPlacing(): boolean {
    if (!this.#placing) return false;
    this.#placing = undefined;
    this.requestUpdate();
    return true;
  }

  /**
   * A drag from the library. The menu stays mounted (its chip is the drag source) but turns
   * see-through so the canvas shows; its overlay still takes the drag, which the root handles.
   */
  #paletteDragStart = (event: CustomEvent<{ sourceEvent: Event }>): void => {
    event.stopPropagation();
    this.#disarmPlacing();
    this.#pendingInsert = undefined;
    if (this.palette === 'menu') this.#setMenuDrag(true);
  };

  /** A drag that ended without a drop on the widget brings the menu back. */
  #paletteDragEnd = (event: Event): void => {
    event.stopPropagation();
    this.#setMenuDrag(false);
  };

  #setMenuDrag(dragging: boolean): void {
    this.#menuDrag = dragging;
    // Open, the menu's content lives in the Dialog's portal: the root's child holding the palette.
    this.#paletteElement?.closest('.root > *')?.toggleAttribute('data-flow-dragging', dragging);
  }

  /** While a drag from the menu runs, a drop anywhere on the widget places the node there. */
  #rootDragOver = (event: DragEvent): void => {
    if (!this.#menuDrag || !event.dataTransfer?.types.includes(PALETTE_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  #rootDrop = (event: DragEvent): void => {
    if (!this.#menuDrag) return;
    const type = event.dataTransfer?.getData(PALETTE_DRAG_TYPE);
    this.#setMenuDrag(false);
    if (!type || !this.editable) return;
    event.preventDefault();
    const at = this.screenToFlow({ x: event.clientX, y: event.clientY });
    this.#menuInserted = this.#insertNode(type, at, 'pointer', event);
    this.setPaletteOpen(false, 'item-press', event);
  };

  /**
   * The menu closed (its events stop at the widget boundary): an inserted node takes focus, an
   * armed placement the canvas.
   */
  #paletteFinalFocus = (): HTMLElement | null => {
    const id = this.#menuInserted;
    this.#menuInserted = undefined;
    // An armed placement continues on the canvas, where Escape cancels it.
    if (this.#placing) return this.#canvas ?? null;
    if (!id || !this.#model.getNode(id)) return null;
    this.#setFocusedNode(id);
    this.#frameNow();
    return this.#nodeLayer.hostOf(id) ?? null;
  };

  /** Escape or Close in the library: an armed placement is dropped first, then it closes. */
  #paletteClose = (event: CustomEvent<{ sourceEvent?: Event }>): void => {
    event.stopPropagation();
    if (this.#disarmPlacing()) return;
    this.#pendingInsert = undefined;
    const source = event.detail?.sourceEvent;
    this.setPaletteOpen(
      false,
      source instanceof KeyboardEvent ? 'escape-key' : 'close-action',
      source,
    );
    this.focus();
  };

  #canvasDragOver = (event: DragEvent): void => {
    if (!this.editable || !event.dataTransfer?.types.includes(PALETTE_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  #canvasDrop = (event: DragEvent): void => {
    const type = event.dataTransfer?.getData(PALETTE_DRAG_TYPE);
    if (!type || !this.editable) return;
    event.preventDefault();
    this.#disarmPlacing();
    this.#insertNode(
      type,
      this.screenToFlow({ x: event.clientX, y: event.clientY }),
      'pointer',
      event,
    );
  };

  /** Flow point at the center of the pane the sidebars leave uncovered. */
  #viewportCenter(): FlowPoint {
    const viewport = this.viewport;
    const covered = this.#coveredSides();
    const centerX = (covered.left + this.#size.width - covered.right) / 2;
    return {
      x: (centerX - viewport.x) / viewport.zoom,
      y: (this.#size.height / 2 - viewport.y) / viewport.zoom,
    };
  }

  /** Inserts a node of a schema type centered at a flow point, optionally connecting it. */
  #insertNode(
    type: string,
    at: FlowPoint,
    reason: ChangeReason,
    sourceEvent?: Event,
    source?: ConnectionStartInfo,
  ): string | undefined {
    const definition = this.schema?.nodes.find((item) => item.type === type);
    if (!definition || !this.editable) return undefined;
    const size = definition.size ?? DEFAULT_NODE_SIZE_BY_SHAPE[definition.shape ?? 'card'];
    let position = { x: at.x - size.width / 2, y: at.y - size.height / 2 };
    if (this.snap && this.snapGrid > 0)
      position = snapPoint(position, [this.snapGrid, this.snapGrid]);
    const data: Record<string, unknown> = {};
    for (const property of definition.properties ?? [])
      if (property.default !== undefined) data[property.key] = property.default;
    // Into the expanded group under the point, else the group the view shows.
    const parentId = this.#view.groupAt(at) ?? this.#scopeId;
    if (parentId !== undefined) position = this.#model.toRelativePosition(position, parentId);
    const [id] = this.addNodes(
      [{ type, position, data, ...(parentId !== undefined ? { parentId } : {}) }],
      reason,
    );
    if (!id) return undefined;
    if (source) {
      const ports = definition.ports.filter(
        (port) => port.direction !== source.direction && !port.hidden,
      );
      for (const port of ports) {
        const connection: FlowConnection =
          source.direction === 'output'
            ? { source: source.nodeId, target: id, targetPort: port.id }
            : { source: id, target: source.nodeId, sourcePort: port.id };
        if (source.portId !== undefined) {
          if (source.direction === 'output') connection.sourcePort = source.portId;
          else connection.targetPort = source.portId;
        }
        if (this.connect(connection, {}, 'connect', sourceEvent)) break;
      }
    }
    this.#selectionState.set({ nodes: [id], edges: [] }, reason, sourceEvent, {
      metadata: { surface: 'palette' },
    });
    void this.focusNode(id, { reveal: true });
    return id;
  }

  #inspectorChange = (event: CustomEvent<FlowInspectorChangeDetail>): void => {
    event.stopPropagation();
    const { nodeId, key, value, reason } = event.detail;
    const node = this.#model.getNode(nodeId);
    if (!node || !this.editable) return;
    this.propose(
      [{ type: 'node-data', id: nodeId, data: { ...node.data, [key]: value } }],
      reason,
      { surface: 'inspector', nodeId, property: key },
      event.detail.sourceEvent ?? undefined,
    );
  };

  #inspectorCommit = (event: CustomEvent<FlowInspectorCommitDetail>): void => {
    event.stopPropagation();
    this.commit('input', event.detail.sourceEvent ?? undefined, {
      surface: 'inspector',
      nodeId: event.detail.nodeId,
    });
  };

  #inspectorFocusEdge = (event: CustomEvent<FlowInspectorFocusEdgeDetail>): void => {
    event.stopPropagation();
    this.focusEdge(event.detail.edgeId, {
      focusVisible: surfaceInteraction(event.detail.sourceEvent) === 'keyboard',
    });
  };

  /** The inspector's enter or exit motion finished (Dialog's `tp-open-change-complete`). */
  #inspectorPresence = (event: CustomEvent<FlowInspectorPresenceDetail>): void => {
    event.stopPropagation();
    this.emit('tp-open-change-complete', { open: event.detail.open, surface: 'inspector' });
  };

  #inspectorClose = (event: CustomEvent<{ sourceEvent?: Event }>): void => {
    event.stopPropagation();
    this.#inspectorState.set(false, 'close-action', event.detail?.sourceEvent, {
      metadata: { surface: 'inspector' },
    });
    const node = this.#singleSelectedNode();
    if (node) void this.focusNode(node.id);
  };

  // ---- resize, waypoints, reconnect --------------------------------------------------------------

  #nodeResize = (event: CustomEvent<FlowNodeResizeDetail & { nodeId: string }>): void => {
    event.stopPropagation();
    const detail = event.detail;
    const model = this.#model;
    if (detail.phase === 'start') {
      const node = model.getNode(detail.nodeId);
      const rect = model.nodeRect(detail.nodeId);
      if (!node || !rect || !this.editable) return;
      const definition = model.definitionOf(node);
      this.#resize = {
        id: node.id,
        start: { x: node.position.x, y: node.position.y, width: rect.width, height: rect.height },
        min: definition?.minSize ?? { width: 48, height: 32 },
        max: definition?.maxSize,
        transaction: model.transaction({ label: 'resize', reason: 'drag' }),
      };
      // A group never shrinks past its members; a start or top resize keeps them in place.
      this.#groupResize = model.isGroup(node) ? groupResizeSnapshot(model, node.id) : undefined;
      return;
    }
    const session = this.#resize;
    if (!session) return;
    const reason: ChangeReason = detail.input === 'keyboard' ? 'keyboard' : 'drag';
    if (detail.phase === 'move' || detail.phase === 'end') {
      const zoom = this.viewport.zoom || 1;
      const dx = detail.dx / zoom;
      const dy = detail.dy / zoom;
      const { start, min, max } = session;
      const left = detail.corner.endsWith('left');
      const top = detail.corner.startsWith('top');
      let width = left ? start.width - dx : start.width + dx;
      let height = top ? start.height - dy : start.height + dy;
      if (detail.shiftKey) {
        const ratio = start.width / start.height || 1;
        if (Math.abs(width - start.width) >= Math.abs(height - start.height) * ratio)
          height = width / ratio;
        else width = height * ratio;
      }
      width = Math.max(min.width, max ? Math.min(max.width, width) : width);
      height = Math.max(min.height, max ? Math.min(max.height, height) : height);
      if (this.snap && this.snapGrid > 0) {
        width = Math.round(width / this.snapGrid) * this.snapGrid;
        height = Math.round(height / this.snapGrid) * this.snapGrid;
      }
      let changes: FlowChange[] = [{ type: 'node-size', id: session.id, size: { width, height } }];
      if (left || top)
        changes.push({
          type: 'node-position',
          id: session.id,
          position: {
            x: left ? start.x + (start.width - width) : start.x,
            y: top ? start.y + (start.height - height) : start.y,
          },
        });
      const group = this.#groupResize;
      if (group) {
        const rect = {
          x: left ? group.rect.x + (start.width - width) : group.rect.x,
          y: top ? group.rect.y + (start.height - height) : group.rect.y,
          width,
          height,
        };
        changes =
          groupResizeChanges(model, { id: session.id, rect, snapshot: group })?.changes ?? [];
      }
      this.#lane.withProposal(
        {
          ...(detail.sourceEvent ? { sourceEvent: detail.sourceEvent } : {}),
          metadata: { surface: 'node', nodeId: session.id },
        },
        () =>
          session.transaction.apply(
            changes,
            group ? { reason, clamp: false, cascade: false } : { reason },
          ),
      );
    }
    if (detail.phase === 'end') {
      this.#resize = undefined;
      this.#groupResize = undefined;
      if (detail.dx === 0 && detail.dy === 0) session.transaction.rollback(reason);
      else {
        session.transaction.commit();
        this.commit(reason, detail.sourceEvent ?? undefined, {
          surface: 'node',
          nodeId: session.id,
        });
      }
    } else if (detail.phase === 'cancel') {
      this.#resize = undefined;
      this.#groupResize = undefined;
      this.#lane.withProposal({ metadata: { surface: 'node', nodeId: session.id } }, () =>
        session.transaction.rollback('escape-key'),
      );
      this.#lane.commit('escape-key');
    }
  };

  #waypointsOf(edgeId: string): FlowPoint[] {
    return [...(this.#model.getEdge(edgeId)?.waypoints ?? [])];
  }

  #edgeWaypoint = (event: CustomEvent<FlowEdgeWaypointDetail>): void => {
    event.stopPropagation();
    const detail = event.detail;
    const edgeId = this.#editorElement?.edgeId;
    if (!edgeId || !this.editable) return;
    const reason: ChangeReason = detail.input === 'keyboard' ? 'keyboard' : 'drag';
    if (detail.phase === 'start') {
      this.#waypointTransaction = this.#model.transaction({ label: 'waypoint', reason });
      return;
    }
    const transaction = this.#waypointTransaction;
    if (!transaction) return;
    if (detail.phase === 'move' || detail.phase === 'end') {
      const waypoints = this.#waypointsOf(edgeId);
      let point = { x: detail.point.x, y: detail.point.y };
      if (this.snap && this.snapGrid > 0) point = snapPoint(point, [this.snapGrid, this.snapGrid]);
      waypoints[detail.index] = point;
      this.#lane.withProposal(
        {
          ...(detail.sourceEvent ? { sourceEvent: detail.sourceEvent } : {}),
          metadata: { surface: 'edge', edgeId },
        },
        () => transaction.apply([{ type: 'edge-waypoints', id: edgeId, waypoints }], { reason }),
      );
    }
    if (detail.phase === 'end') {
      this.#waypointTransaction = undefined;
      transaction.commit();
      this.commit(reason, detail.sourceEvent ?? undefined, { surface: 'edge', edgeId });
    } else if (detail.phase === 'cancel') {
      this.#waypointTransaction = undefined;
      this.#lane.withProposal({ metadata: { surface: 'edge', edgeId } }, () =>
        transaction.rollback('escape-key'),
      );
      this.#lane.commit('escape-key');
    }
  };

  #edgeWaypointRemove = (event: CustomEvent<FlowEdgeWaypointRemoveDetail>): void => {
    event.stopPropagation();
    const edgeId = this.#editorElement?.edgeId;
    if (!edgeId || !this.editable) return;
    const waypoints = this.#waypointsOf(edgeId);
    waypoints.splice(event.detail.index, 1);
    const result = this.propose(
      [{ type: 'edge-waypoints', id: edgeId, waypoints: waypoints.length ? waypoints : undefined }],
      'keyboard',
      { surface: 'edge', edgeId },
      event.detail.sourceEvent ?? undefined,
    );
    if (!result.applied) return;
    this.commit('keyboard', event.detail.sourceEvent ?? undefined, { surface: 'edge', edgeId });
    // The next waypoint (else the previous one) becomes the selected handle, so the next Delete
    // shows its target; with none left, focus returns to the edge.
    this.#refocusWaypoint = {
      edgeId,
      index: Math.min(event.detail.index, waypoints.length - 1),
    };
    this.#schedule();
  };

  #edgeSegment = (event: CustomEvent<FlowEdgeSegmentDetail>): void => {
    event.stopPropagation();
    const detail = event.detail;
    const editor = this.#editorElement;
    const edgeId = editor?.edgeId;
    if (!editor || !edgeId || !this.editable) return;
    const reason: ChangeReason = detail.input === 'keyboard' ? 'keyboard' : 'drag';
    if (detail.phase === 'start') {
      const a = editor.points[detail.index];
      const b = editor.points[detail.index + 1];
      if (!a || !b) return;
      this.#segment = { waypoints: this.#waypointsOf(edgeId), a: { ...a }, b: { ...b } };
      this.#waypointTransaction = this.#model.transaction({ label: 'segment', reason });
      return;
    }
    const transaction = this.#waypointTransaction;
    const segment = this.#segment;
    if (!transaction || !segment) return;
    if (detail.phase === 'move' || detail.phase === 'end') {
      const path = this.#edgeLayer.paths.get(edgeId);
      const shift = (point: FlowPoint): FlowPoint =>
        detail.axis === 'x'
          ? { x: point.x + detail.offset, y: point.y }
          : { x: point.x, y: point.y + detail.offset };
      const same = (a: FlowPoint, b: FlowPoint) =>
        Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;
      let waypoints = segment.waypoints.filter(
        (point) => !same(point, segment.a) && !same(point, segment.b),
      );
      const base = path?.points ?? [segment.a, segment.b];
      waypoints = insertWaypoint(base, waypoints, shift(segment.a));
      waypoints = insertWaypoint(base, waypoints, shift(segment.b));
      this.#lane.withProposal(
        {
          ...(detail.sourceEvent ? { sourceEvent: detail.sourceEvent } : {}),
          metadata: { surface: 'edge', edgeId },
        },
        () => transaction.apply([{ type: 'edge-waypoints', id: edgeId, waypoints }], { reason }),
      );
    }
    if (detail.phase === 'end') {
      this.#waypointTransaction = undefined;
      this.#segment = undefined;
      transaction.commit();
      this.commit(reason, detail.sourceEvent ?? undefined, { surface: 'edge', edgeId });
    } else if (detail.phase === 'cancel') {
      this.#waypointTransaction = undefined;
      this.#segment = undefined;
      this.#lane.withProposal({ metadata: { surface: 'edge', edgeId } }, () =>
        transaction.rollback('escape-key'),
      );
      this.#lane.commit('escape-key');
    }
  };

  /** The connection start that keeps an edge's other end while `end` is re-targeted. */
  #reconnectStart(edgeId: string, end: 'source' | 'target'): ConnectionStart | undefined {
    const edge = this.#model.getEdge(edgeId);
    if (!edge) return undefined;
    // Inside a group, the kept end on the group itself is its terminal's port.
    const scope = this.#scopeId;
    const fixed: ConnectionStartInfo =
      end === 'target'
        ? {
            nodeId: edge.source === scope ? flowTerminalId(scope, 'inputs') : edge.source,
            portId: edge.sourcePort,
            direction: 'output',
          }
        : {
            nodeId: edge.target === scope ? flowTerminalId(scope, 'outputs') : edge.target,
            portId: edge.targetPort,
            direction: 'input',
          };
    return { ...fixed, reconnect: { edgeId, end } };
  }

  /**
   * Enter or Space on a reconnect anchor starts a keyboard reconnect: the arrows cycle the
   * valid sockets (each announced), Enter or Space on the anchor confirms (a button keeps its
   * activation keys, so the canvas never sees them) and Escape cancels.
   */
  #edgeReconnectKey = (event: CustomEvent<FlowEdgeReconnectKeyDetail>): void => {
    event.stopPropagation();
    const edgeId = this.#editorElement?.edgeId;
    const arbiter = this.#arbiter;
    if (!edgeId || !arbiter || !this.editable) return;
    const pending = arbiter.connection;
    if (pending) {
      if (pending.mode === 'keyboard') pending.confirm(event.detail.sourceEvent);
      else pending.cancel();
      arbiter.finishConnection();
      event.preventDefault();
      return;
    }
    const start = this.#reconnectStart(edgeId, event.detail.end);
    const session = start ? arbiter.startConnection(start, 'keyboard') : undefined;
    if (!session) return;
    event.preventDefault();
    if (!session.cycle(1)) {
      session.cancel();
      arbiter.finishConnection();
    }
  };

  #edgeReconnect = (event: CustomEvent<FlowEdgeReconnectDetail>): void => {
    event.stopPropagation();
    const detail = event.detail;
    const edgeId = this.#editorElement?.edgeId;
    const arbiter = this.#arbiter;
    if (!edgeId || !arbiter || !this.editable) return;
    if (detail.phase === 'start') {
      const start = this.#reconnectStart(edgeId, detail.end);
      if (!start) return;
      this.#reconnectSession = arbiter.startConnection(start, 'pointer');
      this.#reconnectSession?.moveTo(detail.point);
      return;
    }
    const session = this.#reconnectSession;
    if (!session) return;
    if (detail.phase === 'move') session.moveTo(detail.point);
    else if (detail.phase === 'end') {
      session.moveTo(detail.point);
      session.end(detail.sourceEvent, true);
      arbiter.finishConnection();
      this.#reconnectSession = undefined;
    } else {
      session.cancel();
      arbiter.finishConnection();
      this.#reconnectSession = undefined;
    }
  };

  // ---- routing ------------------------------------------------------------------------------

  /** Routes every routable edge now (synchronously) and returns the number of routes. */
  routeEdges(): number {
    const planner = this.#planner;
    if (!planner) return 0;
    planner.invalidateAll();
    while (!planner.run(50).done) {
      // resumable steps until the dirty set drains
    }
    this.#schedule();
    return planner.routes.size;
  }

  /** The routing planner's current routes by edge id (empty without a planner). */
  get routes(): ReadonlyMap<string, FlowEdgePath> {
    return this.#planner?.routes ?? new Map();
  }

  #syncRouter(): void {
    this.#disposePlanner();
    const router = this.router;
    if (router === 'none') {
      this.#edgeLayer.invalidate();
      this.#schedule();
      return;
    }
    const options: FlowRoutingPlannerOptions =
      router === 'orthogonal' ? { kinds: 'all' } : router === 'auto' ? {} : { router };
    const planner = createRoutingPlanner(this.#routingSource(), options);
    this.#planner = planner;
    this.#unsubscribePlanner = planner.subscribe((ids) => this.#routesUpdated(planner, ids));
    this.#schedule();
  }

  #disposePlanner(): void {
    this.#unsubscribePlanner?.();
    this.#unsubscribePlanner = undefined;
    this.#planner?.dispose();
    this.#planner = undefined;
    this.#pendingPaths.clear();
  }

  #routesUpdated(planner: FlowRoutingPlanner, ids: readonly string[]): void {
    for (const id of ids) {
      const route = planner.routes.get(id);
      if (route) this.#pendingPaths.set(id, route);
      else this.#pendingPaths.delete(id);
    }
  }

  /**
   * The graph surface the planner reads, scoped like the canvas (members of collapsed groups and
   * other scopes are not obstacles); endpoints resolve like the edge layer's, an end on the scope
   * group at its terminal. The planner is rebuilt when the scope or a collapsed state changes.
   */
  #routingSource(): FlowRoutingSource {
    const model = this.#model;
    const view = this.#view;
    const scope = this.#scopeId;
    const empty: FlowRect = { x: 0, y: 0, width: 0, height: 0 };
    return {
      get nodes() {
        return view.nodes;
      },
      get edges() {
        return view.edges;
      },
      get schema() {
        return model.schema;
      },
      getEdge: (id) => view.getEdge(id),
      getNode: (id) => view.getNode(id),
      definitionOf: (node) => view.definitionOf(node),
      nodeRect: (id) => view.nodeRect(id) ?? empty,
      endpoints: (edge) =>
        scope !== undefined && (edge.source === scope || edge.target === scope)
          ? view.endpoints(edge)
          : model.endpoints(edge, 'orthogonal'),
      subscribe: (listener) => view.subscribe(listener),
      children: (id) => model.children(id),
    };
  }

  #rendererHost(): FlowRenderHost | null {
    const element = this.#edgesContainer;
    const view = this.ownerDocument.defaultView;
    if (!element || !view) return null;
    const size = (): FlowSize => this.#size;
    const viewport = (): FlowViewport => this.viewport;
    const reducedMotion = (): boolean => this.#reducedMotion();
    return {
      element,
      window: view,
      id: this.flowId,
      get size() {
        return size();
      },
      get devicePixelRatio() {
        return view.devicePixelRatio;
      },
      get viewport() {
        return viewport();
      },
      get reducedMotion() {
        return reducedMotion();
      },
      get forcedColors() {
        return view.matchMedia('(forced-colors: active)').matches;
      },
      token: (name) => getComputedStyle(this).getPropertyValue(name).trim(),
      requestRender: () => this.#schedule(),
    };
  }

  #reducedMotion(): boolean {
    return resolvesReducedMotion(this);
  }

  // ---- frames: culling, measurement, layers ---------------------------------------------------

  #schedule(): void {
    if (this.#frame || !this.#scheduler || !this.hasUpdated) return;
    this.#frame = this.#scheduler.animationFrame((time) => {
      this.#frame = undefined;
      this.#adaptCreateCap(time);
      this.#frameNow();
    });
  }

  /** Runs one more frame once the viewport has been quiet for the settle window. */
  #settleFrame(): void {
    if (this.#settleTimer || !this.#scheduler) return;
    const delay = Math.max(0, this.#movedAt + VIEW_SETTLE_MS - performance.now());
    this.#settleTimer = this.#scheduler.timeout(() => {
      this.#settleTimer = undefined;
      if (performance.now() - this.#movedAt < VIEW_SETTLE_MS) this.#settleFrame();
      else this.#schedule();
    }, delay + 1);
  }

  #adaptCreateCap(time: number): void {
    const last = this.#lastFrameAt;
    this.#lastFrameAt = time;
    if (!last || !this.#createdLastFrame) return;
    const interval = time - last;
    if (interval > FRAME_SLOW_MS)
      this.#createCap = Math.max(CREATE_PER_FRAME_MIN, Math.floor(this.#createCap / 2));
    else if (interval <= FRAME_FAST_MS)
      this.#createCap = Math.min(CREATE_PER_FRAME_MAX, this.#createCap + 1);
  }

  // Only the viewport owner can take this path. Model, selection, resize and template
  // changes still run a full frame. Reuse the last overscan while it covers the screen,
  // then release the surplus once at rest. A zoom-in and reversal inside that same
  // region need no slot changes or new endpoint queries.
  #coverage: FlowRect | undefined;
  #frameLod: FlowLod | undefined;
  #viewportFrame(): void {
    const viewport = this.viewport;
    const coverage = this.#coverage;
    if (this.#framedViewport && this.lod === this.#frameLod) {
      const visible = visibleRect(viewport, this.#size);
      const covered = this.virtualize ? coverage && rectContains(coverage, visible) : !coverage;
      if (covered || this.#viewportOwner.active) {
        // Wheel bursts can deliver multiple deltas before a paint. Apply every transform,
        // but only materialize the latest visible region once per animation frame.
        if (!covered) this.#schedule();
        this.#framedViewport = viewport;
        this.#movedAt = performance.now();
        this.#settleFrame();
        this.#syncViewport(viewport);
        return;
      }
    }
    this.#updateLayers();
  }

  #syncViewport(viewport: FlowViewport): void {
    this.#edgeLayer.setViewport(viewport);
    this.#backgroundElement?.setViewport(viewport);
    this.#syncOverlays(viewport);
  }

  #frameNow(): void {
    if (!this.hasUpdated) return;
    this.#syncNodeToolbar(this.viewport);
    this.#updateLayers();
  }

  #updateLayers(): void {
    if (!this.hasUpdated) return;
    if (this.#routerStale) {
      this.#routerStale = false;
      this.#syncRouter();
    }
    const model = this.#view;
    const viewport = this.viewport;
    const wanted = new Set<string>();
    // Moving means the viewport changed within the settle window, not just since the last call:
    // a frame callback that runs before this frame's pan write must not count as settled.
    const now = performance.now();
    if (viewport !== this.#framedViewport) {
      if (this.#framedViewport) this.#movedAt = now;
      this.#framedViewport = viewport;
    }
    const moving = now - this.#movedAt < VIEW_SETTLE_MS;
    if (moving) this.#settleFrame();
    this.#frameLod = this.lod;
    this.#coverage = undefined;
    let margin = 0;
    if (this.virtualize && this.#size.width > 0) {
      const visible = visibleRect(viewport, this.#size);
      margin = Math.max(visible.width, visible.height) * OVERSCAN;
      const expanded = expandRect(visible, margin);
      this.#coverage = expanded;
      // Give visible shells first use of the creation budget. Otherwise a backlog of
      // unmeasured offscreen nodes can consume every frame before any control appears.
      let budget = MATERIALIZE_PER_FRAME;
      for (const id of model.nodesInRect(expanded)) {
        wanted.add(id);
        if (budget && this.lod === 'high' && this.#nodeLayer.hostOf(id)?.lod === 'low') budget = 0;
      }
      // Offscreen measurements settle edge endpoints once the viewport is quiet.
      let pending = false;
      if (!moving)
        for (const node of model.nodes) {
          if (node.hidden || wanted.has(node.id) || this.#nodeLayer.isMeasured(node.id)) continue;
          if (this.lod === 'low' && model.definitionOf(node)?.shape !== 'panel') continue;
          if (budget === 0) {
            pending = true;
            break;
          }
          wanted.add(node.id);
          budget -= 1;
        }
      if (pending) this.#schedule();
    } else {
      for (const node of model.nodes) if (!node.hidden) wanted.add(node.id);
    }
    // Only shapes that can represent their layout with a shell defer their body.
    const provisional = moving && this.virtualize && this.lod !== 'low';
    this.#sliceCreation(wanted, viewport, provisional);
    this.#nodeLayer.update(wanted, { provisional });
    // Keep mounted panels intact during navigation. Once quiet, share the creation budget
    // with detail changes, allowing at least one even while a large zoom-out adds shells.
    if (!moving) {
      const { changed, pending } = this.#nodeLayer.reconcileDetail(
        Math.max(1, this.#createCap - this.#createdLastFrame),
      );
      this.#createdLastFrame += changed;
      if (pending) this.#schedule();
    }
    const visibleNodes = this.#nodeLayer.visibleIds;
    const edgeIds = new Set<string>();
    if (this.#coverage) {
      const expanded = this.#coverage;
      // A wire and its focus proxy can outlive both node hosts. Keep existing
      // paths for one more margin so reversing a zoom doesn't rebuild them.
      const keep = expandRect(expanded, margin);
      // Inside a group, an end on the group itself is drawn at its terminal.
      const scope = this.#scopeId;
      const inputs = scope === undefined ? undefined : flowTerminalId(scope, 'inputs');
      const outputs = scope === undefined ? undefined : flowTerminalId(scope, 'outputs');
      for (const edge of model.edges) {
        if (!this.#readyEdge(edge)) continue;
        if (
          visibleNodes.has(edge.source === scope ? inputs! : edge.source) ||
          visibleNodes.has(edge.target === scope ? outputs! : edge.target)
        ) {
          edgeIds.add(edge.id);
          continue;
        }
        const cached = this.#edgeLayer.bboxOf(edge.id);
        const bbox = cached ?? this.#edgeBounds(edge);
        if (bbox && rectsIntersect(bbox, cached ? keep : expanded)) edgeIds.add(edge.id);
      }
    } else for (const edge of model.edges) if (this.#readyEdge(edge)) edgeIds.add(edge.id);
    // Routing and then nudging run in budgeted slices; a frame with no dirty edge can still owe
    // the rest of a nudge.
    if (this.#planner?.pending) {
      const progress = this.#planner.run(ROUTE_BUDGET_MS);
      if (!progress.done) this.#schedule();
    }
    // A terminal placed automatically moves when it is measured (its size sets its offset from
    // the members); re-placing its host only writes when the position changed.
    const terminals = this.#view.terminalIds;
    if (terminals.length) {
      this.#nodeLayer.reposition(terminals);
      const fit = this.#scopeFit;
      if (fit) {
        if (terminals.every((id) => this.#nodeLayer.isMeasured(id)) || now > fit.until) {
          this.#scopeFit = undefined;
          void this.fitViewTo({ reason: fit.reason });
        } else this.#schedule();
      }
    } else if (this.#scopeFit) {
      const fit = this.#scopeFit;
      this.#scopeFit = undefined;
      void this.fitViewTo({ reason: fit.reason });
    }
    this.#edgeLayer.update(edgeIds);
    this.#syncViewport(viewport);
    const root = this.#root;
    if (root) {
      const lod = this.lod;
      if (this.getAttribute('data-lod') !== lod) this.setAttribute('data-lod', lod);
      const empty = this.#model.nodes.length === 0;
      if (root.hasAttribute('data-empty') !== empty) root.toggleAttribute('data-empty', empty);
    }
  }

  /**
   * Keeps at most the current creation cap of not-yet-materialized nodes in `wanted`, nearest
   * to the view center first; the rest are created on the following frames.
   */
  #sliceCreation(wanted: Set<string>, viewport: FlowViewport, shells = false): void {
    this.#createdLastFrame = 0;
    if (!this.virtualize) return;
    const fresh: string[] = [];
    for (const id of wanted) if (!this.#nodeLayer.hostOf(id)) fresh.push(id);
    // Shells are cheaper to render, but a brand-new element still costs its construction:
    // they get a larger share of the same adaptive cap, not a flat allowance.
    const onlyShells =
      (this.lod === 'low' || shells) &&
      fresh.every((id) => this.#view.definitionOf(id)?.shape !== 'panel');
    const cap = onlyShells
      ? Math.min(CREATE_SHELLS_PER_FRAME, this.#createCap * 2)
      : this.#createCap;
    this.#createdLastFrame = Math.min(fresh.length, cap);
    if (fresh.length <= cap) return;
    const center = {
      x: (this.#size.width / 2 - viewport.x) / viewport.zoom,
      y: (this.#size.height / 2 - viewport.y) / viewport.zoom,
    };
    const distance = (id: string): number => {
      const rect = this.#view.nodeRect(id);
      if (!rect) return Infinity;
      const dx = rect.x + rect.width / 2 - center.x;
      const dy = rect.y + rect.height / 2 - center.y;
      return dx * dx + dy * dy;
    };
    const ranked = fresh.map((id) => [id, distance(id)] as const).sort((a, b) => a[1] - b[1]);
    for (let index = cap; index < ranked.length; index += 1) wanted.delete(ranked[index]![0]);
    this.#schedule();
  }

  // Panels attach wires to rows. The model's evenly spaced fallback ports are useful
  // to layout but would give the renderer a different path on each endpoint's first paint.
  #readyEdge(edge: FlowEdge): boolean {
    return !edge.hidden && !this.#awaitingPanel(edge.source) && !this.#awaitingPanel(edge.target);
  }

  #awaitingPanel(id: string): boolean {
    return !this.#nodeLayer.isMeasured(id) && this.#view.definitionOf(id)?.shape === 'panel';
  }

  #edgeBounds(edge: FlowEdge): FlowRect | undefined {
    const view = this.#view;
    const scope = this.#scopeId;
    const source = view.nodeRect(
      edge.source === scope ? flowTerminalId(scope, 'inputs') : edge.source,
    );
    const target = view.nodeRect(
      edge.target === scope ? flowTerminalId(scope, 'outputs') : edge.target,
    );
    if (!source || !target) return undefined;
    const x = Math.min(source.x, target.x);
    const y = Math.min(source.y, target.y);
    return {
      x,
      y,
      width: Math.max(source.x + source.width, target.x + target.width) - x,
      height: Math.max(source.y + source.height, target.y + target.height) - y,
    };
  }

  #measured(id: string, size: FlowSize, ports: FlowPortGeometry[]): void {
    // Terminals keep their measurement in the view, document nodes in the model.
    this.#view.measure(id, size, ports);
    if (this.fitView && !this.#fitted && !this.#userPanned && !this.#viewportState.controlled)
      this.#tryInitialFit();
  }

  #tryInitialFit(): void {
    if (!this.fitView || this.#fitted || this.#userPanned || this.#viewportState.controlled) return;
    if (!this.#size.width || !this.#size.height) return;
    const model = this.#view;
    const visible = this.#nodeLayer.visibleIds;
    if (!visible.size) return;
    if (
      model.nodes.some(
        (node) => !node.hidden && visible.has(node.id) && !this.#nodeLayer.isMeasured(node.id),
      )
    )
      return;
    const bounds = model.bounds();
    if (!bounds.width && !bounds.height) return;
    this.#fitted = true;
    const target = this.#fitTarget(bounds, this.fitPadding, Math.min(1, this.maxZoom));
    if (this.#proposeViewport(target, 'window-resize', null, false))
      this.#viewportOwner.apply(this.viewport);
  }

  #sizeChanged(): void {
    // The initial fit runs once the pane has a size; later resizes (window changes) keep the
    // user's viewport instead of re-fitting mid-gesture.
    this.#frameNow();
    this.#tryInitialFit();
  }

  /**
   * Pane pixels the floating sidebars cover at each physical side (the palette at the inline
   * start, an open inspector at the inline end), each with its inset.
   */
  #coveredSides(): { left: number; right: number } {
    const canvas = this.#canvas?.getBoundingClientRect();
    if (!canvas) return { left: 0, right: 0 };
    const covered = { left: 0, right: 0 };
    const sidebars = [
      this.palette === 'sidebar' && this.paletteOpen ? this.#paletteElement : null,
      this.inspectorOpen ? this.#inspectorElement : null,
    ] as const;
    for (const sidebar of sidebars) {
      if (!sidebar || sidebar.hidden) continue;
      const rect = sidebar.getBoundingClientRect();
      if (!rect.width) continue;
      if (rect.left - canvas.left < canvas.right - rect.right)
        covered.left = Math.max(covered.left, rect.right - canvas.left);
      else covered.right = Math.max(covered.right, canvas.right - rect.left);
    }
    return covered;
  }

  /** The viewport fitting bounds into the pane the sidebars leave uncovered, centered there. */
  #fitTarget(bounds: FlowRect, padding: number, maxZoom: number): FlowViewport {
    const covered = this.#coveredSides();
    const target = viewportForBounds(
      bounds,
      {
        width: Math.max(1, this.#size.width - covered.left - covered.right),
        height: this.#size.height,
      },
      { minZoom: this.minZoom, maxZoom: Math.max(this.minZoom, maxZoom), padding: `${padding}px` },
    );
    return { ...target, x: target.x + covered.left };
  }

  #bindNode(host: TpFlowNode, node: FlowNode): void {
    const view = this.#view;
    const definition = view.definitionOf(node);
    if (!definition && !this.#unknownTypes.has(node.type)) {
      this.#unknownTypes.add(node.type);
      this.diagnose(
        'flow-schema',
        `No node definition for type "${node.type}"; a card is rendered from the node data.`,
      );
    }
    host.node = node;
    host.definition = definition;
    host.template = this.nodeTemplates[node.type];
    host.propertyControls = this.propertyControls;
    host.icons = this.icons;
    host.tones = this.#dataTypeTones();
    host.strings = this.#resolvedStrings;
    host.ports = this.mode === 'view' && !this.showPorts ? [] : view.ports(node.id);
    host.portStates = this.#portStatesOf(node.id);
    host.status = this.#runNode(node.id);
    host.issues = this.#nodeIssues.get(node.id) ?? NO_ISSUES;
    host.accessibleName = this.#nodeAriaLabel(node, definition);
    host.selected = this.selection.nodes.includes(node.id);
    host.focused = this.#focusedNode === node.id;
    host.editable = this.editable;
    host.connectable = this.editable && node.connectable !== false;
    host.disabled = this.effectiveDisabled;
    host.readOnly = this.readOnly || this.mode === 'view';
    host.showPortLabels = this.showPortLabels;
    const direction = this.#model.layoutDirection;
    host.layoutDirection = direction === 'vertical' ? 'vertical' : 'horizontal';
    // Groups: the collapsed state, the direct member count (the node names and badges it) and
    // the drop mark; a terminal stands for one side of the current group's interface.
    const group = this.#model.isGroup(node);
    host.collapsed = group && Boolean(node.collapsed);
    host.memberCount = group ? this.#model.children(node.id).length : 0;
    host.terminal = view.isTerminal(node.id) ? parseFlowTerminalId(node.id)?.kind : undefined;
    host.dropTarget = this.#dropTarget === node.id;
  }

  #hostAdded(host: TpFlowNode): void {
    host.addEventListener('focus', this.#nodeFocus);
    host.addEventListener('blur', this.#nodeBlur);
  }

  #nodeFocus = (event: FocusEvent): void => {
    const host = event.currentTarget as TpFlowNode;
    const id = host.nodeId;
    if (!id || !this.#view.getNode(id)) return;
    this.#setFocusedNode(id);
    host.focused = true;
  };

  #nodeBlur = (event: FocusEvent): void => {
    const host = event.currentTarget as TpFlowNode;
    host.focused = false;
  };

  #setFocusedNode(id: string | undefined): void {
    if (this.#focusedNode === id) return;
    const previous = this.#focusedNode;
    this.#focusedNode = id;
    this.#nodeLayer.focusedId = id;
    this.#nodeLayer.rebind([previous, id].filter((item): item is string => Boolean(item)));
  }

  #tonesCache: { schema: FlowSchema | undefined; tones: Record<string, string> } | undefined;

  /** Data-type tones; the object identity is stable while the schema is unchanged. */
  #dataTypeTones(): Record<string, string> {
    if (this.#tonesCache && this.#tonesCache.schema === this.schema) return this.#tonesCache.tones;
    const tones: Record<string, string> = {};
    this.schema?.dataTypes?.forEach((type, index) => {
      tones[type.id] = type.tone ?? `chart-${(index % 5) + 1}`;
    });
    this.#tonesCache = { schema: this.schema, tones };
    return tones;
  }

  readonly #portStatesCache = new Map<
    string,
    { key: string; states: Record<string, FlowPortState> }
  >();

  /** Port states keyed by port id; the object identity is stable while nothing changed. */
  #portStatesOf(nodeId: string): Record<string, FlowPortState> {
    const transient = this.#portStates.get(nodeId) ?? {};
    const states: Record<string, FlowPortState> = {};
    let key = '';
    for (const port of this.#view.ports(nodeId)) {
      const connected = this.#view.portConnections(nodeId, port.direction, port.id).length > 0;
      const state: FlowPortState = { ...(transient[port.id] ?? {}), connected };
      const issue = this.#portIssue(nodeId, port.id);
      if (issue) state.issue = issue;
      states[port.id] = state;
      key += `${port.id}:${JSON.stringify(state)};`;
    }
    const cached = this.#portStatesCache.get(nodeId);
    if (cached && cached.key === key) return cached.states;
    this.#portStatesCache.set(nodeId, { key, states });
    return states;
  }

  /** The worst problem a node's issues report for one of its ports. */
  #portIssue(nodeId: string, portId: string): FlowIssue['severity'] | undefined {
    let severity: FlowIssue['severity'] | undefined;
    for (const issue of this.#nodeIssues.get(nodeId) ?? [])
      if (issue.portId === portId && severity !== 'error') severity = issue.severity;
    return severity;
  }

  /** Sets transient port states (candidates, validity) and re-binds the affected host. */
  setPortState(nodeId: string, portId: string, state: FlowPortState | null): void {
    const states = this.#portStates.get(nodeId) ?? {};
    if (state) states[portId] = { ...(states[portId] ?? {}), ...state };
    else delete states[portId];
    this.#portStates.set(nodeId, states);
    const host = this.#nodeLayer.hostOf(nodeId);
    const node = this.#view.getNode(nodeId);
    if (host && node) this.#bindNode(host, node);
  }

  /** Clears every transient port state, such as connection candidates and their validity. */
  clearPortStates(): void {
    const ids = [...this.#portStates.keys()];
    this.#portStates.clear();
    for (const id of ids) {
      const host = this.#nodeLayer.hostOf(id);
      const node = this.#view.getNode(id);
      if (host && node) this.#bindNode(host, node);
    }
  }

  #runNode(id: string): FlowNodeRunState | undefined {
    const run = this.#runState;
    const own = run?.nodes.get(id);
    if (own || !run || !this.#model.nested) return own;
    // A collapsed group shows the status of its members together.
    const node = this.#model.getNode(id);
    if (!node?.collapsed || !this.#model.isGroup(node)) return undefined;
    const document = this.#model.document;
    if (this.#runGroups?.document !== document)
      this.#runGroups = { document, groups: flowRunGraph(this.#model).groups ?? new Map() };
    const leaves = this.#runGroups.groups.get(id) ?? [];
    const states = leaves.map((leaf) => run.nodes.get(leaf));
    if (!states.some((state) => state !== undefined)) return undefined;
    const status = aggregateRunStatus(states);
    const cached = this.#groupStatus.get(id);
    if (cached?.status === status) return cached;
    const state = { status } as FlowNodeRunState;
    this.#groupStatus.set(id, state);
    return state;
  }

  #runEdge(id: string): FlowEdgeRunState | undefined {
    const run = this.#runState;
    const own = run?.edges.get(id);
    if (own || !run || !this.#model.nested) return own;
    // Run edges are leaf to leaf; each document segment of the chain shows the run edge's state.
    if (this.#runSegments?.run !== run) {
      const states = new Map<string, FlowEdgeRunState>();
      const chains = flowRunGraph(this.#model).chains;
      for (const [flat, state] of run.edges)
        for (const segment of chains?.get(flat) ?? [])
          if (!states.has(segment)) states.set(segment, state);
      this.#runSegments = { run, states };
    }
    return this.#runSegments.states.get(id);
  }

  // ---- run state and stepper -------------------------------------------------------------------

  /** The stepper over a trace given to `run`; undefined for a snapshot or no run. */
  get player(): FlowRunPlayer | undefined {
    return this.#player;
  }

  /** The run currently visualized (the player's state for traces). */
  get runState(): FlowRun | undefined {
    return this.#runState;
  }

  /** Drives the stepper: play/pause, step/back, seek, start/end. */
  runTransport(
    action: 'play' | 'pause' | 'step' | 'back' | 'seek' | 'start' | 'end',
    index?: number,
    speed?: number,
  ): boolean {
    const player = this.#player;
    if (!player) return false;
    switch (action) {
      case 'play':
        player.play(speed);
        return true;
      case 'pause':
        player.pause();
        return true;
      case 'step':
        return player.step();
      case 'back':
        return player.back();
      case 'seek':
        if (index === undefined) return false;
        player.seek(index);
        return true;
      case 'start':
        player.toStart();
        return true;
      case 'end':
        player.toEnd();
        return true;
      default:
        return false;
    }
  }

  /** Node counts per status (and the nodes with warnings) of the visualized run. */
  get runSummary(): FlowRunSummary {
    return flowRunSummary(this.#runState);
  }

  /**
   * Feeds a live run, one backend event at a time: the first event starts a live player on the
   * current graph, later ones append to it. `clearRun()` (or `run = null`) ends it.
   */
  pushRunEvent(event: FlowRunEvent): void {
    if (!this.#player) this.#adoptPlayer(new FlowRunPlayer(flowRunGraph(this.#model)));
    this.#player!.push(event);
  }

  /** Clears the visualized run: a snapshot, a trace or a live run. */
  clearRun(): void {
    if (this.run !== null) this.run = null;
    else this.#syncRun();
  }

  /**
   * Asks the backend to run (`tp-run-request`, `runnable` only): the whole graph, one node, a
   * node and its downstream (`from`) or its upstream and it (`to`). Returns whether it asked.
   */
  requestRun(
    scope: FlowRunScope = 'graph',
    nodeId?: string,
    sourceEvent?: Event,
    reason: ChangeReason = 'imperative-action',
  ): boolean {
    return this.#requestRun('run', scope, nodeId, reason, sourceEvent);
  }

  /** Asks the backend to stop the current run (`tp-run-request` with `stop`). */
  requestStop(sourceEvent?: Event, reason: ChangeReason = 'imperative-action'): boolean {
    return this.#requestRun('stop', undefined, undefined, reason, sourceEvent);
  }

  #requestRun(
    action: FlowRunRequestDetail['action'],
    scope: FlowRunScope | undefined,
    nodeId: string | undefined,
    reason: ChangeReason,
    sourceEvent: Event | undefined,
  ): boolean {
    if (!this.runnable || this.effectiveDisabled) return false;
    const detail: FlowRunRequestDetail = { action, nodeIds: [], reason };
    if (action === 'run') {
      const covered = scope ?? 'graph';
      if (covered !== 'graph' && (!nodeId || !this.#model.getNode(nodeId))) return false;
      detail.scope = covered;
      if (covered !== 'graph') detail.nodeId = nodeId!;
      detail.nodeIds = flowRunScope(flowRunGraph(this.#model), covered, nodeId);
      if (!detail.nodeIds.length) return false;
    }
    if (sourceEvent) detail.sourceEvent = sourceEvent;
    this.emit<FlowRunRequestDetail>('tp-run-request', detail);
    return true;
  }

  /** What the `execute` and `run-summary` controls show; stable while nothing changes. */
  #runControlState(): FlowRunControlState {
    const run = this.#runState;
    const state: FlowRunControlState = {
      runnable: this.runnable && !this.effectiveDisabled,
      running: run?.status === 'running' || run?.status === 'paused',
      hasRun: Boolean(run),
      selectedNode: this.#singleSelectedNode()?.id,
      summary: flowRunSummary(run),
    };
    const key = JSON.stringify(state);
    if (this.#runControl?.key !== key) this.#runControl = { key, state };
    return this.#runControl.state;
  }

  /** The `execute` control: Run or Stop, and the scopes of its menu. */
  #executeRequest = (event: CustomEvent<FlowExecuteRequestDetail>): void => {
    event.stopPropagation();
    const { action, scope, sourceEvent } = event.detail;
    const reason: ChangeReason = event.detail.menu ? 'item-press' : 'trigger-press';
    const nodeId = scope && scope !== 'graph' ? this.#singleSelectedNode()?.id : undefined;
    this.#requestRun(action, scope, nodeId, reason, sourceEvent);
  };

  #syncRun(): void {
    this.#releasePlayer();
    const run = this.run;
    if (Array.isArray(run)) {
      const player = new FlowRunPlayer(flowRunGraph(this.#model), { trace: run as FlowTrace });
      player.toEnd();
      this.#adoptPlayer(player);
      return;
    }
    this.#runState = (run as FlowRun | null) ?? undefined;
    this.#runChanged();
  }

  #releasePlayer(): void {
    this.#unsubscribePlayer?.();
    this.#unsubscribePlayer = undefined;
    this.#player?.dispose();
    this.#player = undefined;
  }

  #adoptPlayer(player: FlowRunPlayer): void {
    this.#player = player;
    this.#runState = player.state;
    this.#unsubscribePlayer = player.subscribe(() => {
      this.#runState = player.state;
      this.#runChanged();
    });
    this.#runChanged();
  }

  #runChanged(): void {
    const run = this.#runState;
    // A live run updates its record in place: segment and group states are derived again.
    this.#runSegments = undefined;
    this.#groupStatus.clear();
    this.#root?.toggleAttribute('data-running', Boolean(run && run.status !== 'idle'));
    this.#nodeLayer.rebind();
    this.#edgeLayer.invalidate();
    this.#schedule();
    // The controls' transport (index, length, playing) renders from the root template.
    this.requestUpdate();
    this.#announceStatuses(run);
    const player = this.#player;
    this.emit('tp-run-change', {
      run,
      summary: flowRunSummary(run),
      ...(player
        ? {
            index: player.index,
            length: player.length,
            playing: player.playing,
            mode: player.mode,
          }
        : {}),
    });
  }

  /**
   * Announces each node whose status changed since the last announced state. The record of a
   * live run is updated in place, so the comparison keeps its own copy of the statuses.
   */
  #announceStatuses(run: FlowRun | undefined): void {
    const announced = this.#announced;
    if (!run) {
      announced.clear();
      return;
    }
    const first = announced.size === 0;
    for (const [id, state] of run.nodes) {
      const previous = announced.get(id);
      announced.set(id, state.status);
      if (first || previous === state.status) continue;
      this.#announcer.announce(
        fillTemplate(this.#resolvedStrings.announceStatus, {
          label: this.#nodeLabel(id),
          status: this.#statusLabel(state.status),
        }),
        { key: `status:${id}` },
      );
    }
  }

  // ---- problems -------------------------------------------------------------------------------

  /** Problems shown on nodes, ports and edges: validation issues (`validate`) and `issues`. */
  get problems(): readonly FlowIssue[] {
    return this.#problems;
  }

  #queueValidation(): void {
    if (this.#validationQueued) return;
    this.#validationQueued = true;
    queueMicrotask(() => {
      this.#validationQueued = false;
      this.#refreshProblems();
    });
  }

  #refreshProblems(): void {
    const problems = [...(this.validate ? this.#model.validate() : []), ...this.issues];
    const key = JSON.stringify(
      problems.map((issue) => [
        issue.severity,
        issue.code,
        issue.message,
        issue.nodeId ?? '',
        issue.edgeId ?? '',
        issue.portId ?? '',
      ]),
    );
    if (key === this.#problemsKey) return;
    this.#problemsKey = key;
    this.#problems = problems;
    this.#nodeIssues.clear();
    this.#edgeIssues.clear();
    for (const issue of problems) {
      if (issue.nodeId) {
        const list = this.#nodeIssues.get(issue.nodeId) ?? [];
        list.push(issue);
        this.#nodeIssues.set(issue.nodeId, list);
      }
      if (issue.edgeId && this.#edgeIssues.get(issue.edgeId) !== 'error')
        this.#edgeIssues.set(issue.edgeId, issue.severity);
    }
    this.#portStatesCache.clear();
    this.#nodeLayer.rebind();
    this.#edgeLayer.invalidate();
    this.#schedule();
    this.emit<FlowIssuesChangeDetail>('tp-issues-change', { issues: problems });
  }

  #statusLabel(status: FlowNodeRunState['status']): string {
    const strings = this.#resolvedStrings;
    const map: Record<FlowNodeRunState['status'], string> = {
      idle: strings.statusIdle,
      pending: strings.statusPending,
      running: strings.statusRunning,
      waiting: strings.statusWaiting,
      success: strings.statusSuccess,
      failed: strings.statusFailed,
      skipped: strings.statusSkipped,
      cancelled: strings.statusCancelled,
    };
    return map[status] ?? status;
  }

  #nodeLabel(id: string): string {
    const node = this.#model.getNode(id);
    if (!node) {
      const terminal = parseFlowTerminalId(id);
      if (terminal && this.#view.isTerminal(id))
        return terminal.kind === 'inputs'
          ? this.#resolvedStrings.groupInputs
          : this.#resolvedStrings.groupOutputs;
      return id;
    }
    return node.label ?? this.#model.definitionOf(node)?.label ?? node.type ?? id;
  }

  #nodeAriaLabel(node: FlowNode, definition: ReturnType<FlowModel['definitionOf']>): string {
    const status = this.#runNode(node.id);
    if (this.getNodeAriaLabel) return this.getNodeAriaLabel(node, definition, status);
    const strings = this.#resolvedStrings;
    const parts = [this.#nodeLabel(node.id)];
    if (definition && definition.label !== parts[0]) parts.push(definition.label);
    if (status) {
      parts.push(this.#statusLabel(status.status));
      if (status.status === 'failed' && status.error)
        parts.push(fillTemplate(strings.ariaError, { message: status.error }));
      if (status.warnings?.length)
        parts.push(fillTemplate(strings.ariaWarnings, { count: status.warnings.length }));
    }
    const issues = this.#nodeIssues.get(node.id);
    if (issues?.length)
      parts.push(`${strings.problems}: ${issues.map((issue) => issue.message).join('; ')}`);
    if (this.selection.nodes.includes(node.id)) parts.push(strings.selected);
    return parts.join(', ');
  }

  // ---- pointer policy -------------------------------------------------------------------------

  #panPolicy(): PanZoomPolicy {
    return {
      panButtons: this.tool === 'pan' ? [0, 1] : [1],
      wheel: this.wheel,
      pinch: true,
      doubleClickZoom: true,
      cooperative: this.cooperativeGestures,
      activationHeld: this.#spaceHeld,
      // One finger on the empty pane pans in either tool (a second finger pinches); a touch
      // marquee is not offered.
      panOnTouch: true,
    };
  }
  #spaceHeld = false;
  #publishedZoom: number | undefined;

  /** Whether the pan/zoom owner may claim a pointer or wheel event. */
  #panFilter(event: PointerEvent | WheelEvent | MouseEvent): boolean {
    if (this.effectiveDisabled) return false;
    if (
      event.type === 'pointerdown' &&
      (event as PointerEvent).button === 0 &&
      event.shiftKey &&
      this.tool === 'pan'
    )
      return false;
    const path = event.composedPath();
    const canvas = this.#canvas;
    for (const target of path) {
      if (target === canvas) break;
      if (!(target instanceof Element)) continue;
      if (target.hasAttribute('data-no-pan') || target.localName === 'tp-menu') return false;
      // Wheels over nodes and panels pan the canvas unless their content can scroll that way;
      // the pan/zoom owner keeps a stream that started elsewhere whatever slides under it.
      if (
        target.localName === 'tp-flow-node' ||
        target.localName === 'tp-flow-port' ||
        target.localName === 'tp-flow-edge-label' ||
        target.classList.contains('panel')
      )
        return (
          event.type === 'wheel' &&
          (event.ctrlKey ||
            event.metaKey ||
            wheelScrollContainer(event as WheelEvent, target) === null)
        );
      if (target.getAttribute('part')?.includes('flow-edge-hit')) return event.type === 'wheel';
    }
    if (event.type === 'pointerdown' && interactiveTargetInPath(event, canvas ?? this))
      return false;
    // A double press inside an expanded group's frame enters the group instead of zooming.
    if (event.type === 'dblclick' && this.#groupAtEvent(event as MouseEvent) !== undefined)
      return false;
    return true;
  }

  /** The expanded group whose frame holds the pointer (the frame itself takes no presses). */
  #groupAtEvent(event: MouseEvent): string | undefined {
    return this.#view.groupAt(this.screenToFlow({ x: event.clientX, y: event.clientY }));
  }

  // ---- selection on click (the drag arbiter extends this) ----------------------------------------

  #canvasPointerDown = (event: PointerEvent): void => {
    if (this.effectiveDisabled || event.button !== 0) return;
    const host = this.#nodeHostInPath(event);
    if (host) {
      if (interactiveTargetInPath(event, host)) return;
      this.#pressedNode = host.nodeId;
      this.#pressStart = { x: event.clientX, y: event.clientY };
      return;
    }
    const edge = this.#edgeInPath(event);
    if (edge) {
      this.#pressedEdge = edge;
      this.#pressStart = { x: event.clientX, y: event.clientY };
      return;
    }
    // Panels, the overlay and the editor layer are chrome: no pane semantics.
    for (const target of event.composedPath()) {
      if (target === this.#canvas) break;
      if (
        target instanceof Element &&
        (target.classList.contains('panel') ||
          target.classList.contains('overlay') ||
          target.classList.contains('editor') ||
          target.localName === 'tp-menu')
      )
        return;
    }
    if (interactiveTargetInPath(event, this.#canvas ?? this)) return;
    this.#pressedPane = this.tool === 'select';
    this.#pressStart = { x: event.clientX, y: event.clientY };
  };
  #pressedNode: string | undefined;
  #pressedEdge: string | undefined;
  #pressedPane = false;
  #pressStart: FlowPoint | undefined;

  #canvasPointerUp = (event: PointerEvent): void => {
    const start = this.#pressStart;
    const moved = start ? Math.hypot(event.clientX - start.x, event.clientY - start.y) > 3 : true;
    const node = this.#pressedNode;
    const edge = this.#pressedEdge;
    const pane = this.#pressedPane;
    this.#pressedNode = undefined;
    this.#pressedEdge = undefined;
    this.#pressedPane = false;
    this.#pressStart = undefined;
    if (moved || this.#viewportOwner.active) return;
    if (pane && this.#placing) {
      const { type } = this.#placing;
      this.#placing = undefined;
      this.#insertNode(
        type,
        this.screenToFlow({ x: event.clientX, y: event.clientY }),
        'pointer',
        event,
      );
      return;
    }
    if (node) this.#selectOnPress(node, 'node', event);
    else if (edge) this.#selectOnPress(edge, 'edge', event);
    else if (pane && !event.shiftKey) {
      // A field of a node that was never selected (reached with Tab) lets go here too.
      this.#releaseNodeFocus(EMPTY_SELECTION);
      this.#selectionState.set(EMPTY_SELECTION, 'item-press', event, {
        metadata: { surface: 'pane' },
      });
    }
  };

  #selectOnPress(id: string, kind: 'node' | 'edge', event: PointerEvent): void {
    const current = this.selection;
    const list = kind === 'node' ? current.nodes : current.edges;
    let next: string[];
    if (event.metaKey || event.ctrlKey)
      next = list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
    else if (event.shiftKey) next = list.includes(id) ? list : [...list, id];
    else next = [id];
    const selection: FlowSelection =
      kind === 'node'
        ? {
            nodes: next,
            edges: event.shiftKey || event.metaKey || event.ctrlKey ? current.edges : [],
          }
        : {
            nodes: event.shiftKey || event.metaKey || event.ctrlKey ? current.nodes : [],
            edges: next,
          };
    if (
      this.#selectionState.set(selection, 'item-press', event, { metadata: { surface: kind } }) &&
      kind === 'node'
    )
      this.#setFocusedNode(id);
  }

  #nodeHostInPath(event: Event): TpFlowNode | undefined {
    for (const target of event.composedPath()) {
      if (
        target instanceof Element &&
        target.localName === 'tp-flow-node' &&
        (target as TpFlowNode).node
      )
        return target as TpFlowNode;
      if (target === this.#canvas) break;
    }
    return undefined;
  }

  /** The node host under a pointer position (authored hosts through their light content). */
  #nodeHostAt(point: { clientX: number; clientY: number }): TpFlowNode | undefined {
    const root = this.renderRoot as ShadowRoot;
    const element = root.elementFromPoint?.(point.clientX, point.clientY);
    const host = element?.closest('tp-flow-node') as TpFlowNode | null | undefined;
    return host?.node ? host : undefined;
  }

  #edgeInPath(event: Event): string | undefined {
    for (const target of event.composedPath()) {
      if (target instanceof Element && target.getAttribute('part')?.includes('flow-edge-hit'))
        return target.getAttribute('data-edge') ?? undefined;
      if (target instanceof Element && target.getAttribute('part')?.includes('flow-edge-focus'))
        return target.getAttribute('data-edge') ?? undefined;
      if (target instanceof Element && target.localName === 'tp-flow-edge-label')
        return (target as TpFlowEdgeLabel).edgeId;
      if (target === this.#canvas) break;
    }
    return undefined;
  }

  #canvasPointerMove = (event: PointerEvent): void => {
    const connection = this.#arbiter?.connection;
    if (connection && connection.mode !== 'pointer') connection.move(event);
    if (this.#pressStart) return;
    const edge = this.#edgeInPath(event);
    if (edge !== this.#hoveredEdge) {
      this.#hoveredEdge = edge;
      this.#schedule();
    }
  };

  #canvasKeyDown = (event: KeyboardEvent): void => {
    if ((event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu') {
      if (this.#openContextMenuFromKeyboard(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    if (event.key === ' ' && !interactiveTargetInPath(event, this.#canvas ?? this)) {
      if (!this.#spaceHeld) {
        this.#spaceHeld = true;
        this.#pane?.toggleAttribute('data-pan-active', true);
      }
      if (!event.repeat) this.#toggleFocusedSelection(event);
      event.preventDefault();
    }
    if (event.key === 'Escape') {
      if (this.#disarmPlacing()) {
        event.preventDefault();
        return;
      }
      if (this.#arbiter?.session) {
        this.#arbiter.cancel('escape', event);
        event.preventDefault();
        return;
      }
      const host = this.#nodeHostInPath(event);
      if (host && event.composedPath()[0] !== host) {
        // Leave the node's content and return to the host.
        host.focus();
        event.preventDefault();
        return;
      }
      if (this.selection.nodes.length + this.selection.edges.length)
        this.#selectionState.set(EMPTY_SELECTION, 'escape-key', event);
      // Nothing left to cancel: Escape leaves the current group for the view it sits in.
      else if (
        !event.defaultPrevented &&
        !interactiveTargetInPath(event, this.#canvas ?? this) &&
        this.#scopes.exit('escape-key', event, 'keyboard')
      )
        event.preventDefault();
    }
  };

  #canvasKeyUp = (event: KeyboardEvent): void => {
    if (event.key === ' ' && this.#spaceHeld) {
      this.#spaceHeld = false;
      this.#pane?.toggleAttribute('data-pan-active', false);
    }
  };

  #proxyFocus = (event: FocusEvent): void => {
    const proxy = event.target as HTMLElement;
    const id = proxy.dataset['edge'];
    if (id) {
      this.#focusedEdge = id;
      // A pointer-driven focus (an edge chosen from the inspector by a click) draws no ring.
      this.#focusVisibleEdge = proxy.matches(':focus-visible') ? id : undefined;
      this.#schedule();
    }
  };

  #proxyBlur = (): void => {
    this.#focusedEdge = undefined;
    this.#focusVisibleEdge = undefined;
    this.#schedule();
  };

  // ---- nested events ----------------------------------------------------------------------------

  /** A contained constituent event from the shadow root: the palette and context-menu lanes. */
  #nestedContained(event: Event, target: Node): void {
    if (
      event.type === 'tp-open-change' &&
      target instanceof Element &&
      target.classList.contains('palette-menu')
    ) {
      // The menu Dialog (Close, Escape, an outside press) proposes on the palette lane.
      const detail = (event as TpOpenChangeEvent).detail;
      if (!this.#paletteState.set(detail.value, detail.reason, detail.sourceEvent ?? undefined))
        event.preventDefault();
      return;
    }
    if (
      event.type === 'tp-open-change' &&
      target instanceof Element &&
      target.classList.contains('context-menu')
    ) {
      // The context menu's open proposal surfaces on the widget with its surface named.
      const detail = (event as TpOpenChangeEvent).detail;
      const relayed = new TpOpenChangeEvent(
        detail.value,
        detail.previousValue,
        detail.reason,
        detail.sourceEvent,
      );
      Object.assign(relayed.detail, { metadata: { surface: 'context-menu' } });
      if (!this.dispatchEvent(relayed)) event.preventDefault();
      else if (!detail.value && this.#keyboardContextReturn) {
        const back = this.#keyboardContextReturn;
        this.#keyboardContextReturn = null;
        // A keyboard opening returns to its node; a pointer press that closed the menu shows no
        // keyboard focus ring there.
        const pointer = detail.sourceEvent?.type.startsWith('pointer') === true;
        if (back.isConnected)
          queueMicrotask(() => back.focus({ preventScroll: true, focusVisible: !pointer }));
      }
    }
  }

  // ---- context menu and waypoints --------------------------------------------------------------

  #canvasContextMenu = (event: MouseEvent): void => {
    if (this.contextMenu === false || this.effectiveDisabled) return;
    const selection = this.selection;
    const host = this.#nodeHostInPath(event);
    const edge = host ? undefined : this.#edgeInPath(event);
    this.#contextSubject = host?.nodeId
      ? {
          kind: 'node',
          nodeId: host.nodeId,
          selection,
          ...(this.#model.isGroup(host.nodeId) ? { group: true } : {}),
        }
      : edge
        ? { kind: 'edge', edgeId: edge, selection }
        : {
            kind: 'pane',
            point: this.screenToFlow({ x: event.clientX, y: event.clientY }),
            selection,
          };
    if (host?.nodeId && !selection.nodes.includes(host.nodeId) && host.node?.selectable !== false)
      this.#selectionState.set({ nodes: [host.nodeId], edges: [] }, 'item-press', event, {
        metadata: { surface: 'node' },
      });
    this.#syncContextItems();
  };

  /**
   * Renders the subject's commands into the menu synchronously, before the invocation opens;
   * re-rendering them afterwards would replace the focused item and dismiss the menu.
   */
  #syncContextItems(): void {
    const menu = this.renderRoot.querySelector<HTMLElement>('tp-menu.context-menu');
    if (menu) render(this.#renderContextItems(), menu);
  }

  #renderContextItems(): TemplateResult | typeof nothing {
    const subject = this.#contextSubject;
    if (!subject) return nothing;
    if (this.contextMenu) return this.contextMenu(subject);
    const strings = this.#resolvedStrings;
    const editable = this.editable;
    // Commands carry their icon and shortcut, as the theme's menus do; Delete is destructive.
    // A command without an icon of its own lines up with the iconed ones (inset).
    const item = (
      value: string,
      icon: IconDefinition | undefined,
      label: string,
      options: { disabled?: boolean; keys?: string; destructive?: boolean } = {},
    ) =>
      html`<tp-menu-item
        value=${value}
        variant=${options.destructive ? 'destructive' : 'ghost'}
        ?inset=${!icon}
        ?disabled=${options.disabled ?? false}
        >${icon ? html`<tp-icon .icon=${icon}></tp-icon>` : nothing}${label}${renderShortcutHint(
          options.keys,
          'menu',
        )}</tp-menu-item
      >`;
    const groups = renderGroupMenuItems({
      subject,
      model: this.#model,
      scope: this.#scopeId,
      nodes: this.selection.nodes,
      editable,
      strings,
      item,
    });
    // A terminal stands for the group's interface: its menu is the group commands alone.
    if (subject.kind === 'node' && this.#view.isTerminal(subject.nodeId)) return groups;
    const runs = this.#runRequests;
    const remove = item('delete', trashIcon, strings.delete, {
      disabled: !editable,
      keys: DELETE_KEYS[0],
      destructive: true,
    });
    if (subject.kind === 'node') {
      const node = this.#model.getNode(subject.nodeId);
      const count = this.#selectionItems().length;
      const arrange =
        count >= 2
          ? html`
              ${item('align-left', alignStartVerticalIcon, strings.alignLeft, {
                disabled: !editable,
              })}
              ${item('align-top', alignStartHorizontalIcon, strings.alignTop, {
                disabled: !editable,
              })}
              ${item(
                'distribute-x',
                alignHorizontalDistributeCenterIcon,
                strings.distributeHorizontally,
                { disabled: !editable || count < 3 },
              )}
              ${item(
                'distribute-y',
                alignVerticalDistributeCenterIcon,
                strings.distributeVertically,
                { disabled: !editable || count < 3 },
              )}
              <tp-separator></tp-separator>
            `
          : nothing;
      const settings =
        count < 2 && this.#inspectable(node)
          ? html`${item('settings', settingsIcon, strings.settings)}<tp-separator></tp-separator>`
          : nothing;
      const run = runs
        ? html`${item('run-node', playIcon, strings.runNode)}
            <tp-menu-item inset value="run-from">${strings.runFrom}</tp-menu-item>
            <tp-menu-item inset value="run-to">${strings.runTo}</tp-menu-item>
            <tp-separator></tp-separator>`
        : nothing;
      // A group leads with its own commands (Enter group first); any other node keeps Settings
      // first and offers grouping after its arrangement.
      const group = node !== undefined && this.#model.isGroup(node);
      return html`
        ${run}${group ? groups : nothing}${settings}${arrange}${group ? nothing : groups}
        ${item('duplicate', copyPlusIcon, strings.duplicate, {
          disabled: !editable,
          keys: DUPLICATE_KEYS,
        })}
        ${item('copy', copyIcon, strings.copy, { keys: COPY_KEYS })}
        ${item('cut', scissorsIcon, strings.cut, { disabled: !editable, keys: CUT_KEYS })}
        <tp-separator></tp-separator>
        ${
          this.autoLayout === 'none'
            ? nothing
            : node?.pinned
              ? item('unpin', pinOffIcon, strings.unpin, { disabled: !editable })
              : item('pin', pinIcon, strings.pin, { disabled: !editable })
        }
        ${remove}
      `;
    }
    if (subject.kind === 'edge')
      return html`
        ${item('add-waypoint', waypointsIcon, strings.addWaypoint, { disabled: !editable })}
        <tp-separator></tp-separator>
        ${remove}
      `;
    return html`
      ${groups}
      ${
        runs
          ? html`${item('run-graph', playIcon, strings.runGraph, { keys: RUN_KEYS })}
              <tp-separator></tp-separator>`
          : nothing
      }
      ${item('paste', clipboardPasteIcon, strings.paste, {
        disabled: !editable || !clipboardFallback,
        keys: PASTE_KEYS,
      })}
      ${item('select-all', squareDashedMousePointerIcon, strings.selectAll, {
        keys: SELECT_ALL_KEYS,
      })}
      <tp-separator></tp-separator>
      ${item('fit', scanIcon, strings.fitView, { keys: ZOOM_FIT_KEYS })}
      ${item('layout', workflowIcon, strings.layout, { disabled: !editable })}
    `;
  }

  #contextAction = (event: CustomEvent<{ value: unknown; sourceEvent: Event }>): void => {
    event.stopPropagation();
    const subject = this.#contextSubject;
    const source = event.detail.sourceEvent;
    switch (event.detail.value) {
      case 'settings':
        if (subject?.kind === 'node') this.#openSettings('item-press', source);
        break;
      case 'run-node':
      case 'run-from':
      case 'run-to':
        if (subject?.kind === 'node')
          this.#requestRun(
            'run',
            event.detail.value === 'run-node'
              ? 'node'
              : event.detail.value === 'run-from'
                ? 'from'
                : 'to',
            subject.nodeId,
            'item-press',
            source,
          );
        break;
      case 'run-graph':
        this.#requestRun('run', 'graph', undefined, 'item-press', source);
        break;
      case 'duplicate':
        this.duplicate('item-press', source);
        break;
      case 'copy':
        void this.copy();
        break;
      case 'cut':
        void this.cut('item-press', source);
        break;
      case 'delete':
        if (subject?.kind === 'edge')
          this.#requestDeletion({ edges: [subject.edgeId] }, 'item-press', source);
        else if (subject?.kind === 'node')
          this.#requestDeletion(
            {
              nodes: this.selection.nodes.length ? this.selection.nodes : [subject.nodeId],
              edges: this.selection.edges,
            },
            'item-press',
            source,
          );
        break;
      case 'pin':
      case 'unpin':
        if (subject?.kind === 'node') {
          const result = this.propose(
            [
              {
                type: 'node-update',
                id: subject.nodeId,
                patch: { pinned: event.detail.value === 'pin' },
              },
            ],
            'item-press',
            { surface: 'menu', nodeId: subject.nodeId },
            source,
          );
          if (result.applied) this.commit('item-press', source);
        }
        break;
      case 'add-waypoint':
        if (subject?.kind === 'edge' && source instanceof MouseEvent)
          this.#addWaypoint(
            subject.edgeId,
            this.screenToFlow({ x: source.clientX, y: source.clientY }),
            'item-press',
            source,
          );
        break;
      case 'paste':
        this.paste(undefined, {
          reason: 'item-press',
          sourceEvent: source,
          ...(subject?.kind === 'pane' ? { at: subject.point } : {}),
        });
        break;
      case 'select-all':
        this.selectAll('item-press', source);
        break;
      case 'align-left':
        this.alignSelection('left', 'item-press', source);
        break;
      case 'align-top':
        this.alignSelection('top', 'item-press', source);
        break;
      case 'distribute-x':
        this.distributeSelection('x', 'even', 'item-press', source);
        break;
      case 'distribute-y':
        this.distributeSelection('y', 'even', 'item-press', source);
        break;
      case 'fit':
        void this.fitViewTo({ reason: 'trigger-press' });
        break;
      case 'layout':
        this.layout(undefined, { sourceEvent: source });
        break;
      case 'enter-group':
        if (subject?.kind === 'node')
          this.#scopes.enter(subject.nodeId, 'item-press', source, 'menu');
        break;
      case 'exit-group':
        this.#scopes.exit('item-press', source, 'menu');
        break;
      case 'toggle-collapsed':
        if (subject?.kind === 'node')
          this.toggleCollapsed(subject.nodeId, undefined, 'item-press', source);
        break;
      case 'ungroup':
        if (subject?.kind === 'node') this.ungroup(subject.nodeId, 'item-press', source);
        break;
      case 'move-out-of-group':
        if (subject?.kind === 'node') {
          const ids = this.selection.nodes.length ? this.selection.nodes : [subject.nodeId];
          const target = moveOutTarget(this.#model, subject.nodeId);
          if (target !== undefined) this.moveToGroup(ids, target, 'item-press', source);
        }
        break;
      case 'group-selection':
        if (subject?.kind === 'node')
          this.groupSelection(
            { ids: this.selection.nodes.length ? this.selection.nodes : [subject.nodeId] },
            'item-press',
            source,
          );
        break;
      case 'reset-terminal':
        if (subject?.kind === 'node') this.#resetTerminal(subject.nodeId, source);
        break;
      default:
        break;
    }
  };

  /** Returns a moved terminal to its automatic place beside the members. */
  #resetTerminal(id: string, sourceEvent: Event): void {
    const terminal = parseFlowTerminalId(id);
    const group = terminal ? this.#model.getNode(terminal.groupId) : undefined;
    if (!terminal || !group?.terminals?.[terminal.kind] || !this.editable) return;
    const terminals = { ...group.terminals };
    delete terminals[terminal.kind];
    const result = this.propose(
      [
        {
          type: 'node-update',
          id: group.id,
          patch: { terminals: terminals.inputs || terminals.outputs ? terminals : undefined },
        },
      ],
      'item-press',
      { surface: 'menu', nodeId: group.id },
      sourceEvent,
    );
    if (result.applied) this.commit('item-press', sourceEvent);
  }

  #canvasDoubleClick = (event: MouseEvent): void => {
    const edgeId = this.#edgeInPath(event);
    // A press on a node body captures the pointer for the drag, so the click and the double
    // click that follow target the capturing element: find the node under the pointer.
    const host = this.#nodeHostInPath(event) ?? (edgeId ? undefined : this.#nodeHostAt(event));
    if (host) {
      this.#nodeDoubleClick(host, event);
      return;
    }
    // The interior of an expanded frame takes no presses: a double press there enters its group.
    // Navigation is not an edit: it works in view mode, read-only and disabled too.
    const group = edgeId ? undefined : this.#groupAtEvent(event);
    if (group !== undefined && event.button === 0) {
      event.preventDefault();
      this.#scopes.enter(group, 'item-press', event, 'node');
      return;
    }
    if (!edgeId || !this.editable) return;
    event.preventDefault();
    this.#addWaypoint(
      edgeId,
      this.screenToFlow({ x: event.clientX, y: event.clientY }),
      'track-press',
      event,
    );
  };

  /**
   * A double press on a node opens the inspector when the schema places settings there; presses
   * on the node's own controls and ports keep their meaning (a double press selects text).
   */
  #nodeDoubleClick(host: TpFlowNode, event: MouseEvent): void {
    const node = this.#model.getNode(host.nodeId);
    // A group, expanded (header, border) or collapsed, enters on a double press; its settings
    // stay on the toolbar and the menu.
    if (
      node &&
      this.#model.isGroup(node) &&
      event.button === 0 &&
      !interactiveTargetInPath(event, host)
    ) {
      event.preventDefault();
      this.#scopes.enter(node.id, 'item-press', event, 'node');
      return;
    }
    if (
      this.effectiveDisabled ||
      event.button !== 0 ||
      !this.#inspectable(node) ||
      interactiveTargetInPath(event, host)
    )
      return;
    event.preventDefault();
    const selection = this.selection;
    if (selection.nodes.length !== 1 || selection.nodes[0] !== node!.id || selection.edges.length)
      this.#selectionState.set({ nodes: [node!.id], edges: [] }, 'item-press', event, {
        metadata: { surface: 'node' },
      });
    if (!this.inspectorOpen) this.setInspectorOpen(true, 'item-press', event);
  }

  /** Inserts a waypoint on an edge at the point, keeping existing waypoints ordered. */
  #addWaypoint(
    edgeId: string,
    point: FlowPoint,
    reason: ChangeReason,
    sourceEvent?: Event,
  ): boolean {
    const edge = this.#model.getEdge(edgeId);
    const path = this.#edgeLayer.paths.get(edgeId);
    if (!edge || !path || !this.editable) return false;
    // Ordered along the drawn line (a bezier's points are its control polygon).
    const waypoints = insertWaypoint(pathPolyline(path), edge.waypoints ?? [], point);
    const result = this.propose(
      [{ type: 'edge-waypoints', id: edgeId, waypoints }],
      reason,
      { surface: 'edge', edgeId },
      sourceEvent,
    );
    if (!result.applied) return false;
    this.commit(reason, sourceEvent, { surface: 'edge', edgeId });
    this.#selectionState.set({ nodes: [], edges: [edgeId] }, reason, sourceEvent, {
      metadata: { surface: 'edge' },
    });
    return true;
  }

  // ---- group constituent events ------------------------------------------------------------------

  /** The collapse or expand Button of a group's header. */
  #groupToggle = (event: CustomEvent<FlowGroupToggleDetail>): void => {
    event.stopPropagation();
    this.toggleCollapsed(event.detail.nodeId, undefined, 'trigger-press', event.detail.sourceEvent);
  };

  /** A terminal's "+": a new port of that side, numbered after the group's others. */
  #terminalAddPort = (event: CustomEvent<FlowTerminalAddPortDetail>): void => {
    event.stopPropagation();
    const { groupId, kind, sourceEvent } = event.detail;
    this.#addPortFrom(
      groupId,
      kind === 'inputs' ? 'input' : 'output',
      'trigger-press',
      sourceEvent,
    );
  };

  #addPortFrom(
    groupId: string,
    direction: 'input' | 'output',
    reason: ChangeReason,
    sourceEvent: Event,
  ): string | undefined {
    const label = defaultGroupPortLabel(
      this.#model,
      groupId,
      direction,
      this.#resolvedStrings,
      this.locale,
    );
    return this.addGroupPort(groupId, { direction, label }, reason, sourceEvent);
  }

  #inspectorGroupLabel = (event: CustomEvent<FlowInspectorGroupLabelDetail>): void => {
    event.stopPropagation();
    const { nodeId, label, sourceEvent } = event.detail;
    const node = this.#model.getNode(nodeId);
    if (!node || !this.editable || (node.label ?? '') === label) return;
    const result = this.propose(
      [{ type: 'node-update', id: nodeId, patch: { label: label || undefined } }],
      'input',
      { surface: 'inspector', nodeId },
      sourceEvent,
    );
    if (result.applied) this.commit('input', sourceEvent, { surface: 'inspector', nodeId });
  };

  #inspectorGroupCollapsed = (event: CustomEvent<FlowInspectorGroupCollapsedDetail>): void => {
    event.stopPropagation();
    const { nodeId, collapsed, reason, sourceEvent } = event.detail;
    this.toggleCollapsed(nodeId, collapsed, reason, sourceEvent);
  };

  #inspectorPortAdd = (event: CustomEvent<FlowInspectorPortAddDetail>): void => {
    event.stopPropagation();
    const { nodeId, direction, sourceEvent } = event.detail;
    this.#addPortFrom(nodeId, direction, 'trigger-press', sourceEvent);
  };

  #inspectorPortUpdate = (event: CustomEvent<FlowInspectorPortUpdateDetail>): void => {
    event.stopPropagation();
    const { nodeId, portId, patch, sourceEvent } = event.detail;
    const { direction, ...rest } = patch;
    void direction;
    this.updateGroupPort(nodeId, portId, rest, 'input', sourceEvent);
  };

  #inspectorPortRemove = (event: CustomEvent<FlowInspectorPortRemoveDetail>): void => {
    event.stopPropagation();
    const { nodeId, portId, sourceEvent } = event.detail;
    this.removeGroupPort(nodeId, portId, 'trigger-press', sourceEvent);
  };

  #nodeProperty = (event: CustomEvent<FlowNodePropertyDetail>): void => {
    const detail = event.detail;
    const node = this.#model.getNode(detail.nodeId);
    if (!node || !this.editable) {
      event.preventDefault();
      return;
    }
    if (detail.phase === 'propose') {
      const result = this.#lane.propose(
        [{ type: 'node-data', id: node.id, data: { ...node.data, [detail.key]: detail.value } }],
        {
          reason: detail.reason,
          sourceEvent: detail.sourceEvent,
          metadata: { surface: 'node', nodeId: node.id, property: detail.key },
        },
      );
      if (!result.applied && result.vetoedBy) event.preventDefault();
    } else {
      this.#lane.commit(detail.reason, detail.sourceEvent, {
        surface: 'node',
        nodeId: node.id,
        property: detail.key,
      });
    }
  };

  #nodePortsMoved = (event: CustomEvent<{ nodeId: string }>): void => {
    this.#nodeLayer.remeasurePorts(event.detail.nodeId);
  };

  #labelPress = (event: CustomEvent<{ edgeId: string; sourceEvent: Event }>): void => {
    this.#selectionState.set(
      { nodes: [], edges: [event.detail.edgeId] },
      'item-press',
      event.detail.sourceEvent,
      { metadata: { surface: 'edge' } },
    );
  };

  /** The edge label's "+" inserts a node from the palette on that edge (after its source). */
  #labelAdd = (event: CustomEvent<{ edgeId: string; sourceEvent: Event }>): void => {
    const edge = this.#model.getEdge(event.detail.edgeId);
    const path = this.#edgeLayer.paths.get(event.detail.edgeId);
    if (!edge || !path || this.palette === 'none' || !this.editable) return;
    this.#openPaletteAnchored(
      {
        at: path.center,
        source: { nodeId: edge.source, portId: edge.sourcePort, direction: 'output' },
      },
      event.detail.sourceEvent,
    );
  };

  /** The "+" of an edge label or a released connection: the library inserts at that anchor. */
  #openPaletteAnchored(
    anchor: { at: FlowPoint; source?: ConnectionStartInfo },
    sourceEvent?: Event,
  ): void {
    if (this.palette === 'none') return;
    this.#placing = undefined;
    if (!this.paletteOpen && !this.setPaletteOpen(true, 'trigger-press', sourceEvent)) return;
    this.#pendingInsert = anchor;
    this.#focusPaletteWhenShown();
  }

  /** The library takes focus (its search) once it has rendered open. */
  #focusPaletteWhenShown(attempts = 8): void {
    const palette = this.#paletteElement;
    if (!palette || attempts <= 0 || !this.paletteOpen) return;
    palette.focus();
    if (!palette.matches(':focus-within'))
      this.#scheduler?.animationFrame(() => this.#focusPaletteWhenShown(attempts - 1));
  }

  #syncComposition(): void {
    const changed = this.#composition !== this.partPresentation;
    this.#composition = this.partPresentation;
    for (const nested of this.renderRoot.querySelectorAll<
      HTMLElement & { partPresentation?: unknown }
    >('tp-flow-background, tp-flow-node, tp-flow-edge-label')) {
      if (!changed && this.#composed.has(nested)) continue;
      this.#composed.add(nested);
      setPartComposition(
        nested as Parameters<typeof setPartComposition>[0],
        this,
        this.partPresentation,
      );
    }
  }

  // ---- DOM lookups --------------------------------------------------------------------------------

  get #root(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.root') ?? null;
  }
  get #canvas(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.canvas') ?? null;
  }
  get #pane(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.pane') ?? null;
  }
  get #viewportElement(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.viewport') ?? null;
  }
  get #edgesContainer(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.layer.edges') ?? null;
  }
  get #nodesContainer(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.layer.nodes') ?? null;
  }
  get #nodeSlot(): HTMLSlotElement | null {
    return this.renderRoot?.querySelector<HTMLSlotElement>('slot.authored') ?? null;
  }
  get #labelsContainer(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.layer.labels') ?? null;
  }
  get #proxiesContainer(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.focus-proxies') ?? null;
  }
  get #backgroundElement(): TpFlowBackground | null {
    return this.renderRoot?.querySelector<TpFlowBackground>('tp-flow-background') ?? null;
  }

  // ---- render ----------------------------------------------------------------------------------

  protected override render(): TemplateResult {
    const strings = this.#resolvedStrings;
    const instructionsId = `${this.flowId}-instructions`;
    const name = this.#name;
    return this.renderPart(
      'flow',
      { tool: this.tool, mode: this.mode, size: this.size },
      {
        tag: 'div',
        properties: {
          part: 'flow',
          class: 'root',
          role: 'application',
          'aria-label': name,
          'aria-roledescription': 'node graph',
          'aria-describedby': instructionsId,
          '@dragover': this.#rootDragOver,
          '@drop': this.#rootDrop,
          'data-tool': this.tool,
          'data-mode': this.mode,
          'data-auto-layout': this.autoLayout,
          'data-renderer': this.renderer === 'svg' ? 'svg' : 'custom',
          'data-readonly': this.readOnly,
          'data-disabled': this.effectiveDisabled,
          'data-inspector-open': this.inspectorOpen && this.inspector !== 'none',
          'data-palette': this.palette === 'sidebar' && this.paletteOpen,
          'data-placing': Boolean(this.#placing),
          'data-running': Boolean(this.#runState && this.#runState.status !== 'idle'),
        },
        content: html`
          ${this.#renderHeader()} ${this.#renderPalette()} ${this.#renderCanvas()}
          ${this.inspector === 'none' ? nothing : this.#renderInspector()}
          ${this.#renderDeleteConfirmation()}
          <p id=${instructionsId} class="visually-hidden" part="flow-instructions">
            ${strings.instructions}
          </p>
        `,
      },
    ) as TemplateResult;
  }

  /** The header shows while one of its slots has content or the view is inside a group. */
  #hasHeader(): boolean {
    return (
      this.#scopes.effective.length > 0 ||
      FLOW_HEADER_SLOTS.some((slot) => this.#adoption.panel(slot).length > 0)
    );
  }

  /**
   * The path Breadcrumb, fallback content of `header-start` while the view is inside a group: the
   * root and the enclosing groups navigate there, the current group is the page.
   */
  #renderBreadcrumb(): TemplateResult | typeof nothing {
    const path = this.#scopes.effective;
    if (!path.length) return nothing;
    return renderFlowBreadcrumb({
      rootLabel: this.#name,
      crumbs: path.map((id) => ({ id, label: this.#nodeLabel(id) })),
      strings: this.#resolvedStrings,
      onNavigate: (index, event) =>
        this.#scopes.navigate(path.slice(0, index + 1), 'item-press', event, {
          surface: 'breadcrumb',
          groupId: path[index + 1] ?? path[path.length - 1]!,
        }),
    });
  }

  /**
   * The opt-in header above the canvas: its start, center and end slots. It renders hidden until
   * one of them has content, so graphs without a breadcrumb, statuses or run buttons skip it.
   */
  #renderHeader(): TemplateResult {
    this.#headerShown = this.#hasHeader();
    return this.renderPart(
      'flow-header',
      {},
      {
        tag: 'div',
        properties: { part: 'flow-header', class: 'header', hidden: !this.#headerShown },
        content: html`${FLOW_HEADER_SLOTS.map(
          (slot) =>
            html`<div class="header-region" data-region=${slot.slice(7)}>
              <slot name=${slot}
                >${slot === 'header-start' ? this.#renderBreadcrumb() : nothing}</slot
              >
            </div>`,
        )}`,
      },
    ) as TemplateResult;
  }

  #renderCanvas(): TemplateResult {
    const strings = this.#resolvedStrings;
    return html`
      <div
        class="canvas"
        tabindex=${this.effectiveDisabled ? -1 : 0}
        @dragover=${this.#canvasDragOver}
        @drop=${this.#canvasDrop}
        @pointerdown=${this.#canvasPointerDown}
        @pointerup=${this.#canvasPointerUp}
        @pointermove=${this.#canvasPointerMove}
        @keydown=${this.#canvasKeyDown}
        @keyup=${this.#canvasKeyUp}
        @copy=${this.#clipboardCopy}
        @cut=${this.#clipboardCut}
        @paste=${this.#clipboardPaste}
        @dblclick=${this.#canvasDoubleClick}
        @contextmenu=${this.#canvasContextMenu}
      >
        ${this.renderPart('flow-pane', { tool: this.tool }, { tag: 'div', properties: { part: 'flow-pane', class: 'pane', 'data-tool': this.tool, 'data-selecting': false, 'data-placing': Boolean(this.#placing) } })}
        <tp-flow-background
          class="background"
          .pattern=${this.background}
          .gap=${this.snapGrid}
        ></tp-flow-background>
        ${this.renderPart(
          'flow-viewport',
          {},
          {
            tag: 'div',
            properties: { part: 'flow-viewport', class: 'viewport' },
            content: html`
              <div class="layer edges"></div>
              <div class="layer nodes"><slot class="authored" name="nodes"></slot></div>
              <div class="layer labels"></div>
              <div class="layer editor">
                <tp-flow-edge-editor
                  class="edge-editor"
                  .strings=${strings}
                  hidden
                ></tp-flow-edge-editor>
              </div>
              <div
                class="focus-proxies"
                @focusin=${this.#proxyFocus}
                @focusout=${this.#proxyBlur}
              ></div>
            `,
          },
        )}
        <div class="overlay">
          <div class="marquee" part="flow-selection" hidden></div>
          <tp-flow-node-toolbar class="node-toolbar" placement="top" .strings=${strings}
            >${this.#renderNodeToolbarContent()}</tp-flow-node-toolbar
          >
        </div>
        ${FLOW_PANEL_POSITIONS.map((position) => this.#renderPanel(position))}
        ${
          this.contextMenu === false
            ? nothing
            : html`<tp-menu
                class="context-menu"
                invocation="context"
                .portal=${false}
                @tp-action=${this.#contextAction}
              ></tp-menu>`
        }
      </div>
    `;
  }

  #renderPanel(position: FlowPanelPosition): TemplateResult {
    return this.renderPart(
      `flow-panel-${position}`,
      {},
      {
        tag: 'div',
        properties: { part: `flow-panel-${position}`, class: 'panel', 'data-position': position },
        content: html`${this.#renderBuiltInPanels(position)}<slot name=${position}></slot>`,
      },
    ) as TemplateResult;
  }

  /** Assigns authored panel children to their slots (manual slot assignment). */
  assignPanels(): void {
    for (const region of FLOW_SLOT_REGIONS) {
      const slot = this.renderRoot.querySelector<HTMLSlotElement>(`slot[name="${region}"]`);
      const elements = this.#adoption.panel(region);
      if (slot) slot.assign(...elements);
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tp-flow': TpFlow;
  }
}
