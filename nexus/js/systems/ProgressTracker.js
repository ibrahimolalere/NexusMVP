/**
 * Tracks which content nodes the user has visited.
 * Dispatches 'progress' and 'complete' CustomEvents when state changes.
 */
export class ProgressTracker extends EventTarget {
  #visited = new Set();
  #total;

  constructor(totalNodes) {
    super();
    this.#total = totalNodes;
  }

  markVisited(nodeId) {
    if (this.#visited.has(nodeId)) return;
    this.#visited.add(nodeId);
    this.dispatchEvent(new CustomEvent('progress', {
      detail: { visited: this.#visited.size, total: this.#total }
    }));
    if (this.#visited.size >= this.#total) {
      this.dispatchEvent(new CustomEvent('complete'));
    }
  }

  get visited() { return this.#visited.size; }
  get total()   { return this.#total; }
  isComplete()  { return this.#visited.size >= this.#total; }
}
