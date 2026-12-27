import { stableMeasurement } from '../measurement.js';
import { observeResize } from '../../../foundation/observation.js';
import type { FlowGraphView } from '../../../foundation/flow/groups/view.js';
import type { FlowNode, FlowPortGeometry, FlowSize } from '../../../foundation/flow/types.js';
import type { TpFlowNode } from '../node/node.js';
import type { FlowLod } from '../types.js';

export interface NodeLayerOptions {
  /** The read surface of the current scope (terminals included inside a group). */
  model: () => FlowGraphView;
  container: () => HTMLElement | null;
  /** The manual slot that shows authored light-DOM hosts. */
  slot: () => HTMLSlotElement | null;
  authored: () => ReadonlyMap<string, TpFlowNode>;
  createHost: () => TpFlowNode;
  /** Writes the node's properties into a host (pooled or authored). */
  bind: (host: TpFlowNode, node: FlowNode) => void;
  zoom: () => number;
  /** Current detail level. Built-in panels keep their layout in the compact view. */
  lod: () => FlowLod;
  onMeasured: (id: string, size: FlowSize, ports: FlowPortGeometry[]) => void;
  onHostAdded?: (host: TpFlowNode, id: string) => void;
  onHostRemoved?: (host: TpFlowNode, id: string) => void;
}

/** Released hosts kept connected (hidden) for reuse. */
const POOL_SIZE = 64;

// Built-in panels compact their fields in place. Their ports and layout remain measurable.
const builtInPanel = (host: TpFlowNode) =>
  host.shape === 'panel' && !host.template && !host.terminal;

const hasLayout = (host: TpFlowNode) => host.lod === 'high' || builtInPanel(host);

/**
 * The flow's node layer: keeps a pooled `tp-flow-node` host per visible node, positions and
 * measures the hosts, and gives the nodes one roving tab stop.
 */
export class NodeLayer {
  readonly #options: NodeLayerOptions;
  readonly #hosts = new Map<string, TpFlowNode>();
  readonly #pool: TpFlowNode[] = [];
  readonly #unobserve = new Map<string, () => void>();
  readonly #measured = new Set<string>();
  readonly #pinned = new Set<string>();
  #focused: string | undefined;
  #visible = new Set<string>();
  #lastAssigned: TpFlowNode[] = [];
  #overview = false;

  constructor(options: NodeLayerOptions) {
    this.#options = options;
  }

  get visibleIds(): ReadonlySet<string> {
    return this.#visible;
  }

  get hostCount(): number {
    return this.#hosts.size;
  }

  hostOf(id: string): TpFlowNode | undefined {
    return this.#hosts.get(id);
  }

  /**
   * Change only the detail and box of existing hosts. Their current level is the work list:
   * a reversal needs no cancellation and an unrelated rebind cannot bypass the frame budget.
   */
  reconcileDetail(max: number): { changed: number; pending: boolean } {
    const lod = this.#options.lod();
    const model = this.#options.model();
    let changed = 0;
    for (const [id, host] of this.#hosts) {
      // A graph opened at overview zoom has no measured row anchors yet. Use the same
      // budget to measure connected hosts once, before the first zoom into their controls.
      const initial =
        lod === 'low' &&
        !hasLayout(host) &&
        !this.isMeasured(id) &&
        model.portConnections(id).length > 0;
      if (!initial && host.lod === lod) continue;
      if (changed >= max) return { changed, pending: true };
      const node = model.getNode(id);
      if (!node) continue;
      const needsObservation = !hasLayout(host) && !this.isMeasured(id);
      host.lod = initial ? 'high' : lod;
      // Request a first observation even if a declared size keeps the box unchanged.
      if (needsObservation && hasLayout(host)) this.#observe(id, host, initial);
      this.position(host, node);
      changed += 1;
    }
    return { changed, pending: false };
  }

