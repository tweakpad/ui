import { expect, it, vi } from 'vitest';
import { FlowModel } from '../../../../src/foundation/flow/model/model.js';
import { NodeLayer } from '../../../../src/widgets/flow/layers/node-layer.js';
import type { TpFlowNode } from '../../../../src/widgets/flow/node/node.js';
import type { FlowLod } from '../../../../src/widgets/flow/types.js';

it('slices detail changes, follows reversals and keeps authored shells out of measurements', () => {
  const nodes = ['a', 'b', 'c'].map((id, x) => ({
    id,
    type: 'panel',
    position: { x, y: 0 },
    data: {},
  }));
  const model = new FlowModel({ document: { version: 1, nodes, edges: [] } });
  model.measure('a', { width: 220, height: 145 });
  const authored = new Map(
    nodes.map(({ id }) => [
      id,
      {
        ownerDocument: { defaultView: null },
        style: { removeProperty() {} },
        toggleAttribute: vi.fn(),
      } as unknown as TpFlowNode,
    ]),
  );
  let lod: FlowLod = 'high';
  const assign = vi.fn();
  const bind = vi.fn();
  const layer = new NodeLayer({
    model: () => model,
    container: () => ({}) as HTMLElement,
    slot: () => ({ assign }) as unknown as HTMLSlotElement,
    authored: () => authored,
    createHost: () => {
      throw new Error('Must use the authored host');
    },
    bind,
    zoom: () => 1,
    lod: () => lod,
    onMeasured: () => {
      throw new Error('Shell measurement');
    },
  });
  const all = new Set(authored.keys());
  layer.update(all);
  lod = 'low';
  layer.update(all);
  for (const host of authored.values()) {
    expect(host.toggleAttribute).toHaveBeenLastCalledWith('data-overview', true);
  }
  expect(layer.reconcileDetail(1)).toEqual({ changed: 1, pending: true });
  expect(bind).toHaveBeenCalledTimes(3);
  expect(layer.hostOf('a')!.style).toMatchObject({
    inlineSize: '220px',
    blockSize: '145px',
    transform: 'translate(0px, 0px)',
  });
  layer.remeasurePorts('a');
  layer.rebind();
  expect([...authored.values()].map((host) => host.lod)).toEqual(['low', 'high', 'high']);
  lod = 'high';
  layer.update(all);
  for (const host of authored.values()) {
    expect(host.toggleAttribute).toHaveBeenLastCalledWith('data-overview', false);
  }
  expect(layer.reconcileDetail(1)).toEqual({ changed: 1, pending: false });
  layer.update(new Set(['b']));
  expect(assign).toHaveBeenLastCalledWith(authored.get('b'));
  layer.update(all, { provisional: true });
  expect(layer.hostOf('a')).toBe(authored.get('a'));
  expect(layer.hostOf('a')!.lod).toBe('low');
  expect(layer.reconcileDetail(0)).toEqual({ changed: 0, pending: true });
  expect(layer.reconcileDetail(1)).toEqual({ changed: 1, pending: true });
  // An already rendered authored panel retains its editors on re-entry during a gesture.
  const panel = authored.get('b')!;
  Object.assign(panel, { node: model.getNode('b'), shape: 'panel' });
  layer.update(new Set());
  layer.update(new Set(['b']), { provisional: true });
  expect(panel.lod).toBe('high');
  expect(layer.reconcileDetail(0)).toEqual({ changed: 0, pending: false });
  layer.clear();
  expect(layer.reconcileDetail(1)).toEqual({ changed: 0, pending: false });
});

it('keeps the measured wire anchor across zoom noise but accepts a real row move', () => {
  const model = new FlowModel({
    schema: {
      nodes: [{ type: 'panel', label: 'Panel', ports: [{ id: 'out', direction: 'output' }] }],
    },
    document: {
      version: 1,
      nodes: ['a', 'b'].map((id, index) => ({
        id,
        type: 'panel',
        position: { x: index * 250, y: 0 },
        data: {},
      })),
      edges: [{ id: 'wire', source: 'a', sourcePort: 'out', target: 'b' }],
    },
  });
  let y = 50.828125;
  const host = {
    ownerDocument: { defaultView: null },
    style: { removeProperty() {} },
    toggleAttribute: vi.fn(),
    getBoundingClientRect: () => ({ width: 108, height: 69 }),
    measurePorts: () => [{ id: 'out', side: 'right', x: 210, y, width: 12, height: 12 }],
  } as unknown as TpFlowNode;
  const layer = new NodeLayer({
    model: () => model,
    container: () => ({}) as HTMLElement,
    slot: () => null,
    authored: () => new Map([['a', host]]),
    createHost: () => host,
    bind: () => {},
    zoom: () => 0.5,
    lod: () => 'low',
    onMeasured: (id, size, ports) => model.measure(id, size, ports),
  });
  layer.update(new Set(['a']));
  expect(host.lod).toBe('low');
  expect(layer.reconcileDetail(1).changed).toBe(1);
  expect(host.lod).toBe('high');
  layer.remeasurePorts('a');
  const endpoint = () => model.endpoint('wire', 'source')?.point;
  expect(endpoint()).toEqual({ x: 222, y: 56.828125 });
  const changed = vi.fn();
  model.subscribe(changed);
  y += 1 / 64;
  layer.remeasurePorts('a');
  expect(changed).not.toHaveBeenCalled();
  y = 80;
  layer.remeasurePorts('a');
  expect(changed).toHaveBeenCalledTimes(1);
  expect(endpoint()).toEqual({ x: 222, y: 86 });
});
