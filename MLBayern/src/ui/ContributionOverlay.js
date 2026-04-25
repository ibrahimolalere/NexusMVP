export class ContributionOverlay {
  constructor(parent, { onSubmit, onHide }) {
    this.onSubmit = onSubmit;
    this.onHide = onHide;
    this.mode = 'compose';
    this.recording = false;
    this.recorder = null;
    this.stream = null;
    this.chunks = [];
    this.recordTimer = null;
    this.recordSecsLeft = 30;
    this.audioDataUrl = '';
    this.recognition = null;
    this.recordTranscript = '';

    this.el = document.createElement('div');
    this.el.className = 'contribution-overlay';
    this.el.innerHTML = `
      <div class="contribution-card">
        <div class="contribution-header">
          <h3 class="contribution-title">Your Argument</h3>
          <button class="contribution-close" type="button" aria-label="Close">Close</button>
        </div>
        <p class="contribution-tip">Tap your name above your avatar to open this panel.</p>
        <div class="contribution-tabs">
          <button class="active" data-tab="record" type="button">Record (30s)</button>
          <button data-tab="write" type="button">Write (50 words)</button>
        </div>
        <div class="contribution-section" data-section="record">
          <p class="record-status">Ready to record.</p>
          <div class="record-actions">
            <button data-action="record-start" type="button">Start</button>
            <button data-action="record-stop" type="button" disabled>Stop</button>
            <button data-action="record-use" type="button" disabled>Use Recording</button>
          </div>
        </div>
        <div class="contribution-section hidden" data-section="write">
          <textarea class="write-input" rows="4" placeholder="Write your argument (max 50 words)..."></textarea>
          <p class="write-counter">0 / 50 words</p>
          <button data-action="write-submit" type="button">Submit Text</button>
        </div>
        <div class="contribution-view hidden">
          <p class="view-meta"></p>
          <p class="view-text hidden"></p>
          <audio class="view-audio hidden" controls></audio>
        </div>
      </div>
    `;
    parent.appendChild(this.el);

    this.closeBtn = this.el.querySelector('.contribution-close');
    this.titleEl = this.el.querySelector('.contribution-title');
    this.tipEl = this.el.querySelector('.contribution-tip');
    this.tabBtns = Array.from(this.el.querySelectorAll('.contribution-tabs button'));
    this.recordSection = this.el.querySelector('[data-section="record"]');
    this.writeSection = this.el.querySelector('[data-section="write"]');
    this.recordStatus = this.el.querySelector('.record-status');
    this.writeInput = this.el.querySelector('.write-input');
    this.writeCounter = this.el.querySelector('.write-counter');
    this.startBtn = this.el.querySelector('[data-action="record-start"]');
    this.stopBtn = this.el.querySelector('[data-action="record-stop"]');
    this.useBtn = this.el.querySelector('[data-action="record-use"]');
    this.submitWriteBtn = this.el.querySelector('[data-action="write-submit"]');
    this.viewWrap = this.el.querySelector('.contribution-view');
    this.viewMeta = this.el.querySelector('.view-meta');
    this.viewText = this.el.querySelector('.view-text');
    this.viewAudio = this.el.querySelector('.view-audio');

    this.closeBtn.addEventListener('click', () => this.hide());
    this.tabBtns.forEach((btn) => btn.addEventListener('click', () => this.#setComposeTab(btn.dataset.tab)));
    this.writeInput.addEventListener('input', () => this.#updateWordCount());
    this.startBtn.addEventListener('click', () => this.#startRecording());
    this.stopBtn.addEventListener('click', () => this.#stopRecording());
    this.useBtn.addEventListener('click', () => this.#submitAudio());
    this.submitWriteBtn.addEventListener('click', () => this.#submitText());
  }

  showComposer() {
    this.mode = 'compose';
    this.el.classList.add('visible');
    this.viewWrap.classList.add('hidden');
    this.tipEl.classList.remove('hidden');
    this.titleEl.textContent = 'Your Argument';
    this.#setComposeSectionsVisible(true);
    this.#setComposeTab('record');
  }

  showViewer(username, contribution) {
    if (!contribution) return;
    this.mode = 'view';
    this.el.classList.add('visible');
    this.#setComposeSectionsVisible(false);
    this.tipEl.classList.add('hidden');
    this.viewWrap.classList.remove('hidden');
    this.titleEl.textContent = `${username || 'User'}: Argument`;
    this.viewMeta.textContent = contribution.type === 'audio' ? 'Voice note' : 'Written argument';

    if (contribution.type === 'audio' && contribution.audioDataUrl) {
      this.viewAudio.classList.remove('hidden');
      this.viewAudio.src = contribution.audioDataUrl;
      this.viewText.classList.add('hidden');
      this.viewText.textContent = '';
    } else {
      this.viewText.classList.remove('hidden');
      this.viewText.textContent = contribution.text || '';
      this.viewAudio.classList.add('hidden');
      this.viewAudio.src = '';
    }
  }

  hide() {
    this.el.classList.remove('visible');
    this.viewAudio.pause();
    this.viewAudio.src = '';
    this.#stopRecording(true);
    this.onHide?.();
  }

  #setComposeSectionsVisible(visible) {
    this.tabBtns.forEach((btn) => {
      btn.disabled = !visible;
      btn.parentElement.classList.toggle('hidden', !visible);
    });
    this.recordSection.classList.toggle('hidden', !visible || !this.tabBtns[0].classList.contains('active'));
    this.writeSection.classList.toggle('hidden', !visible || !this.tabBtns[1].classList.contains('active'));
  }

  #setComposeTab(tab) {
    this.tabBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tab));
    this.recordSection.classList.toggle('hidden', tab !== 'record');
    this.writeSection.classList.toggle('hidden', tab !== 'write');
  }

  #updateWordCount() {
    const words = this.#extractWords(this.writeInput.value);
    this.writeCounter.textContent = `${words.length} / 50 words`;
    this.writeCounter.classList.toggle('warn', words.length > 50);
  }

  #extractWords(value) {
    return value.trim() ? value.trim().split(/\s+/).filter(Boolean) : [];
  }

  async #startRecording() {
    if (this.recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.recordStatus.textContent = 'Audio recording is not supported on this browser.';
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.chunks = [];
      this.audioDataUrl = '';
      this.recordTranscript = '';
      this.useBtn.disabled = true;
      this.recordSecsLeft = 30;
      this.recorder = new MediaRecorder(this.stream);
      this.recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) this.chunks.push(event.data);
      });
      this.recorder.addEventListener('stop', async () => {
        const blob = new Blob(this.chunks, { type: this.recorder?.mimeType || 'audio/webm' });
        this.audioDataUrl = await this.#blobToDataURL(blob);
        this.useBtn.disabled = !this.audioDataUrl;
      });
      this.recorder.start(240);
      this.recording = true;
      this.startBtn.disabled = true;
      this.stopBtn.disabled = false;
      this.recordStatus.textContent = `Recording... ${this.recordSecsLeft}s`;
      this.#startSpeechRecognition();
      this.recordTimer = window.setInterval(() => {
        this.recordSecsLeft -= 1;
        this.recordStatus.textContent = `Recording... ${this.recordSecsLeft}s`;
        if (this.recordSecsLeft <= 0) this.#stopRecording();
      }, 1000);
    } catch {
      this.recordStatus.textContent = 'Unable to access microphone.';
    }
  }

  #stopRecording(silent = false) {
    if (this.recordTimer) {
      clearInterval(this.recordTimer);
      this.recordTimer = null;
    }
    if (this.recording && this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
    this.recording = false;
    this.startBtn.disabled = false;
    this.stopBtn.disabled = true;
    if (!silent) this.recordStatus.textContent = this.audioDataUrl ? 'Recording ready.' : 'Recording stopped.';
    this.#stopSpeechRecognition();

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }

  async #submitAudio() {
    if (!this.audioDataUrl) {
      this.recordStatus.textContent = 'Record first before submitting.';
      return;
    }
    this.onSubmit?.({
      type: 'audio',
      audioDataUrl: this.audioDataUrl,
      transcript: this.recordTranscript.trim(),
      createdAt: Date.now()
    });
    this.hide();
  }

  #submitText() {
    const words = this.#extractWords(this.writeInput.value);
    if (!words.length) return;
    if (words.length > 50) {
      this.writeCounter.textContent = `${words.length} / 50 words`;
      this.writeCounter.classList.add('warn');
      return;
    }
    this.onSubmit?.({
      type: 'text',
      text: words.join(' '),
      createdAt: Date.now()
    });
    this.hide();
  }

  #blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read audio blob'));
      reader.readAsDataURL(blob);
    });
  }

  #startSpeechRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    try {
      this.recognition = new SR();
      this.recognition.lang = 'en-US';
      this.recognition.interimResults = true;
      this.recognition.continuous = true;
      this.recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += `${event.results[i][0]?.transcript || ''} `;
        }
        this.recordTranscript = transcript.trim();
      };
      this.recognition.onerror = () => {};
      this.recognition.start();
    } catch {
      this.recognition = null;
    }
  }

  #stopSpeechRecognition() {
    if (!this.recognition) return;
    try {
      this.recognition.stop();
    } catch {
      // Ignore stop errors.
    }
    this.recognition = null;
  }

  dispose() {
    this.#stopRecording(true);
    this.el.remove();
  }
}
