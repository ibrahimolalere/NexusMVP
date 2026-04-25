export class ContributionOverlay {
  #el;
  #titleEl;
  #helperEl;
  #writeInput;
  #wordCountEl;
  #viewWrap;
  #viewMetaEl;
  #viewTextEl;
  #viewAudioEl;
  #tabButtons;
  #recordSection;
  #writeSection;
  #recordStatusEl;
  #startBtn;
  #stopBtn;
  #useBtn;
  #closeBtn;
  #submitWriteBtn;
  #onSubmit;
  #onHide;
  #mode = 'compose';
  #stream = null;
  #recorder = null;
  #chunks = [];
  #recording = false;
  #audioDataUrl = '';
  #recordTimer = null;
  #secsLeft = 30;
  #recognition = null;
  #transcript = '';

  constructor(parent, { onSubmit, onHide }) {
    this.#onSubmit = onSubmit;
    this.#onHide = onHide;

    this.#el = document.createElement('section');
    this.#el.className = 'contribution-overlay';
    this.#el.innerHTML = `
      <div class="contribution-card">
        <div class="contribution-header">
          <div>
            <p class="contribution-kicker">Debate Console</p>
            <h3 class="contribution-title">Capture your argument</h3>
          </div>
          <button class="contribution-close" type="button" aria-label="Close">Close</button>
        </div>

        <p class="contribution-helper">Record up to 30 seconds or write a concise 60-word response.</p>

        <div class="contribution-tabs">
          <button class="active" data-tab="record" type="button">Voice note</button>
          <button data-tab="write" type="button">Write</button>
        </div>

        <div class="contribution-section" data-section="record">
          <p class="record-status">Ready to record.</p>
          <div class="record-actions">
            <button data-action="record-start" type="button">Start</button>
            <button data-action="record-stop" type="button" disabled>Stop</button>
            <button data-action="record-use" type="button" disabled>Submit recording</button>
          </div>
        </div>

        <div class="contribution-section hidden" data-section="write">
          <textarea class="write-input" rows="5" placeholder="Write your argument here..."></textarea>
          <p class="write-counter">0 / 60 words</p>
          <button data-action="write-submit" type="button">Submit text</button>
        </div>

        <div class="contribution-view hidden">
          <p class="view-meta"></p>
          <p class="view-text hidden"></p>
          <audio class="view-audio hidden" controls></audio>
        </div>
      </div>
    `;

    this.#titleEl = this.#el.querySelector('.contribution-title');
    this.#helperEl = this.#el.querySelector('.contribution-helper');
    this.#writeInput = this.#el.querySelector('.write-input');
    this.#wordCountEl = this.#el.querySelector('.write-counter');
    this.#viewWrap = this.#el.querySelector('.contribution-view');
    this.#viewMetaEl = this.#el.querySelector('.view-meta');
    this.#viewTextEl = this.#el.querySelector('.view-text');
    this.#viewAudioEl = this.#el.querySelector('.view-audio');
    this.#tabButtons = Array.from(this.#el.querySelectorAll('[data-tab]'));
    this.#recordSection = this.#el.querySelector('[data-section="record"]');
    this.#writeSection = this.#el.querySelector('[data-section="write"]');
    this.#recordStatusEl = this.#el.querySelector('.record-status');
    this.#startBtn = this.#el.querySelector('[data-action="record-start"]');
    this.#stopBtn = this.#el.querySelector('[data-action="record-stop"]');
    this.#useBtn = this.#el.querySelector('[data-action="record-use"]');
    this.#closeBtn = this.#el.querySelector('.contribution-close');
    this.#submitWriteBtn = this.#el.querySelector('[data-action="write-submit"]');

    this.#closeBtn.addEventListener('click', () => this.hide());
    this.#tabButtons.forEach((button) => {
      button.addEventListener('click', () => this.#setTab(button.dataset.tab));
    });
    this.#writeInput.addEventListener('input', () => this.#updateWordCount());
    this.#startBtn.addEventListener('click', () => this.#startRecording());
    this.#stopBtn.addEventListener('click', () => this.#stopRecording());
    this.#useBtn.addEventListener('click', () => this.#submitAudio());
    this.#submitWriteBtn.addEventListener('click', () => this.#submitText());

    parent.appendChild(this.#el);
  }

  showComposer(existingContribution) {
    this.#mode = 'compose';
    this.#titleEl.textContent = 'Capture your argument';
    this.#helperEl.classList.remove('hidden');
    this.#viewWrap.classList.add('hidden');
    this.#recordSection.classList.remove('hidden');
    this.#writeSection.classList.remove('hidden');
    this.#setTab(existingContribution?.type === 'text' ? 'write' : 'record');
    this.#writeInput.value = existingContribution?.type === 'text' ? existingContribution.text || '' : '';
    this.#updateWordCount();
    this.#recordStatusEl.textContent = 'Ready to record.';
    this.#audioDataUrl = '';
    this.#transcript = '';
    this.#useBtn.disabled = true;
    this.#show();
  }

  showViewer(username, contribution) {
    if (!contribution) return;
    this.#mode = 'view';
    this.#titleEl.textContent = `${username || 'Participant'} argument`;
    this.#helperEl.classList.add('hidden');
    this.#recordSection.classList.add('hidden');
    this.#writeSection.classList.add('hidden');
    this.#viewWrap.classList.remove('hidden');
    this.#viewMetaEl.textContent = contribution.type === 'audio' ? 'Voice note' : 'Written response';

    if (contribution.type === 'audio') {
      this.#viewAudioEl.classList.toggle('hidden', !contribution.audioDataUrl);
      this.#viewAudioEl.src = contribution.audioDataUrl || '';
      const transcript = String(contribution.transcript || '').trim();
      this.#viewTextEl.textContent = transcript || 'Voice note captured without a transcript.';
      this.#viewTextEl.classList.remove('hidden');
    } else {
      this.#viewTextEl.textContent = contribution.text || '';
      this.#viewTextEl.classList.remove('hidden');
      this.#viewAudioEl.classList.add('hidden');
      this.#viewAudioEl.removeAttribute('src');
      this.#viewAudioEl.load();
    }

    this.#show();
  }

  hide() {
    this.#el.classList.remove('visible');
    this.#stopRecording(true);
    this.#viewAudioEl.pause();
    this.#onHide?.();
  }

  isOpen() {
    return this.#el.classList.contains('visible');
  }

  #show() {
    this.#el.classList.add('visible');
  }

  #setTab(tab) {
    this.#tabButtons.forEach((button) => {
      button.classList.toggle('active', button.dataset.tab === tab);
    });
    this.#recordSection.classList.toggle('hidden', tab !== 'record');
    this.#writeSection.classList.toggle('hidden', tab !== 'write');
  }

  #updateWordCount() {
    const words = this.#extractWords(this.#writeInput.value);
    this.#wordCountEl.textContent = `${words.length} / 60 words`;
    this.#wordCountEl.classList.toggle('warn', words.length > 60);
  }

  #extractWords(text) {
    return String(text || '').trim() ? String(text).trim().split(/\s+/).filter(Boolean) : [];
  }

  async #startRecording() {
    if (this.#recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.#recordStatusEl.textContent = 'Audio recording is not supported in this browser.';
      return;
    }

    try {
      this.#stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.#chunks = [];
      this.#audioDataUrl = '';
      this.#transcript = '';
      this.#secsLeft = 30;
      this.#recorder = new MediaRecorder(this.#stream);
      this.#recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) this.#chunks.push(event.data);
      });
      this.#recorder.addEventListener('stop', async () => {
        const blob = new Blob(this.#chunks, { type: this.#recorder?.mimeType || 'audio/webm' });
        this.#audioDataUrl = await this.#blobToDataUrl(blob);
        this.#useBtn.disabled = !this.#audioDataUrl;
        this.#recordStatusEl.textContent = this.#audioDataUrl ? 'Recording ready to submit.' : 'Recording stopped.';
      });

      this.#recorder.start(200);
      this.#recording = true;
      this.#startBtn.disabled = true;
      this.#stopBtn.disabled = false;
      this.#useBtn.disabled = true;
      this.#recordStatusEl.textContent = `Recording... ${this.#secsLeft}s`;
      this.#startSpeechRecognition();

      this.#recordTimer = window.setInterval(() => {
        this.#secsLeft -= 1;
        this.#recordStatusEl.textContent = `Recording... ${this.#secsLeft}s`;
        if (this.#secsLeft <= 0) this.#stopRecording();
      }, 1000);
    } catch {
      this.#recordStatusEl.textContent = 'Unable to access your microphone.';
    }
  }

  #stopRecording(silent = false) {
    if (this.#recordTimer) {
      clearInterval(this.#recordTimer);
      this.#recordTimer = null;
    }

    if (this.#recording && this.#recorder && this.#recorder.state !== 'inactive') {
      this.#recorder.stop();
    }

    this.#recording = false;
    this.#startBtn.disabled = false;
    this.#stopBtn.disabled = true;
    if (!silent && !this.#audioDataUrl) {
      this.#recordStatusEl.textContent = 'Recording stopped.';
    }
    this.#stopSpeechRecognition();

    if (this.#stream) {
      this.#stream.getTracks().forEach((track) => track.stop());
      this.#stream = null;
    }
  }

  async #submitAudio() {
    if (!this.#audioDataUrl) return;
    this.#onSubmit?.({
      type: 'audio',
      audioDataUrl: this.#audioDataUrl,
      transcript: this.#transcript.trim(),
      createdAt: Date.now()
    });
  }

  #submitText() {
    const words = this.#extractWords(this.#writeInput.value);
    if (!words.length) return;
    if (words.length > 60) {
      this.#wordCountEl.classList.add('warn');
      return;
    }

    this.#onSubmit?.({
      type: 'text',
      text: words.join(' '),
      createdAt: Date.now()
    });
  }

  #blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
      reader.readAsDataURL(blob);
    });
  }

  #startSpeechRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    try {
      this.#recognition = new SR();
      this.#recognition.lang = 'en-US';
      this.#recognition.interimResults = true;
      this.#recognition.continuous = true;
      this.#recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += `${event.results[i][0]?.transcript || ''} `;
        }
        this.#transcript = transcript.trim();
      };
      this.#recognition.start();
    } catch {
      this.#recognition = null;
    }
  }

  #stopSpeechRecognition() {
    if (!this.#recognition) return;
    try {
      this.#recognition.stop();
    } catch {
      // Ignore browser stop errors.
    }
    this.#recognition = null;
  }
}
