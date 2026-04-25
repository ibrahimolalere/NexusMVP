export class AudioOverlay {
  #el;
  #audio = null;
  #playBtn;
  #progressEl;
  #timeEl;
  #visEl;
  #isPlaying = false;
  #raf = null;

  constructor(root, onClose) {
    this.#el = document.createElement('div');
    this.#el.className = 'overlay overlay-audio';
    this.#el.innerHTML = `
      <div class="overlay-panel">
        <div class="overlay-header">
          <div>
            <div class="overlay-type-tag">Audio</div>
            <h2 class="overlay-title"></h2>
          </div>
          <button class="overlay-close" aria-label="Close">&#x2715;</button>
        </div>
        <div class="audio-player">
          <div class="audio-visualizer" id="audio-vis"></div>
          <div class="audio-meta">
            <span class="audio-name"></span>
            <span class="audio-time">0:00</span>
          </div>
          <div class="audio-scrubber">
            <div class="audio-progress"></div>
          </div>
          <div class="audio-controls">
            <button class="audio-play-btn" aria-label="Play">&#9654;</button>
            <span class="audio-label">Click play to begin</span>
          </div>
        </div>
      </div>
    `;
    root.appendChild(this.#el);

    this.#playBtn    = this.#el.querySelector('.audio-play-btn');
    this.#progressEl = this.#el.querySelector('.audio-progress');
    this.#timeEl     = this.#el.querySelector('.audio-time');
    this.#visEl      = this.#el.querySelector('.audio-visualizer');

    // Build visualizer bars
    for (let i = 0; i < 18; i++) {
      const bar = document.createElement('div');
      bar.className = 'audio-bar';
      const h  = 8 + Math.random() * 36;
      const dur = (0.38 + Math.random() * 0.55).toFixed(2);
      bar.style.setProperty('--h', `${h}px`);
      bar.style.setProperty('--dur', `${dur}s`);
      bar.style.height = '6px';
      this.#visEl.appendChild(bar);
    }

    this.#playBtn.addEventListener('click', () => this.#togglePlay());

    this.#el.querySelector('.overlay-close').addEventListener('click', onClose);
    this.#el.addEventListener('click', (e) => { if (e.target === this.#el) onClose(); });

    // Scrubber seek
    this.#el.querySelector('.audio-scrubber').addEventListener('click', (e) => {
      if (!this.#audio) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = (e.clientX - rect.left) / rect.width;
      this.#audio.currentTime = ratio * this.#audio.duration;
    });
  }

  show({ title, src, label }) {
    this.#el.querySelector('.overlay-title').textContent = title;
    this.#el.querySelector('.audio-name').textContent = label || '';

    if (!this.#audio || this.#audio.src !== src) {
      this.stop();
      this.#audio = new Audio(src);
      this.#audio.crossOrigin = 'anonymous';
      this.#audio.preload = 'metadata';
      this.#audio.addEventListener('ended', () => this.#onEnded());
      this.#audio.addEventListener('timeupdate', () => this.#onTimeUpdate());
    }

    this.#playBtn.textContent = '▶';
    this.#isPlaying = false;
    this.#progressEl.style.width = '0%';
    this.#timeEl.textContent = '0:00';
    this.#visEl.classList.remove('playing');
    this.#el.classList.add('visible');
  }

  hide() {
    this.stop();
    this.#el.classList.remove('visible');
  }

  stop() {
    if (this.#audio) {
      this.#audio.pause();
      this.#audio.currentTime = 0;
    }
    this.#isPlaying = false;
    this.#visEl?.classList.remove('playing');
    if (this.#raf) { cancelAnimationFrame(this.#raf); this.#raf = null; }
  }

  #togglePlay() {
    if (!this.#audio) return;
    if (this.#isPlaying) {
      this.#audio.pause();
      this.#isPlaying = false;
      this.#playBtn.textContent = '▶';
      this.#visEl.classList.remove('playing');
    } else {
      this.#audio.play().catch(() => {});
      this.#isPlaying = true;
      this.#playBtn.textContent = '⏸';
      this.#visEl.classList.add('playing');
    }
  }

  #onTimeUpdate() {
    if (!this.#audio || !this.#audio.duration) return;
    const pct = (this.#audio.currentTime / this.#audio.duration) * 100;
    this.#progressEl.style.width = `${pct}%`;
    this.#timeEl.textContent = this.#fmt(this.#audio.currentTime);
  }

  #onEnded() {
    this.#isPlaying = false;
    this.#playBtn.textContent = '▶';
    this.#visEl.classList.remove('playing');
    this.#progressEl.style.width = '100%';
  }

  #fmt(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  }
}
