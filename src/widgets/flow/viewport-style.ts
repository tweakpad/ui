import {
  contentSecurityPolicy,
  subscribeContentSecurity,
} from '../../foundation/content-security.js';

/**
 * Camera geometry changes on every wheel event. Keep it in a private CSSOM rule
 * so moving the camera does not publish a stream of DOM attribute mutations.
 * Shared presentation sheets are immutable. Under a restricted style policy,
 * keep using the target's inline CSSOM and touch only the owned properties.
 */
export class ViewportStyle {
  #target: HTMLElement | undefined;
  #root: ShadowRoot | undefined;
  #sheet: CSSStyleSheet | undefined;
  #style: CSSStyleDeclaration | undefined;
  #unsubscribe: (() => void) | undefined;
  readonly #selector: string;
  readonly #properties: readonly string[];

  constructor(selector: string, properties: readonly string[]) {
    this.#selector = selector;
    this.#properties = properties;
  }

  for(target: HTMLElement): CSSStyleDeclaration {
    if (target !== this.#target || (!this.#root && target.isConnected)) {
      this.disconnect();
      this.#target = target;
      const root = target.getRootNode() as ShadowRoot;
      if (root.host && target.isConnected) {
        this.#root = root;
        this.#unsubscribe = subscribeContentSecurity(root.host as HTMLElement, this.#refresh);
        this.#refresh();
      }
    }
    return this.#style ?? target.style;
  }

  readonly #refresh = (): void => {
    const root = this.#root!;
    const target = this.#target!;
    const policy = contentSecurityPolicy(root.host as HTMLElement);
    const Sheet = root.ownerDocument.defaultView?.CSSStyleSheet;
    if (
      !Sheet ||
      !('adoptedStyleSheets' in root) ||
      policy.disableStyleElements ||
      policy.nonce !== undefined
    ) {
      if (this.#style) this.#move(this.#style, target.style);
      this.#removeSheet();
    } else if (!this.#sheet) {
      const sheet = new Sheet();
      sheet.insertRule(`${this.#selector} {}`);
      this.#sheet = sheet;
      this.#style = (sheet.cssRules[0] as CSSStyleRule).style;
      this.#move(target.style, this.#style);
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    }
  };

  #move(from: CSSStyleDeclaration, to: CSSStyleDeclaration): void {
    for (const key of this.#properties) {
      const value = from.getPropertyValue(key);
      if (value) {
        to.setProperty(key, value);
        from.removeProperty(key);
      }
    }
  }

  #removeSheet(): void {
    if (this.#sheet && this.#root) {
      this.#root.adoptedStyleSheets = this.#root.adoptedStyleSheets.filter(
        (s) => s !== this.#sheet,
      );
    }
    this.#sheet = undefined;
    this.#style = undefined;
  }

  disconnect(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
    this.#removeSheet();
    this.#target = undefined;
    this.#root = undefined;
  }
}
