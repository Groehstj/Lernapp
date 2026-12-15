import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';

// jsdom lacks the Pointer Capture API that Radix (toast swipe) calls on pointer events;
// node-environment tests have no DOM at all.
if (typeof Element !== 'undefined' && !('hasPointerCapture' in Element.prototype)) {
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
  });
}
