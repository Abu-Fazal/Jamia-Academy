import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

function createMatchMedia(query) {
  return {
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  };
}

class ObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

if (typeof window !== "undefined") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: createMatchMedia,
  });
  window.scrollTo = () => {};
  window.scroll = () => {};
}

if (typeof Element !== "undefined") {
  Element.prototype.scrollIntoView = () => {};
}

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = ObserverStub;
}

if (typeof globalThis.IntersectionObserver === "undefined") {
  globalThis.IntersectionObserver = ObserverStub;
}

function createMemoryStorage() {
  const store = new Map();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key) {
      return store.has(String(key)) ? store.get(String(key)) : null;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key) {
      store.delete(String(key));
    },
    setItem(key, value) {
      store.set(String(key), String(value));
    },
  };
}

function ensureStorage(key) {
  let storage = null;
  try {
    storage = window[key];
  } catch {
    storage = null;
  }
  if (storage && typeof storage.clear === "function") {
    return storage;
  }

  const memoryStorage = createMemoryStorage();
  for (const target of [window, globalThis]) {
    try {
      Object.defineProperty(target, key, {
        value: memoryStorage,
        configurable: true,
      });
    } catch {
      // Keep whichever storage implementation is already available.
    }
  }
  return memoryStorage;
}

const testLocalStorage = ensureStorage("localStorage");
const testSessionStorage = ensureStorage("sessionStorage");

afterEach(() => {
  cleanup();
  testSessionStorage.clear();
  testLocalStorage.clear();
});
