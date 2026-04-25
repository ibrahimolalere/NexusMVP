import { ArticleOverlay } from './ArticleOverlay.js';
import { AudioOverlay }   from './AudioOverlay.js';
import { VideoOverlay }   from './VideoOverlay.js';

/**
 * Routes proximity events to the correct overlay type.
 * Owns the open/close lifecycle including stopping media on close.
 */
export class OverlayManager {
  #article;
  #audio;
  #video;
  #current = null;
  #onOpen;
  #onClose;

  /**
   * @param {HTMLElement} root - container for overlay DOM elements
   * @param {Function} onOpen  - called when any overlay opens
   * @param {Function} onClose - called when any overlay closes
   */
  constructor(root, onOpen, onClose) {
    this.#onOpen  = onOpen;
    this.#onClose = onClose;

    const close = () => this.close();
    this.#article = new ArticleOverlay(root, close);
    this.#audio   = new AudioOverlay(root, close);
    this.#video   = new VideoOverlay(root, close);
  }

  /** @param {object} nodeConfig - a NODE_CONFIGS entry */
  open(nodeConfig) {
    this.close();
    this.#current = nodeConfig.id;
    switch (nodeConfig.type) {
      case 'article': this.#article.show(nodeConfig.content); break;
      case 'audio':   this.#audio.show(nodeConfig.content);   break;
      case 'video':   this.#video.show(nodeConfig.content);   break;
    }
    this.#onOpen?.();
  }

  close() {
    if (!this.#current) return;
    this.#article.hide();
    this.#audio.hide();
    this.#video.hide();
    this.#current = null;
    this.#onClose?.();
  }

  isOpen() { return this.#current !== null; }
}
