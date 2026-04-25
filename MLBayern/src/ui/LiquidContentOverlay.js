export class LiquidContentOverlay {
  constructor(parent, { onOpen, onClose }) {
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.audio = null;
    this.isPlaying = false;

    this.el = document.createElement('div');
    this.el.className = 'liquid-overlay';
    this.el.innerHTML = `
      <div class="liquid-overlay-panel">
        <div class="liquid-overlay-header">
          <div>
            <p class="liquid-overlay-type"></p>
            <h2 class="liquid-overlay-title"></h2>
          </div>
          <button class="liquid-overlay-close" type="button" aria-label="Close">Close</button>
        </div>
        <div class="liquid-overlay-body"></div>
      </div>
    `;

    parent.appendChild(this.el);

    this.typeEl = this.el.querySelector('.liquid-overlay-type');
    this.titleEl = this.el.querySelector('.liquid-overlay-title');
    this.bodyEl = this.el.querySelector('.liquid-overlay-body');
    this.closeBtn = this.el.querySelector('.liquid-overlay-close');

    this.closeBtn.addEventListener('click', () => this.hide());
    this.el.addEventListener('click', (event) => {
      if (event.target === this.el) this.hide();
    });
  }

  show(payload) {
    if (!payload?.content?.type) return;
    this.#teardownMedia();

    this.typeEl.textContent = payload.content.type;
    this.titleEl.textContent = payload.content.title || payload.metadata?.title || payload.label || 'Content';
    this.bodyEl.innerHTML = '';

    if (payload.content.type === 'article') this.#renderArticle(payload.content);
    if (payload.content.type === 'audio') this.#renderAudio(payload.content);
    if (payload.content.type === 'video') this.#renderVideo(payload.content);

    this.el.classList.add('visible');
    this.onOpen?.(payload);
  }

  hide() {
    if (!this.isOpen()) return;
    this.#teardownMedia();
    this.el.classList.remove('visible');
    this.onClose?.();
  }

  isOpen() {
    return this.el.classList.contains('visible');
  }

  #renderArticle(content) {
    if (content.url) {
      const iframe = document.createElement('iframe');
      iframe.src = content.url;
      // Use styles to make iframe look good in the modal
      iframe.style.width = '100%';
      iframe.style.height = '70vh';
      iframe.style.border = 'none';
      iframe.style.borderRadius = '12px';
      this.bodyEl.appendChild(iframe);
    } else {
      const article = document.createElement('div');
      article.className = 'liquid-article';
      article.innerHTML = content.body || '';
      this.bodyEl.appendChild(article);
    }
  }

  #renderAudio(content) {
    const wrap = document.createElement('div');
    wrap.className = 'liquid-audio';
    wrap.innerHTML = `
      <div class="liquid-audio-meta">
        <span class="liquid-audio-label">${content.label || 'Audio experience'}</span>
        <span class="liquid-audio-time">0:00</span>
      </div>
      <div class="liquid-audio-bars"></div>
      <div class="liquid-audio-scrubber"><div class="liquid-audio-progress"></div></div>
      <div class="liquid-audio-controls">
        <button type="button" class="liquid-audio-play">Play</button>
        <p>Listen to the ambient layer before stepping into the live debate portal.</p>
      </div>
    `;
    this.bodyEl.appendChild(wrap);

    const bars = wrap.querySelector('.liquid-audio-bars');
    for (let i = 0; i < 16; i += 1) {
      const bar = document.createElement('span');
      bar.className = 'liquid-audio-bar';
      bar.style.setProperty('--h', `${8 + Math.random() * 30}px`);
      bar.style.setProperty('--dur', `${(0.45 + Math.random() * 0.4).toFixed(2)}s`);
      bars.appendChild(bar);
    }

    const timeEl = wrap.querySelector('.liquid-audio-time');
    const progressEl = wrap.querySelector('.liquid-audio-progress');
    const playBtn = wrap.querySelector('.liquid-audio-play');
    const scrubber = wrap.querySelector('.liquid-audio-scrubber');

    this.audio = new Audio(content.src);
    this.audio.crossOrigin = 'anonymous';
    this.audio.preload = 'metadata';
    this.audio.addEventListener('timeupdate', () => {
      if (!this.audio?.duration) return;
      const pct = (this.audio.currentTime / this.audio.duration) * 100;
      progressEl.style.width = `${pct}%`;
      timeEl.textContent = this.#formatTime(this.audio.currentTime);
    });
    this.audio.addEventListener('ended', () => {
      this.isPlaying = false;
      bars.classList.remove('playing');
      playBtn.textContent = 'Play';
      progressEl.style.width = '100%';
    });

    playBtn.addEventListener('click', () => {
      if (!this.audio) return;
      if (this.isPlaying) {
        this.audio.pause();
        this.isPlaying = false;
        bars.classList.remove('playing');
        playBtn.textContent = 'Play';
      } else {
        this.audio.play().catch(() => { });
        this.isPlaying = true;
        bars.classList.add('playing');
        playBtn.textContent = 'Pause';
      }
    });

    scrubber.addEventListener('click', (event) => {
      if (!this.audio?.duration) return;
      const rect = scrubber.getBoundingClientRect();
      const ratio = (event.clientX - rect.left) / rect.width;
      this.audio.currentTime = Math.max(0, Math.min(1, ratio)) * this.audio.duration;
    });
  }

  #renderVideo(content) {
    const wrap = document.createElement('div');
    wrap.className = 'liquid-video';
    const src = content.src || '';

    if (src.includes('youtube.com') || src.includes('youtu.be')) {
      const iframe = document.createElement('iframe');
      iframe.src = src;
      iframe.allow = 'autoplay; fullscreen; picture-in-picture';
      iframe.allowFullscreen = true;
      wrap.appendChild(iframe);
    } else {
      const video = document.createElement('video');
      video.src = src;
      video.controls = true;
      video.playsInline = true;
      wrap.appendChild(video);
    }

    this.bodyEl.appendChild(wrap);
  }

  #teardownMedia() {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
    const existingVideo = this.bodyEl.querySelector('video');
    if (existingVideo) {
      existingVideo.pause();
      existingVideo.src = '';
    }
    this.bodyEl.innerHTML = '';
    this.isPlaying = false;
  }

  #formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  }

  dispose() {
    this.#teardownMedia();
    this.el.remove();
  }
}
