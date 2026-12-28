import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});

if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverPolyfill {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  globalThis.ResizeObserver =
    ResizeObserverPolyfill as unknown as typeof ResizeObserver;
}

if (typeof document !== 'undefined' && typeof document.elementFromPoint !== 'function') {
  document.elementFromPoint = () => null;
}

if (typeof globalThis.DOMMatrixReadOnly === 'undefined') {
  class DOMMatrixReadOnlyPolyfill {
    readonly m11: number;
    readonly m22: number;
    readonly m41: number;
    readonly m42: number;

    constructor(transform?: string) {
      const escala = transform?.match(/scale\(([-\d.]+)\)/);
      const valor = escala ? Number(escala[1]) : 1;
      this.m11 = Number.isFinite(valor) ? valor : 1;
      this.m22 = Number.isFinite(valor) ? valor : 1;
      this.m41 = 0;
      this.m42 = 0;
    }
  }

  globalThis.DOMMatrixReadOnly =
    DOMMatrixReadOnlyPolyfill as unknown as typeof DOMMatrixReadOnly;
}
