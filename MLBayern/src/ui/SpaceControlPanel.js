export class SpaceControlPanel {
  constructor(parent, {
    onLoadSketchfab,
    onUploadFile,
    onReset,
    onUpdateDebateTopic,
    onGenerateJoinLink,
    onUploadDebateIntroAudio,
    onClearDebateIntroAudio,
    onUploadDebateCenterModel,
    onClearDebateCenterModel,
    onTogglePlacementMode,
    onClearProps,
    onSetPropModel,
    onUpdateMultiplayerServer
  }) {
    this.onUpdateMultiplayerServer = onUpdateMultiplayerServer;
    this.onLoadSketchfab = onLoadSketchfab;
    this.onUploadFile = onUploadFile;
    this.onReset = onReset;
    this.onUpdateDebateTopic = onUpdateDebateTopic;
    this.onGenerateJoinLink = onGenerateJoinLink;
    this.onUploadDebateIntroAudio = onUploadDebateIntroAudio;
    this.onClearDebateIntroAudio = onClearDebateIntroAudio;
    this.onUploadDebateCenterModel = onUploadDebateCenterModel;
    this.onClearDebateCenterModel = onClearDebateCenterModel;
    this.onTogglePlacementMode = onTogglePlacementMode;
    this.onClearProps = onClearProps;
    this.onSetPropModel = onSetPropModel;

    this.isPlacementMode = false;

    this.el = document.createElement('div');
    this.el.className = 'space-menu';
    this.el.innerHTML = `
      <button class="space-menu-toggle" type="button" aria-expanded="false" aria-label="Open space menu">
        <span class="space-menu-toggle-bars" aria-hidden="true">
          <span></span>
          <span></span>
          <span></span>
        </span>
      </button>
      <div class="space-menu-backdrop" hidden></div>
      <div class="space-panel" hidden>
        <div class="space-panel-header">
          <div>
            <h3>Control Center</h3>
            <p class="space-panel-subtitle">Scene setup, debate settings, and join access.</p>
          </div>
          <button class="space-panel-close" type="button" aria-label="Close space menu">Close</button>
        </div>
        <section class="space-section">
          <h4 class="space-section-title">Environment</h4>
          <label for="space-file">Upload GLB/GLTF Space</label>
          <input id="space-file" type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" />
          <div class="space-panel-actions">
            <button data-action="upload" type="button">Use Uploaded Space</button>
          </div>
          <label for="sketchfab-uid">Sketchfab URL or UID</label>
          <input id="sketchfab-uid" type="text" placeholder="Paste Sketchfab model URL or UID" />
          <div class="space-panel-actions">
            <button data-action="load" type="button">Load Space</button>
            <button data-action="reset" type="button">Default Hall</button>
          </div>
        </section>
        <section class="space-section">
          <h4 class="space-section-title">Experience Customization</h4>
          <label for="debate-topic">Debate Topic</label>
          <textarea id="debate-topic" rows="2" placeholder="Type debate topic here..."></textarea>
          <div class="space-panel-actions">
            <button data-action="topic" type="button">Update Screen</button>
          </div>
          
          <label for="prop-model">Prop 3D Object (GLB)</label>
          <input id="prop-model" type="file" accept=".glb,model/gltf-binary" />
          <div class="space-panel-actions">
            <button data-action="toggle-placement" type="button" class="btn-placement">Placement Mode: OFF</button>
            <button data-action="clear-props" type="button">Clear All Props</button>
          </div>

          <label for="debate-intro-audio">Introduction Audio</label>
          <input id="debate-intro-audio" type="file" accept="audio/*" />
          <div class="space-panel-actions">
            <button data-action="intro-audio" type="button">Set</button>
            <button data-action="intro-audio-clear" type="button">Clear</button>
          </div>
        </section>
        <section class="space-section">
          <h4 class="space-section-title">Static Centerpiece</h4>
          <label for="debate-center-model">Center 3D Object (GLB)</label>
          <input id="debate-center-model" type="file" accept=".glb,model/gltf-binary" />
          <div class="space-panel-actions">
            <button data-action="center-model" type="button">Set Center</button>
            <button data-action="center-model-clear" type="button">Clear</button>
          </div>
        </section>
        <section class="space-section">
          <h4 class="space-section-title">Access & Multiplayer</h4>
          <label for="multiplayer-server">Multiplayer Server (WS/WSS)</label>
          <input id="multiplayer-server" type="text" placeholder="ws://localhost:8787" />
          <div class="space-panel-actions">
            <button data-action="connect-server" type="button">Connect & Update</button>
          </div>
          
          <label for="join-link">Shareable Join Link</label>
          <input id="join-link" type="text" readonly placeholder="Generate a link for peers" />
          <div class="space-panel-actions">
            <button data-action="invite" type="button">Generate Link</button>
          </div>
        </section>
        <p class="space-status">Ready</p>
        <div class="space-help">
          Admin settings are applied locally in this browser session.
        </div>
      </div>
    `;

    parent.appendChild(this.el);

    this.toggleBtn = this.el.querySelector('.space-menu-toggle');
    this.backdropEl = this.el.querySelector('.space-menu-backdrop');
    this.panelEl = this.el.querySelector('.space-panel');
    this.closeBtn = this.el.querySelector('.space-panel-close');
    this.fileInput = this.el.querySelector('#space-file');
    this.input = this.el.querySelector('#sketchfab-uid');
    this.topicInput = this.el.querySelector('#debate-topic');
    this.introAudioInput = this.el.querySelector('#debate-intro-audio');
    this.centerModelInput = this.el.querySelector('#debate-center-model');
    this.joinLinkInput = this.el.querySelector('#join-link');
    this.statusEl = this.el.querySelector('.space-status');
    this.propInput = this.el.querySelector('#prop-model');
    this.placementBtn = this.el.querySelector('[data-action="toggle-placement"]');
    this.clearPropsBtn = this.el.querySelector('[data-action="clear-props"]');
    this.uploadBtn = this.el.querySelector('[data-action="upload"]');
    this.loadBtn = this.el.querySelector('[data-action="load"]');
    this.resetBtn = this.el.querySelector('[data-action="reset"]');
    this.topicBtn = this.el.querySelector('[data-action="topic"]');
    this.introAudioBtn = this.el.querySelector('[data-action="intro-audio"]');
    this.introAudioClearBtn = this.el.querySelector('[data-action="intro-audio-clear"]');
    this.centerModelBtn = this.el.querySelector('[data-action="center-model"]');
    this.centerModelClearBtn = this.el.querySelector('[data-action="center-model-clear"]');
    this.inviteBtn = this.el.querySelector('[data-action="invite"]');
    this.serverInput = this.el.querySelector('#multiplayer-server');
    this.connectServerBtn = this.el.querySelector('[data-action="connect-server"]');

    this.toggleBtn.addEventListener('click', () => this.toggleMenu());
    this.propInput.addEventListener('change', () => this.#handlePropChange());
    this.placementBtn.addEventListener('click', () => this.#togglePlacement());
    this.clearPropsBtn.addEventListener('click', () => this.onClearProps?.());
    this.connectServerBtn.addEventListener('click', () => this.#handleConnectServer());
    this.backdropEl.addEventListener('click', () => this.setMenuOpen(false));
    this.closeBtn.addEventListener('click', () => this.setMenuOpen(false));
    this.uploadBtn.addEventListener('click', () => this.#uploadFile());
    this.loadBtn.addEventListener('click', () => this.#load());
    this.resetBtn.addEventListener('click', () => this.#reset());
    this.topicBtn.addEventListener('click', () => this.#updateTopic());
    this.introAudioBtn.addEventListener('click', () => this.#setIntroAudio());
    this.introAudioClearBtn.addEventListener('click', () => this.#clearIntroAudio());
    this.centerModelBtn.addEventListener('click', () => this.#setCenterModel());
    this.centerModelClearBtn.addEventListener('click', () => this.#clearCenterModel());
    this.inviteBtn.addEventListener('click', () => this.#generateInvite());
  }

  toggleMenu() {
    const isOpen = !this.panelEl.hidden;
    this.setMenuOpen(!isOpen);
  }

  setMenuOpen(open) {
    this.panelEl.hidden = !open;
    this.backdropEl.hidden = !open;
    this.el.classList.toggle('open', open);
    this.toggleBtn.setAttribute('aria-expanded', String(open));
  }

  async #uploadFile() {
    const file = this.fileInput.files?.[0];
    if (!file) {
      this.setStatus('Select a .glb or .gltf file first.');
      return;
    }

    this.setStatus('Loading uploaded space...');
    this.#setButtonsDisabled(true);

    try {
      await this.onUploadFile(file);
      this.setStatus(`Uploaded space loaded: ${file.name}`);
    } catch (error) {
      this.setStatus(error.message || 'Failed to load uploaded space.');
    } finally {
      this.#setButtonsDisabled(false);
    }
  }

  async #load() {
    const uidOrUrl = this.input.value.trim();
    if (!uidOrUrl) {
      this.setStatus('Enter a Sketchfab URL or UID first.');
      return;
    }

    this.setStatus('Loading Sketchfab space...');
    this.#setButtonsDisabled(true);

    try {
      await this.onLoadSketchfab(uidOrUrl);
      this.setStatus('Sketchfab space loaded.');
    } catch (error) {
      this.setStatus(error.message || 'Failed to load Sketchfab space.');
    } finally {
      this.#setButtonsDisabled(false);
    }
  }

  #reset() {
    this.onReset();
    this.setStatus('Reverted to default hall.');
  }

  #updateTopic() {
    const text = this.topicInput.value.trim();
    if (!text) {
      this.setStatus('Enter a debate topic first.');
      return;
    }
    this.onUpdateDebateTopic(text);
    this.setStatus('Debate topic updated on screen.');
  }

  async #setIntroAudio() {
    if (!this.onUploadDebateIntroAudio) return;
    const file = this.introAudioInput.files?.[0];
    if (!file) {
      this.setStatus('Select an audio file first.');
      return;
    }

    this.setStatus('Saving debate intro audio...');
    this.#setButtonsDisabled(true);
    try {
      await this.onUploadDebateIntroAudio(file);
      this.setStatus(`Debate intro audio set: ${file.name}`);
    } catch (error) {
      this.setStatus(error.message || 'Failed to set debate intro audio.');
    } finally {
      this.#setButtonsDisabled(false);
    }
  }

  #clearIntroAudio() {
    if (!this.onClearDebateIntroAudio) return;
    this.onClearDebateIntroAudio();
    this.introAudioInput.value = '';
    this.setStatus('Debate intro audio cleared.');
  }

  async #setCenterModel() {
    if (!this.onUploadDebateCenterModel) return;
    const file = this.centerModelInput.files?.[0];
    if (!file) {
      this.setStatus('Select a .glb file first.');
      return;
    }

    this.setStatus('Loading center model...');
    this.#setButtonsDisabled(true);
    try {
      await this.onUploadDebateCenterModel(file);
      this.setStatus(`Center model set: ${file.name}`);
    } catch (error) {
      this.setStatus(error.message || 'Failed to set center model.');
    } finally {
      this.#setButtonsDisabled(false);
    }
  }

  #clearCenterModel() {
    if (!this.onClearDebateCenterModel) return;
    this.onClearDebateCenterModel();
    this.centerModelInput.value = '';
    this.setStatus('Center model cleared.');
  }

  async #generateInvite() {
    if (!this.onGenerateJoinLink) return;
    this.setStatus('Generating join link...');
    try {
      const link = await this.onGenerateJoinLink();
      this.joinLinkInput.value = link;
      this.setStatus('Join link ready and copied to clipboard.');
    } catch (error) {
      this.setStatus(error.message || 'Failed to generate join link.');
    }
  }

  #handlePropChange() {
    const file = this.propInput.files?.[0];
    if (!file) return;
    this.onSetPropModel?.(file);
    this.setStatus(`Prop model set: ${file.name}. Click in scene to place.`);
  }

  #togglePlacement() {
    this.isPlacementMode = !this.isPlacementMode;
    this.onTogglePlacementMode?.(this.isPlacementMode);

    this.placementBtn.textContent = `Placement Mode: ${this.isPlacementMode ? 'ON' : 'OFF'}`;
    this.placementBtn.classList.toggle('active', this.isPlacementMode);

    if (this.isPlacementMode) {
      this.setStatus('Click anywhere on objects/floor to place the prop.');
    } else {
      this.setStatus('Placement mode disabled.');
    }
  }

  #handleConnectServer() {
    const url = this.serverInput.value.trim();
    if (!url) {
      this.setStatus('Please enter a server URL (e.g. ws://localhost:8787)');
      return;
    }
    this.onUpdateMultiplayerServer?.(url);
    this.setStatus(`Connecting to ${url}...`);
  }

  setServerUrl(url) {
    if (this.serverInput) this.serverInput.value = url;
  }

  #setButtonsDisabled(value) {
    this.uploadBtn.disabled = value;
    this.loadBtn.disabled = value;
    this.resetBtn.disabled = value;
    this.topicBtn.disabled = value;
    this.introAudioBtn.disabled = value;
    this.introAudioClearBtn.disabled = value;
    this.centerModelBtn.disabled = value;
    this.centerModelClearBtn.disabled = value;
    this.inviteBtn.disabled = value;
  }

  setStatus(text) {
    this.statusEl.textContent = text;
  }

  dispose() {
    this.el.remove();
  }
}
