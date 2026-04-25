export class VideoOverlay {
  #el;
  #frameWrap;

  constructor(root, onClose) {
    this.#el = document.createElement('div');
    this.#el.className = 'overlay overlay-video';
    this.#el.innerHTML = `
      <div class="overlay-panel">
        <div class="overlay-header">
          <div>
            <div class="overlay-type-tag">Video</div>
            <h2 class="overlay-title"></h2>
          </div>
          <button class="overlay-close" aria-label="Close">&#x2715;</button>
        </div>
        <div class="video-frame-wrap"></div>
      </div>
    `;
    root.appendChild(this.#el);
    this.#frameWrap = this.#el.querySelector('.video-frame-wrap');
    this.#el.querySelector('.overlay-close').addEventListener('click', onClose);
    this.#el.addEventListener('click', (e) => { if (e.target === this.#el) onClose(); });
  }

  show({ title, src }) {
    this.#el.querySelector('.overlay-title').textContent = title;
    this.#clearFrame();

    const isYoutube = src.includes('youtube.com') || src.includes('youtu.be');
    if (isYoutube) {
      const iframe = document.createElement('iframe');
      iframe.src = src;
      iframe.allow = 'autoplay; fullscreen; picture-in-picture';
      iframe.allowFullscreen = true;
      this.#frameWrap.appendChild(iframe);
    } else {
      const video = document.createElement('video');
      video.src = src;
      video.controls = true;
      video.playsInline = true;
      this.#frameWrap.appendChild(video);
    }

    this.#el.classList.add('visible');
  }

  hide() {
    this.#clearFrame();
    this.#el.classList.remove('visible');
  }

  stop() { this.#clearFrame(); }

  #clearFrame() {
    const existing = this.#frameWrap.firstChild;
    if (existing) {
      if (existing.tagName === 'VIDEO') { existing.pause(); existing.src = ''; }
      existing.remove();
    }
  }
}