  idOf(host: Element): string | undefined {
    for (const [id, candidate] of this.#hosts) if (candidate === host) return id;
    return undefined;
  }

  isMeasured(id: string): boolean {
    return this.#measured.has(id);
  }

  /** Ids that stay materialized regardless of culling (focused, dragging, connecting). */
  pin(id: string, pinned: boolean): void {
    if (pinned) this.#pinned.add(id);
    else this.#pinned.delete(id);
  }

  get focusedId(): string | undefined {
    return this.#focused;
  }

  set focusedId(id: string | undefined) {
    if (this.#focused === id) return;
    const previous = this.#focused ? this.#hosts.get(this.#focused) : undefined;
    this.#focused = id;
    if (previous) previous.tabIndex = -1;
    if (id) {
      this.pin(id, true);
      const host = this.#hosts.get(id);
      if (host) host.tabIndex = 0;
    }
  }

  /** Syncs the DOM to the wanted visible set; returns the ids that became materialized. */
  update(wanted: ReadonlySet<string>, options: { provisional?: boolean } = {}): string[] {
    const model = this.#options.model();
    const container = this.#options.container();
    const slot = this.#options.slot();
    if (!container) return [];
    const visible = new Set<string>();
    for (const id of wanted) if (model.getNode(id)) visible.add(id);
    for (const id of this.#pinned) if (model.getNode(id)) visible.add(id);
    const added: string[] = [];
    const authored = this.#options.authored();
    for (const [id, host] of this.#hosts)
      if (!visible.has(id)) {
        this.#release(id, host, authored.has(id));
      }
    const assigned: TpFlowNode[] = [];
    const overview = this.#options.lod() === 'low';
    for (const id of visible) {
      const node = model.getNode(id)!;
      let host = this.#hosts.get(id);
      const authoredHost = authored.get(id);
      let created = false;
      if (!host) {
        created = true;
        const pooled = authoredHost ? undefined : this.#pool.pop();
        host = authoredHost ?? pooled ?? this.#options.createHost();
        this.#hosts.set(id, host);
        // Pooled hosts stay connected and hidden: re-appending a host reconnects its whole
        // subtree (styles, controllers, ports), an order of magnitude dearer than a rebind.
        if (pooled) pooled.hidden = false;
        else if (!authoredHost && !host.isConnected) container.append(host);
        host.tabIndex = id === this.#focused ? 0 : -1;
        this.#observe(id, host);
        added.push(id);
        this.#options.onHostAdded?.(host, id);
      }
      // Keep opt-in panel visibility independent of the work budget for cold hosts.
      if (created || overview !== this.#overview) {
        // Move focus before visibility changes, even if the detail queue is still busy.
        if (
          overview &&
          host.shadowRoot?.activeElement?.closest('.panel .field, .panel .row-control')
        )
          host.focus({ preventScroll: true });
        host.toggleAttribute('data-overview', overview);
      }
      if (authoredHost) assigned.push(authoredHost);
      if (created) {
        this.#options.bind(host, node);
        // Panel rows define their anchors. Mount them once, with their final layout,
        // instead of first mounting a different tree with guessed dimensions.
        host.lod = options.provisional && !builtInPanel(host) ? 'low' : this.#options.lod();
        this.position(host, node);
      }
    }
    if (
      slot &&
      (assigned.length !== this.#lastAssigned.length ||
        assigned.some((host, index) => host !== this.#lastAssigned[index]))
    ) {
      slot.assign(...assigned);
      this.#lastAssigned = assigned;
    }
    this.#overview = overview;
    this.#visible = visible;
    return added;
  }

  /** Writes a host's transform and declared size through the object model. */
  position(host: TpFlowNode, node: FlowNode): void {
    const model = this.#options.model();
    const absolute = model.absolutePosition(node.id) ?? node.position;
    const transform = `translate(${absolute.x}px, ${absolute.y}px)`;
    if (host.style.transform !== transform) host.style.transform = transform;
    // A collapsed group keeps its frame size for when it expands; its card sizes itself.
    const size =
      model.declaredSize(node) ?? (hasLayout(host) ? undefined : model.nodeRect(node.id));
    if (size) {
      host.style.inlineSize = `${size.width}px`;
      host.style.blockSize = `${size.height}px`;
    } else {
      host.style.removeProperty('inline-size');
      host.style.removeProperty('block-size');
    }
    host.style.zIndex = String(model.nodeZ(node.id));
    host.hidden = Boolean(node.hidden);
  }

  /** Re-binds the given materialized hosts (or all) after state that they render changed. */
  rebind(ids?: Iterable<string>): void {
    const model = this.#options.model();
    for (const id of ids ?? this.#hosts.keys()) {
      const host = this.#hosts.get(id);
      const node = model.getNode(id);
      if (host && node) {
        this.#options.bind(host, node);
        this.position(host, node);
      }
    }
  }

  /** Re-positions every materialized host (after a batch of model changes). */
  reposition(ids?: Iterable<string>): void {
    const model = this.#options.model();
    for (const id of ids ?? this.#hosts.keys()) {
      const host = this.#hosts.get(id);
      const node = model.getNode(id);
      if (host && node) this.position(host, node);
    }
  }

  /** Re-reads the ports of a host after its content changed (controls, LOD). */
  remeasurePorts(id: string): void {
    const host = this.#hosts.get(id);
    if (!host || !hasLayout(host)) return;
    const rect = host.getBoundingClientRect();
    const zoom = this.#options.zoom() || 1;
    if (!rect.width && !rect.height) return;
    const previous = this.isMeasured(id) ? this.#options.model().nodeRect(id) : undefined;
    const width = rect.width / zoom;
    const height = rect.height / zoom;
    this.#measure(
      id,
      host,
      previous
        ? {
            width: stableMeasurement(width, previous.width),
            height: stableMeasurement(height, previous.height),
          }
        : { width, height },
    );
  }

  #measure(id: string, host: TpFlowNode, size: FlowSize): void {
    const ports = host.measurePorts(this.#options.zoom() || 1);
    const previous = this.#options.model().ports(id);
    for (const port of ports) {
      const old = previous.find((item) => item.id === port.id && item.measured)?.geometry;
      if (!old || old.side !== port.side) continue;
      port.x = stableMeasurement(port.x, old.x);
      port.y = stableMeasurement(port.y, old.y);
      port.width = stableMeasurement(port.width, old.width);
      port.height = stableMeasurement(port.height, old.height);
    }
    this.#options.onMeasured(id, size, ports);
  }

  clear(): void {
    const authored = this.#options.authored();
    for (const [id, host] of [...this.#hosts]) this.#release(id, host, authored.has(id));
    for (const host of this.#pool) host.remove();
    this.#pool.length = 0;
    this.#measured.clear();
    this.#visible = new Set();
    const slot = this.#options.slot();
    if (slot && this.#lastAssigned.length) {
      slot.assign();
      this.#lastAssigned = [];
    }
  }

  #release(id: string, host: TpFlowNode, authored: boolean): void {
    this.#unobserve.get(id)?.();
    this.#unobserve.delete(id);
    this.#hosts.delete(id);
    this.#options.onHostRemoved?.(host, id);
    if (authored) return;
    host.node = undefined;
    host.tabIndex = -1;
    if (this.#pool.length < POOL_SIZE) {
      host.hidden = true;
      this.#pool.push(host);
    } else host.remove();
  }

  #observe(id: string, host: TpFlowNode, initial = false): void {
    this.#unobserve.get(id)?.();
    const release = observeResize(host, (entry) => {
      const box = entry.borderBoxSize?.[0];
      const width = box ? box.inlineSize : entry.contentRect.width;
      const height = box ? box.blockSize : entry.contentRect.height;
      if (!width && !height) return;
      // A low-detail shell fills the box the layer wrote; it carries no measurement.
      if (!hasLayout(host)) return;
      this.#measured.add(id);
      this.#measure(id, host, { width, height });
      if (initial) {
        initial = false;
        const node = this.#options.model().getNode(id);
        if (node && this.#options.lod() === 'low' && this.#hosts.get(id) === host) {
          host.lod = 'low';
          this.position(host, node);
        }
      }
    });
    this.#unobserve.set(id, release);
  }
}
