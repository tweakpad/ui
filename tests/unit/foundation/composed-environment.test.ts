import { describe, expect, it } from 'vitest';
import {
  affectsEnvironment,
  changedStyleProperties,
  ComposedEnvironmentObserver,
} from '../../../src/foundation/composed-environment.js';

const record = (attributeName: string, oldValue: string | null, value: string | null) => ({
  attributeName,
  oldValue,
  target: { getAttribute: () => value } as unknown as Node,
});

describe('composed environment observation', () => {
  it('lists the inline properties a style change touched', () => {
    expect([...changedStyleProperties(null, 'user-select: none; cursor: grabbing;')]).toEqual([
      'user-select',
      'cursor',
    ]);
    expect([
      ...changedStyleProperties('cursor: grabbing; --tp-x: 1', 'cursor: grabbing; --tp-x: 2'),
    ]).toEqual(['--tp-x']);
    expect([...changedStyleProperties('Direction: RTL', 'direction: RTL')]).toEqual([]);
  });

  it('reads the environment again only for changes that can alter it', () => {
    // A drag leasing user-select and cursor on the root element, and its release.
    expect(affectsEnvironment(record('style', null, 'user-select: none; cursor: grabbing;'))).toBe(
      false,
    );
    expect(affectsEnvironment(record('style', 'user-select: none; cursor: grabbing;', ''))).toBe(
      false,
    );
    expect(
      affectsEnvironment(record('style', 'cursor: grabbing;', 'cursor: grabbing; direction: rtl')),
    ).toBe(true);
    expect(affectsEnvironment(record('style', '', '--tp-background: red'))).toBe(true);
    expect(affectsEnvironment(record('style', 'color-scheme: dark', ''))).toBe(true);
    for (const name of ['dir', 'lang', 'class', 'slot', 'data-theme'])
      expect(affectsEnvironment(record(name, null, 'x'))).toBe(true);
  });

  it('does not read the environment again when a positioned surface around it moves', () => {
    // A surface that follows its anchor while the page scrolls: placement and geometry only.
    const before =
      'position: fixed; left: 0px; top: 0px; translate: 80px 152px; --tp-anchor-width: 80px; --tp-anchor-height: 40px; --tp-available-width: 784px; --tp-available-height: 432px; --tp-transform-origin: 40px -8px;';
    const after =
      'position: fixed; left: 0px; top: 0px; translate: 80px 150px; --tp-anchor-width: 80px; --tp-anchor-height: 40px; --tp-available-width: 784px; --tp-available-height: 434px; --tp-transform-origin: 40px -8px;';
    expect(affectsEnvironment(record('style', before, after))).toBe(false);
    // A theme token written inline beside them still does.
    expect(affectsEnvironment(record('style', before, `${after} --tp-radius: 2px;`))).toBe(true);
  });

  it('ignores per-frame scroll-edge geometry but observes the public distance token', () => {
    expect(affectsEnvironment(record('style', '', '--_tp-scroll-edge-position: 0px 20px'))).toBe(
      false,
    );
    expect(affectsEnvironment(record('style', '', '--tp-scroll-edge-fade-size: 0px'))).toBe(true);
  });

  it('leaves a surface geometry inherited from an ancestor out of the environment', () => {
    let callback: ((records: unknown[]) => void) | undefined;
    class FakeMutationObserver {
      constructor(next: (records: unknown[]) => void) {
        callback = next;
      }
      observe(): void {}
      disconnect(): void {}
    }
    const values: Record<string, string> = {
      '--tp-available-height': '432px',
      '--tp-background': 'white',
    };
    const names = Object.keys(values);
    const style = {
      get length() {
        return names.length;
      },
      ...Object.fromEntries(names.map((name, index) => [index, name])),
      getPropertyValue: (name: string) => values[name] ?? '',
      direction: 'ltr',
      writingMode: 'horizontal-tb',
      colorScheme: 'normal',
    };
    const view = {
      MutationObserver: FakeMutationObserver,
      matchMedia: () => ({
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
      getComputedStyle: () => style,
    };
    const owner = {
      nodeType: 1,
      localName: 'tp-menu',
      isConnected: true,
      parentNode: null,
      assignedSlot: null,
      lang: '',
      closest: () => null,
      getAttribute: () => null,
      getRootNode: () => ({}),
      ownerDocument: { defaultView: view, documentElement: { lang: '' } },
    } as unknown as HTMLElement;
    let changed = 0;
    const observer = new ComposedEnvironmentObserver(owner, () => void (changed += 1));
    observer.connect();
    // The class of an ancestor changed while the surface around the owner moved.
    values['--tp-available-height'] = '300px';
    callback!([record('class', 'a', 'b')]);
    expect(changed).toBe(0);
    values['--tp-background'] = 'black';
    callback!([record('class', 'b', 'c')]);
    expect(changed).toBe(1);
    observer.disconnect();
  });

  function environment() {
    let callback: ((records: unknown[]) => void) | undefined;
    const errors: unknown[] = [];
    const options: unknown[] = [];
    class FakeMutationObserver {
      constructor(next: (records: unknown[]) => void) {
        callback = next;
      }
      observe(_: unknown, init: unknown): void {
        options.push(init);
      }
      disconnect(): void {}
    }
    let reads = 0;
    const style = {
      length: 0,
      direction: 'ltr',
      writingMode: 'horizontal-tb',
      colorScheme: 'normal',
    };
    const view = {
      MutationObserver: FakeMutationObserver,
      reportError: (error: unknown) => errors.push(error),
      matchMedia: () => ({
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
      getComputedStyle: () => {
        reads += 1;
        return style;
      },
    };
    const owner = {
      nodeType: 1,
      localName: 'tp-menu',
      isConnected: true,
      parentNode: null,
      assignedSlot: null,
      lang: '',
      closest: () => null,
      getAttribute: () => null,
      getRootNode: () => ({}),
      ownerDocument: { defaultView: view, documentElement: { lang: '' } },
    } as unknown as HTMLElement;
    return {
      owner,
      errors,
      options,
      reads: () => reads,
      style,
      notify: (records: unknown[]) => callback!(records),
    };
  }

  it('reports subscriber errors without skipping later subscribers on the same ancestor', () => {
    const { owner, errors, notify, style } = environment();
    const failure = new Error('subscriber failed');
    let changes = 0;
    const first = new ComposedEnvironmentObserver(owner, () => {
      throw failure;
    });
    const second = new ComposedEnvironmentObserver(owner, () => changes++);
    first.connect();
    second.connect();
    style.direction = 'rtl';
    notify([record('dir', 'ltr', 'rtl')]);
    expect(changes).toBe(1);
    expect(errors).toEqual([failure]);
    first.disconnect();
    second.disconnect();
  });

  it('observes a shared ancestor once and releases subscriptions independently', () => {
    const { owner, options, style, notify } = environment();
    const child = () => Object.assign({}, owner, { parentNode: owner });
    const changes = [0, 0];
    const first = new ComposedEnvironmentObserver(child(), () => changes[0]!++);
    const second = new ComposedEnvironmentObserver(child(), () => changes[1]!++);
    first.connect();
    second.connect();
    expect(options).toHaveLength(3);
    first.disconnect();
    second.disconnect();
    const next = new ComposedEnvironmentObserver(owner, () => changes[0]!++);
    const other = new ComposedEnvironmentObserver(owner, () => changes[1]!++);
    next.connect();
    other.connect();
    expect(options).toHaveLength(4);
    style.direction = 'rtl';
    notify([record('dir', 'ltr', 'rtl')]);
    expect(changes).toEqual([1, 1]);
    next.disconnect();
    style.direction = 'ltr';
    notify([record('dir', 'rtl', 'ltr')]);
    expect(changes).toEqual([1, 2]);
    other.disconnect();
  });

  it('tracks manual reassignment without reconnecting every sibling', async () => {
    const { owner, reads, notify, style } = environment();
    const root = Object.assign(new EventTarget(), { slotAssignment: 'manual' });
    const slot = Object.assign(new EventTarget(), {
      nodeType: 1,
      localName: 'slot',
      getRootNode: () => root,
      getAttribute: () => null,
    });
    const child = Object.assign(owner, { parentElement: { shadowRoot: root } });
    const assign = async (assignedSlot: typeof slot | null) => {
      Object.assign(child, { assignedSlot });
      slot.dispatchEvent(new Event('slotchange'));
      root.dispatchEvent(new Event('slotchange'));
      await Promise.resolve();
    };
    let changed = 0;
    const observer = new ComposedEnvironmentObserver(owner, () => void (changed += 1));
    observer.connect();
    await assign(slot);
    expect(changed).toBe(1);
    const connected = reads();
    await assign(slot);
    expect([changed, reads()]).toEqual([1, connected]);
    await assign(null);
    expect([changed, reads()]).toEqual([1, connected]);
    await assign(slot);
    expect([changed, reads()]).toEqual([1, connected]);
    await assign(null);
    style.direction = 'rtl';
    notify([record('dir', 'ltr', 'rtl')]);
    expect([changed, reads()]).toEqual([1, connected]);
    await assign(slot);
    expect([changed, reads()]).toEqual([2, connected + 1]);
    await assign(Object.assign(new EventTarget(), { ...slot }));
    expect(changed).toBe(3);
    const pending = assign(null);
    observer.disconnect();
    await pending;
    await assign(slot);
    expect(changed).toBe(3);
  });

  it('observes old values and checks only when a record affects the environment', () => {
    const { owner, options, reads, style, notify } = environment();
    let changed = 0;
    const observer = new ComposedEnvironmentObserver(owner, () => void (changed += 1));
    observer.connect();
    expect(options).toEqual([
      expect.objectContaining({ attributes: true, attributeOldValue: true }),
    ]);
    const connected = reads();
    notify([record('style', null, 'user-select: none; cursor: grabbing;')]);
    expect(reads()).toBe(connected);
    style.direction = 'rtl';
    notify([record('style', 'cursor: grabbing;', 'cursor: grabbing; direction: rtl')]);
    expect(reads()).toBe(connected + 1);
    expect(changed).toBe(1);
    observer.disconnect();
  });
});
