import { composedParent } from './focus.js';
import { resolvesReducedMotion } from './motion.js';
import { themeTokens } from './generated-style.js';
import { POSITIONING_PROPERTIES } from './positioning-properties.js';
import { resolveLocale } from './services.js';

/**
 * Inline declarations that can change what the environment signature reads: the inherited
 * direction, writing mode and color scheme, and `all`; theme tokens are custom properties.
 */
const ENVIRONMENT_PROPERTIES: ReadonlySet<string> = new Set([
  'direction',
  'writing-mode',
  'color-scheme',
  'all',
]);

/** The declarations of a `style` attribute value, by property name. */
function declarations(text: string | null): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of (text ?? '').split(';')) {
    const colon = part.indexOf(':');
    if (colon < 0) continue;
    const raw = part.slice(0, colon).trim();
    // Custom property names are case-sensitive; the others are not.
    if (raw) map.set(raw.startsWith('--') ? raw : raw.toLowerCase(), part.slice(colon + 1).trim());
  }
  return map;
}

/** The property names whose declared value differs between two `style` attribute values. */
export function changedStyleProperties(previous: string | null, next: string | null): Set<string> {
  const before = declarations(previous);
  const after = declarations(next);
  const changed = new Set<string>();
  for (const [name, value] of before) if (after.get(name) !== value) changed.add(name);
  for (const name of after.keys()) if (!before.has(name)) changed.add(name);
  return changed;
}

/**
 * Whether an attribute mutation on the composed chain can change the environment: every observed
 * attribute can, except an inline `style` change that touches none of the environment's properties
 * (a drag that leases `user-select` and `cursor` on the root element, or a positioned surface
 * that moves: its placement and the geometry custom properties of `positionSurface`), which would
 * otherwise make every observer inside read computed styles at once.
 */
export function affectsEnvironment(
  record: Pick<MutationRecord, 'attributeName' | 'oldValue' | 'target'>,
): boolean {
  if (record.attributeName !== 'style') return true;
  const next = (record.target as Element).getAttribute?.('style') ?? null;
  for (const name of changedStyleProperties(record.oldValue, next))
    if (
      ENVIRONMENT_PROPERTIES.has(name) ||
      (name.startsWith('--') &&
        !name.startsWith('--_tp-scroll-edge-') &&
        !POSITIONING_PROPERTIES.has(name))
    )
      return true;
  return false;
}

// One registration per inherited element, regardless of the number of controls below it.
// In particular, a moving surface pays for one style diff before any subscriber is notified.
const inheritedAttributes = new WeakMap<
  Element,
  {
    observer: MutationObserver;
    subscribers: Set<() => void>;
  }
>();

function observeAttributes(
  element: Element,
  view: Window & typeof globalThis,
  check: () => void,
): () => void {
  let entry = inheritedAttributes.get(element);
  if (!entry) {
    const subscribers = new Set<() => void>();
    const observer = new view.MutationObserver((records) => {
      if (!records.some(affectsEnvironment)) return;
      for (const notify of [...subscribers]) {
        try {
          notify();
        } catch (error) {
          // Preserve the error isolation of independent MutationObservers.
          view.reportError(error);
        }
      }
    });
    observer.observe(element, {
      attributes: true,
      attributeOldValue: true,
      attributeFilter: [
        'dir',
        'lang',
        'motion-policy',
        'class',
        'style',
        'slot',
        'data-theme',
        'density',
        'appearance',
      ],
    });
    entry = { observer, subscribers };
    inheritedAttributes.set(element, entry);
  }
  entry.subscribers.add(check);
  return () => {
    entry.subscribers.delete(check);
    if (!entry.subscribers.size) {
      entry.observer.disconnect();
      inheritedAttributes.delete(element);
    }
  };
}

/**
 * Observe a component's composed inheritance chain, not unrelated page mutations: its direction,
 * writing mode, color scheme, language, motion policy and theme tokens.
 */
export class ComposedEnvironmentObserver {
  #cleanups: (() => void)[] = [];
  #media: MediaQueryList[] = [];
  #manual: Element[] = [];
  #stale = false;
  #signature = '';
  constructor(
    private owner: HTMLElement,
    private changed: () => void,
    // Components that consume only a subset need not enumerate all inherited theme tokens.
    private signature?: () => string,
  ) {}
  connect(): void {
    this.disconnect();
    const view = this.owner.ownerDocument.defaultView;
    if (!view) return;
    for (let node: Node | null = this.owner; node; node = composedParent(node)) {
      if (node.nodeType !== 1) continue;
      const element = node as Element;
      this.#cleanups.push(observeAttributes(element, view, this.#check));
      const root = element.parentElement?.shadowRoot;
      if (root?.slotAssignment === 'manual') {
        // A virtualized child stays connected. Keep its subscriptions while unassigned
        // so returning to the same slot costs nothing unless an ancestor actually changed.
        // Listen on the root to see assignment to a different slot as well.
        this.#manual.push(element);
        const slot = element.assignedSlot;
        const connection = this.#cleanups;
        const checkAssignment = () => {
          if (!element.assignedSlot || (element.assignedSlot === slot && !this.#stale)) return;
          queueMicrotask(() => {
            if (this.#cleanups !== connection || !element.assignedSlot) return;
            if (element.assignedSlot !== slot) this.#reconnect();
            else if (this.#stale) this.#check();
          });
        };
        root.addEventListener('slotchange', checkAssignment);
        this.#cleanups.push(() => root.removeEventListener('slotchange', checkAssignment));
        if (!slot) return;
      }
      if (
        element.localName === 'slot' &&
        (element.getRootNode() as ShadowRoot).slotAssignment !== 'manual'
      ) {
        element.addEventListener('slotchange', this.#reconnect);
        this.#cleanups.push(() => element.removeEventListener('slotchange', this.#reconnect));
      }
    }
    for (const query of ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)']) {
      const media = view.matchMedia(query);
      media.addEventListener('change', this.#check);
      this.#media.push(media);
    }
    this.#signature = this.#read();
  }
  #read(): string {
    if (this.signature) return this.signature();
    const style = this.owner.ownerDocument.defaultView!.getComputedStyle(this.owner);
    const tokens = themeTokens(style);
    // A surface's geometry, which its descendants inherit, is not part of their environment.
    for (const name of POSITIONING_PROPERTIES) tokens.delete(name);
    return JSON.stringify([
      style.direction,
      style.writingMode,
      style.colorScheme,
      resolveLocale(this.owner),
      resolvesReducedMotion(this.owner),
      ...[...tokens.keys()].sort().map((key) => `${key}:${tokens.get(key)}`),
    ]);
  }
  #check = (): void => {
    if (!this.owner.isConnected) return;
    this.#stale = this.#manual.some((child) => !child.assignedSlot);
    if (this.#stale) return;
    const next = this.#read();
    if (next === this.#signature) return;
    this.#signature = next;
    this.changed();
  };
  #reconnect = (): void => {
    this.connect();
    this.changed();
  };
  disconnect(): void {
    for (const cleanup of this.#cleanups) cleanup();
    this.#cleanups = [];
    this.#manual = [];
    this.#stale = false;
    for (const media of this.#media) media.removeEventListener('change', this.#check);
    this.#media = [];
  }
}
