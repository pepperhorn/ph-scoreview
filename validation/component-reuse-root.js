// Only the reuse fixture resolves the host's react-dom/client import here.
// Keep T5's clock, listeners, geometry, click, cursor and pixel checks intact.
import { cloneElement, createElement, StrictMode } from 'react';
import { createRoot as createReactRoot } from 'react-dom/client';

export function createRoot(element) {
  const root = createReactRoot(element);
  let reader;
  window.startLarge = xml => root.render(cloneElement(reader, {
    musicXml: xml,
    onReady: () => { throw new Error('interrupted score reported ready'); },
  }));
  return {
    render(next) {
      reader = next;
      root.render(window.strictReader ? createElement(StrictMode, null, reader) : reader);
    },
    unmount() {
      reader = undefined;
      root.unmount();
    },
  };
}
