import type { TpFlow } from '../../../../src/widgets/flow/flow.js';

const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
const center = { x: 1200, y: 850 };

/** Camera transport, grid phase, selection toolbar and reconnect regression. */
export async function checkCamera() {
  const flow = document.createElement('tp-flow');
  flow.style.cssText = 'display:block;position:fixed;inset:0;width:700px;height:450px';
  flow.wheel = 'zoom';
  flow.value = {
    version: 1,
    nodes: [{ id: 'node', type: 'panel', position: { x: 200, y: 180 }, data: {} }],
    edges: [],
  };
  document.body.append(flow);
  try {
    await flow.updateComplete;
    flow.select({ nodes: ['node'] });
    const root = flow.shadowRoot!;
    const pane = root.querySelector('.pane')!;
    const viewport = root.querySelector('.viewport')!;
    const grid = root.querySelector('tp-flow-background')!;
    const toolbar = root.querySelector('tp-flow-node-toolbar')!;
    const verify = async () => {
      await frame();
      await frame();
      const { zoom, x, y } = flow.viewport;
      const matrix = new DOMMatrixReadOnly(getComputedStyle(viewport).transform);
      if (Math.abs(matrix.a - zoom) > 0.0001 || Math.hypot(matrix.e - x, matrix.f - y) > 0.01)
        throw new Error('Lost viewport transform');
      const tile = grid.shadowRoot!.querySelector('svg > rect')?.getBoundingClientRect();
      const box = pane.getBoundingClientRect();
      if (flow.background === 'none') {
        if (tile) throw new Error('Grid still painted');
      } else {
        if (
          !tile ||
          tile.left > box.left + 0.01 ||
          tile.top > box.top + 0.01 ||
          tile.right < box.right - 0.01 ||
          tile.bottom < box.bottom - 0.01
        )
          throw new Error('Grid failed to cover the pane');
        const period = zoom * grid.gap;
        const pattern = grid.shadowRoot!.querySelector('pattern')!;
        const phase = pattern.patternTransform.baseVal.getItem(0).matrix;
        if (Math.abs(phase.a - zoom) > 0.0001 || Math.abs(phase.d - zoom) > 0.0001)
          throw new Error('Grid scale does not match the viewport');
        for (const offset of [phase.e - x, phase.f - y]) {
          if (Math.abs(offset - Math.round(offset / period) * period) > 0.01)
            throw new Error('Grid drifted off the snap points');
        }
      }
      const node = flow.nodeLayer.hostOf('node')!.getBoundingClientRect();
      const anchor = toolbar.anchor;
      if (!anchor || Math.hypot(node.x - anchor.x, node.y - anchor.y) > 0.1)
        throw new Error('Toolbar anchor drifted');
      const style = getComputedStyle(toolbar);
      const width = parseFloat(style.getPropertyValue('--tp-anchor-width'));
      if (
        style.translate === 'none' ||
        !Number.isFinite(width) ||
        Math.abs(width - node.width) > 0.1
      )
        throw new Error('Selected-node toolbar lost its positioning styles');
    };
    for (const [background, zoom] of [
      ['dots', 0.73],
      ['lines', 0.35],
      ['cross', 1.2],
      ['none', 0.6],
      ['dots', 0.5],
    ] as const) {
      flow.background = background;
      await flow.setViewport({ x: -65.75, y: 23.25, zoom }, { duration: 0 });
      await verify();
    }
    const sheetCount = root.adoptedStyleSheets.length;
    let writes = 0;
    const observer = new MutationObserver((records) => (writes += records.length));
    observer.observe(toolbar, { attributes: true, attributeFilter: ['style'] });
    observer.observe(viewport, { attributes: true, attributeFilter: ['style'] });
    observer.observe(grid.shadowRoot!, { attributes: true, subtree: true });
    await flow.setViewport({ x: 10, y: -15, zoom: 0.67 }, { duration: 0 });
    await verify();
    observer.disconnect();
    if (writes) throw new Error('Camera, toolbar or grid published attribute changes during zoom');
    for (let i = 0; i < 2; i++) {
      flow.remove();
      document.body.append(flow);
      await verify();
      if (root.adoptedStyleSheets.length !== sheetCount) throw new Error('Camera sheet leaked');
      const before = flow.viewport.zoom;
      const event = new WheelEvent('wheel', {
        clientX: 60,
        clientY: 160,
        deltaY: 18,
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      pane.dispatchEvent(event);
      await verify();
      if (!event.defaultPrevented || flow.viewport.zoom >= before)
        throw new Error('Lost wheel listener');
    }
    flow.clearSelection();
    await frame();
    await frame();
    if (getComputedStyle(toolbar).translate !== 'none')
      throw new Error('Toolbar retained a stale position after deselection');
    return true;
  } finally {
    flow.remove();
  }
}

/** Wait outside the timing loop, including any detail work left by the previous run. */
async function settled(flow: TpFlow, check?: () => void) {
  const deadline = performance.now() + 10000;
  const hosts = [...flow.querySelectorAll('tp-flow-node')];
  while (performance.now() < deadline) {
    await frame();
    check?.();
    if (
      hosts.every(
        (host) =>
          host.assignedSlot &&
          host.lod === flow.lod &&
          (!flow.edges.length || flow.model.ports(host.id).every((port) => port.measured)),
      )
    ) {
      const sliders = hosts.reduce(
        (n, host) => n + host.shadowRoot!.querySelectorAll('tp-slider').length,
        0,
      );
      if (hosts.length === 90 && sliders === 225) return;
    }
  }
  throw new Error(`Panels did not settle at ${flow.lod} detail`);
}

// Each of nine rows has nine horizontal wires. Another 56 connect to the next
// row, on a different input. An estimated evenly spaced anchor will miss both.
function connectPanels(flow: TpFlow) {
  for (let i = 0; i < 137; i++) {
    const across = i < 81;
    const from = across ? Math.floor(i / 9) * 10 + (i % 9) : i - 81;
    const edge = document.createElement('tp-flow-edge');
    edge.id = 'wire-' + i;
    edge.setAttribute('source', 'bench-' + from);
    edge.setAttribute('target', 'bench-' + (from + (across ? 1 : 10)));
    edge.setAttribute('source-port', 'out');
    edge.setAttribute('target-port', across ? 'in' : 'aux');
    flow.append(edge);
  }
}

function panelFlow() {
  const flow = document.createElement('tp-flow');
  flow.style.cssText = 'display:block;width:900px;height:700px;position:fixed;inset:0;z-index:1000';
  flow.setAttribute('density', 'compact');
  flow.setAttribute('appearance', 'flat');
  return flow;
}

async function preparePanels(flow: TpFlow, connected: boolean) {
  await flow.updateComplete;
  flow.schema = {
    rules: { defaultEdgeKind: 'bezier' },
    nodes: [2, 3].map((count) => ({
      type: 'panel' + count,
      label: 'Test',
      shape: 'panel',
      ports: connected
        ? [
            { id: 'out', direction: 'output' },
            { id: 'in', direction: 'input', control: 'v1' },
            { id: 'aux', direction: 'input', control: 'v0' },
          ]
        : [],
      properties: Array.from({ length: count }, (_, i) => ({
        key: 'v' + i,
        label: 'Value ' + i,
        control: 'slider',
      })),
    })),
  };
  await frame();
}

function appendPanels(flow: TpFlow) {
  for (let i = 0; i < 90; i++) {
    const node = document.createElement('tp-flow-node');
    node.id = 'bench-' + i;
    node.setAttribute('type', i % 2 ? 'panel3' : 'panel2');
    node.setAttribute('x', String((i % 10) * 250));
    node.setAttribute('y', String(Math.floor(i / 10) * 200));
    node.setAttribute('data', '{"v0":25,"v1":50,"v2":75}');
    flow.append(node);
  }
}

/** Issue #61. Count actual Slider updates and direction reads, independent of machine speed. */
export async function benchmarkSliderMount() {
  const prototype = customElements.get('tp-slider')!.prototype;
  const original = Object.getOwnPropertyDescriptors(prototype);
  const update = prototype.performUpdate;
  const counts = new WeakMap<HTMLElement, number>();
  const reads = new WeakSet<HTMLElement>();
  const results = [];
  try {
    Object.defineProperty(prototype, 'direction', {
      configurable: true,
      get() {
        reads.add(this);
        return original.direction?.get
          ? original.direction.get.call(this)
          : Reflect.get(Object.getPrototypeOf(prototype), 'direction', this);
      },
    });
    prototype.performUpdate = function () {
      counts.set(this, (counts.get(this) ?? 0) + 1);
      return update.call(this);
    };
    for (const direction of ['ltr', 'rtl']) {
      const flow = panelFlow();
      flow.style.direction = direction;
      flow.virtualize = false;
      flow.detailZoom = flow.minZoom = 0.04;
      document.body.append(flow);
      try {
        await preparePanels(flow, false);
        const start = performance.now();
        appendPanels(flow);
        for (let i = 0; i < 8; i++) await frame();
        const elapsed = Math.round(performance.now() - start);
        const fields = [...flow.querySelectorAll('tp-flow-node')].flatMap((host) => [
          ...host.shadowRoot!.querySelectorAll('tp-slider'),
        ]);
        if (fields.length !== 225) throw new Error('Expected 225 mounted Sliders');
        const updates = fields.reduce((sum, field) => sum + (counts.get(field) ?? 0), 0);
        if (updates < fields.length || updates > fields.length * 2)
          throw new Error(`Unexpected Slider update count: ${updates}`);
        if (fields.some((field) => reads.has(field)))
          throw new Error('Mount read Slider direction');
        for (const field of fields) {
          const root = field.shadowRoot!;
          const control = root.querySelector('.control')!.getBoundingClientRect();
          const thumb = root.querySelector('tp-slider-thumb')!.getBoundingClientRect();
          const ratio = Number(field.value) / 100;
          const expected = control.left + control.width * (direction === 'rtl' ? 1 - ratio : ratio);
          if (!control.width || Math.abs(thumb.left - expected) > 1)
            throw new Error(`Incorrect ${direction} thumb position at ${field.value}`);
        }
        results.push({ direction, sliders: fields.length, updates, elapsed });
      } finally {
        flow.remove();
      }
    }
    return results;
  } finally {
    for (const name of ['direction', 'performUpdate']) {
      if (original[name]) Object.defineProperty(prototype, name, original[name]);
      else Reflect.deleteProperty(prototype, name);
    }
  }
}

/** Issue #62, including the first zoom from an overview with no prior panel measurements. */
export async function benchmarkZoom(connected = true) {
  const flow = panelFlow();
  if (flow.detailZoom !== 0 || !flow.virtualize) throw new Error('Unexpected Flow zoom defaults');
  flow.virtualize = connected;
  flow.minZoom = 0.04;
  flow.detailZoom = connected ? 0.45 : 0;
  if (connected) flow.defaultViewport = { x: 210, y: 180, zoom: 0.2 };
  document.body.append(flow);
  try {
    await preparePanels(flow, connected);
    appendPanels(flow);
    if (connected) connectPanels(flow);
    const firstPaths = new Map<string, string>();
    const checkInitial = () => {
      for (const [id, edge] of flow.edgeLayer.rendered) {
        for (const end of [edge.source, edge.target]) {
          if (!flow.model.ports(end.nodeId).find((p) => p.id === end.portId)?.measured)
            throw new Error(`Unmeasured endpoint on first paint: ${id}`);
        }
        if (firstPaths.has(id) && firstPaths.get(id) !== edge.path.d)
          throw new Error(`Wire jumped while mounting: ${id}`);
        firstPaths.set(id, edge.path.d);
      }
    };
    await settled(flow, checkInitial);
    await frame();
    checkInitial();
    const paths = new Map(flow.edgeLayer.paths);
    if (connected && paths.size !== 137) throw new Error('Missing overview connections');
    let measurements = 0;
    const unsubscribe = flow.model.subscribe((event) => {
      if (event.origin === 'measure') measurements++;
    });
    // A culled path can be recreated, but its flow-space geometry must be identical.
    const check = () => {
      for (const [id, path] of flow.edgeLayer.paths) {
        if (paths.get(id)?.d !== path.d)
          throw new Error(`Wire moved at ${flow.viewport.zoom}: ${id}`);
      }
    };
    const move = (zoom: number) => flow.setCenter(center, { zoom, duration: 0 });
    const run = async (virtualize: boolean, detailZoom: number) => {
      flow.virtualize = virtualize;
      flow.detailZoom = detailZoom;
      await move(0.2);
      await settled(flow, check);
      // Give the last batch of controls the same settling period as the first.
      await new Promise((resolve) => setTimeout(resolve, 750));
      check();
      let slots = 0;
      const changed = () => slots++;
      const gaps: number[] = [];
      flow.shadowRoot!.addEventListener('slotchange', changed);
      await frame();
      let prev = performance.now();
      for (let i = 1; i <= 128; i++) {
        await move(0.2 * 5 ** ((64 - Math.abs(64 - i)) / 64));
        await frame();
        check();
        const t = performance.now();
        gaps.push(t - prev);
        prev = t;
      }
      flow.shadowRoot!.removeEventListener('slotchange', changed);
      await settled(flow, check);
      gaps.sort((a, b) => a - b);
      return {
        virtualize,
        detailZoom,
        slots,
        p95: Math.round(gaps[121]!),
        worst: Math.round(gaps[127]!),
        over33: gaps.filter((gap) => gap > 1000 / 30).length,
      };
    };
    // Exercise the real wheel listener and latch at a hit-tested point. A continuous
    // round trip within the initial coverage needs no new node assignments.
    const wheel = async (virtualize: boolean) => {
      flow.detailZoom = 0;
      flow.virtualize = virtualize;
      flow.wheel = 'zoom';
      await move(0.2);
      await settled(flow, check);
      await new Promise((resolve) => setTimeout(resolve, 300));
      const root = flow.shadowRoot!;
      const element = root.querySelector('.pane')!;
      const pane = element.getBoundingClientRect();
      const background = root.querySelector('tp-flow-background')!.shadowRoot!;
      let writes = 0;
      const observer = new MutationObserver((records) => (writes += records.length));
      observer.observe(root.querySelector('.viewport')!, { attributes: true });
      observer.observe(element, { attributes: true, attributeFilter: ['data-panning'] });
      observer.observe(background, { attributes: true, subtree: true });
      const clientX = pane.left + pane.width / 2;
      const clientY = pane.top + pane.height / 2;
      const gaps: number[] = [];
      let slots = 0;
      const changed = () => slots++;
      flow.shadowRoot!.addEventListener('slotchange', changed);
      await frame();
      let prev = performance.now();
      for (let i = 0; i < 96; i++) {
        let target = document.elementFromPoint(clientX, clientY);
        while (target?.shadowRoot) {
          const hit = target.shadowRoot.elementFromPoint(clientX, clientY);
          if (!hit || hit === target) break;
          target = hit;
        }
        const event = new WheelEvent('wheel', {
          clientX,
          clientY,
          deltaY: i % 48 < 24 ? -48 : 48,
          bubbles: true,
          composed: true,
          cancelable: true,
        });
        target!.dispatchEvent(event);
        if (!event.defaultPrevented) throw new Error('Wheel did not reach Flow');
        await frame();
        check();
        const t = performance.now();
        gaps.push(t - prev);
        prev = t;
        if (i === 23 && flow.viewport.zoom < 0.95) throw new Error('Wheel did not zoom in');
      }
      flow.shadowRoot!.removeEventListener('slotchange', changed);
      observer.disconnect();
      if (writes) throw new Error(`Wheel published ${writes} camera attribute changes`);
      if (Math.abs(flow.viewport.zoom - 0.2) > 0.001) throw new Error('Wheel failed to return');
      gaps.sort((a, b) => a - b);
      return {
        virtualize,
        slots,
        p95: Math.round(gaps[91]!),
        worst: Math.round(gaps[95]!),
        over33: gaps.filter((g) => g > 1000 / 30).length,
      };
    };
    const wheels = connected ? [await wheel(false), await wheel(true)] : [];
    const results = [
      await run(false, 0),
      await run(true, 0),
      await run(false, 0),
      await run(false, 0.45),
    ];
    if (connected) results.push(await run(true, 0.45));
    // Stop above the threshold as well. A round trip alone could pass even if upgrades broke.
    // Snapshot all 225 editors at rest. The very first detailed frame must expose those same
    // controls together, even while the template budget still has work to do.
    const hosts = [...flow.querySelectorAll('tp-flow-node')];
    const fields = hosts.flatMap((host) => [...host.shadowRoot!.querySelectorAll('tp-slider')]);
    const layers = hosts.map((host) => host.shadowRoot!.querySelector('.skeletons')!);
    const bars = layers.flatMap((layer) => [...layer.children]);
    if (fields.length !== 225 || bars.length !== fields.length)
      throw new Error('Expected one compact skeleton per mounted field');
    if (
      layers.some(
        (layer) =>
          layer.getAttribute('aria-hidden') !== 'true' ||
          getComputedStyle(layer).pointerEvents !== 'none',
      )
    )
      throw new Error('Decorative placeholders exposed to interaction');
    if (
      bars.some(
        (bar) =>
          !bar.getBoundingClientRect().height ||
          getComputedStyle(bar).backgroundColor === 'rgba(0, 0, 0, 0)',
      )
    )
      throw new Error('Compact field skeleton missing its size or fill');
    const checkFields = (visible: boolean) => {
      for (const control of fields) {
        if (
          !control.isConnected ||
          control.checkVisibility({ visibilityProperty: true }) !== visible
        )
          throw new Error('Panel editor replaced or at the wrong detail level');
        const row = control.closest('.field, .row-control')!;
        if (row.getAnimations().length) throw new Error('Panel zoom animated individual fields');
      }
    };
    const bands = hosts.map((host) => host.shadowRoot!.querySelector('.editors')!);
    const opacities = () =>
      new Set(
        bands.map((band, index) => {
          const value = Number(getComputedStyle(band).opacity);
          const skeleton = Number(getComputedStyle(layers[index]!).opacity);
          if (Math.abs(value + skeleton - 1) > 0.001)
            throw new Error('Skeleton and editor did not crossfade together');
          return value;
        }),
      );
    const timed = parseFloat(getComputedStyle(bands[0]!).transitionDuration) > 0;
    const expectFade = async (end: 0 | 1, requireIntermediate = timed) => {
      let intermediate = false;
      const until = performance.now() + 2000;
      do {
        const values = opacities();
        if (values.size !== 1) throw new Error('Editor fade cascaded across panels');
        if (values.has(end)) {
          if (requireIntermediate && !intermediate) throw new Error('Editor fade skipped');
          checkFields(end === 1);
          return;
        }
        if (!values.has(1 - end)) {
          // Opacity alone can animate even when the controls have stopped painting.
          checkFields(true);
          intermediate = true;
        }
        await frame();
        check();
      } while (performance.now() < until);
      throw new Error('Editor fade did not finish');
    };
    await expectFade(0, false);
    let hostReads = 0;
    for (const host of hosts) {
      const read = host.getBoundingClientRect.bind(host);
      host.getBoundingClientRect = () => {
        hostReads++;
        return read();
      };
    }
    await move(0.61);
    await frame();
    checkFields(true);
    await expectFade(1);
    await move(0.35);
    await frame();
    await expectFade(0);
    await move(0.61);
    await frame();
    checkFields(true);
    await expectFade(1);
    if (timed) {
      await move(0.35);
      const deadline = performance.now() + 1500;
      while (opacities().has(1) && performance.now() < deadline) await frame();
      if (opacities().has(1) || opacities().has(0)) throw new Error('Could not reverse mid-fade');
      await move(0.61);
      await frame();
      checkFields(true);
      await expectFade(1, false);
    }
    await settled(flow, check);
    await frame();
    check();
    checkFields(true);
    for (const host of hosts) Reflect.deleteProperty(host, 'getBoundingClientRect');
    if (hostReads) throw new Error(`Detail change read ${hostReads} host boxes`);
    unsubscribe();
    if (measurements || flow.edgeLayer.paths.size !== paths.size)
      throw new Error(
        `Zoom changed geometry: ${measurements} measurements, ${flow.edgeLayer.paths.size} wires`,
      );
    // Independent of the path cache, check the SVG ends against the actual port buttons.
    const bounds = flow.shadowRoot!.querySelector('.viewport')!.getBoundingClientRect();
    let maxError = 0;
    for (const edge of flow.edgeLayer.rendered.values()) {
      for (const end of [edge.source, edge.target]) {
        const host = flow.nodeLayer.hostOf(end.nodeId)!;
        const button = host.portElement(end.portId!)!.button!.getBoundingClientRect();
        const x = end.side === 'left' ? button.left : button.right;
        const y = button.top + button.height / 2;
        const error = Math.hypot(
          bounds.left + end.point.x * flow.viewport.zoom - x,
          bounds.top + end.point.y * flow.viewport.zoom - y,
        );
        maxError = Math.max(maxError, error);
      }
    }
    if (maxError > 0.5) throw new Error(`Wire missed a port by ${maxError}px`);
    if (connected) {
      // Ports straddle the card. A paint boundary that clips the outside half
      // still looks aligned if the test only measures port centers.
      const panel = flow.nodeLayer.hostOf('bench-45')!;
      const box = panel.getBoundingClientRect();
      for (const id of ['in', 'out']) {
        const port = panel.portElement(id)!;
        const rect = port.button!.getBoundingClientRect();
        const x = id === 'in' ? box.left - rect.width / 4 : box.right + rect.width / 4;
        const y = rect.top + rect.height / 2;
        let hit = document.elementFromPoint(x, y);
        while (hit?.shadowRoot) {
          const next = hit.shadowRoot.elementFromPoint(x, y);
          if (!next || next === hit) break;
          hit = next;
        }
        if (hit !== port.button) throw new Error(`Outer half of port ${id} is clipped`);
      }
      // The outer columns leave the node margin at 100%, while their wires
      // are close enough to keep for a reversal. A distant pan must release both.
      const nearby = new Map(flow.edgeLayer.paths);
      const ports = hosts.flatMap((host) => [...host.shadowRoot!.querySelectorAll('tp-flow-port')]);
      let portWrites = 0;
      const observer = new MutationObserver((changes) => (portWrites += changes.length));
      for (const port of ports)
        observer.observe(port, { attributes: true, attributeFilter: ['style'] });
      try {
        await move(1);
        await new Promise((resolve) => setTimeout(resolve, 250));
        await frame();
        if (flow.visibleNodeIds.length === hosts.length) throw new Error('No nodes culled');
        for (const [id, path] of nearby)
          if (flow.edgeLayer.paths.get(id) !== path)
            throw new Error(`Nearby wire rebuilt when nodes were culled: ${id}`);
        await flow.setCenter({ x: 12000, y: 850 }, { zoom: 1, duration: 0 });
        await frame();
        await frame();
        if (flow.edgeLayer.paths.size) throw new Error('Distant wires were retained');
        await move(0.61);
        await settled(flow, check);
        await frame();
        await frame();
        check();
        if (flow.edgeLayer.paths.size !== nearby.size) throw new Error('Wires failed to return');
        if (portWrites) throw new Error(`Re-entry rewrote ${portWrites} unchanged port positions`);
      } finally {
        observer.disconnect();
      }
    }
    // A custom field can have a different height from its siblings. Reserve its
    // measured space through a round trip, even when the port below it moves.
    if (connected) {
      const host = flow.nodeLayer.hostOf('bench-1')!;
      const row = host.shadowRoot!.querySelector<HTMLElement>('[data-port-id="aux"]')!;
      const anchor = () => flow.model.endpoint('wire-0', 'target')!.point.y;
      const editor = row.querySelector('tp-slider')!;
      editor.style.minBlockSize = '41.5px';
      await frame();
      await frame();
      const height = row.getBoundingClientRect().height / flow.viewport.zoom;
      const expanded = anchor();
      const placeholder = host.shadowRoot!.querySelector('.skeletons > span')!;
      if (height < 41) throw new Error('Variable-height field failed to expand');
      for (const zoom of [0.35, 0.61]) {
        await move(zoom);
        await settled(flow);
        if (
          Math.abs(row.getBoundingClientRect().height / zoom - height) > 0.1 ||
          Math.abs(placeholder.getBoundingClientRect().height / zoom - height) > 0.1 ||
          Math.abs(anchor() - expanded) > 0.1
        )
          throw new Error('Compact field lost its measured height or shifted the next port');
      }
      // The same measurement path must notice an internal change to a fixed-size node.
      host.style.blockSize = '250px';
      await frame();
      await frame();
      const before = anchor();
      row.style.blockSize = `${row.getBoundingClientRect().height / flow.viewport.zoom + 15}px`;
      await frame();
      await frame();
      if (Math.abs(anchor() - before - 15) > 0.5)
        throw new Error(`Connected input moved by ${anchor() - before} instead of 15`);
    }
    return { edges: paths.size, measurements, hostReads, maxError, wheels, results };
  } finally {
    flow.remove();
  }
}
