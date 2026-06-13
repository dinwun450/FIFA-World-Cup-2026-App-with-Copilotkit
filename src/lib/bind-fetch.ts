const BOUND_FETCH_MARKER = Symbol.for("fifa-app.bound-fetch");

type BoundFetch = typeof fetch & {
  [BOUND_FETCH_MARKER]?: true;
};

export function ensureBoundFetch() {
  if (typeof globalThis.fetch !== "function") return;

  const currentFetch = globalThis.fetch as BoundFetch;
  if (currentFetch[BOUND_FETCH_MARKER]) return;

  const boundFetch = currentFetch.bind(globalThis) as BoundFetch;
  boundFetch[BOUND_FETCH_MARKER] = true;
  globalThis.fetch = boundFetch;
}
