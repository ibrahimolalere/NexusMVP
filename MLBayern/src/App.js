import * as THREE from 'three';
import { boothConfigs } from './config/booths.js';
import { AssetManager } from './core/AssetManager.js';
import { ExhibitionHall } from './world/ExhibitionHall.js';
import { BoothFactory } from './world/BoothFactory.js';
import { Avatar } from './world/Avatar.js';
import { RemoteAvatarManager } from './world/RemoteAvatarManager.js';
import { JubileeDebateRoom } from './world/JubileeDebateRoom.js';
import { MovementSystem } from './systems/MovementSystem.js';
import { CameraFollowSystem } from './systems/CameraFollowSystem.js';
import { InteractionSystem } from './systems/InteractionSystem.js';
import { XRSystem } from './systems/XRSystem.js';
import { LiquidContentOverlay } from './ui/LiquidContentOverlay.js';
import { LobbyProgressPanel } from './ui/LobbyProgressPanel.js';
import { DebateChoiceOverlay } from './ui/DebateChoiceOverlay.js';
import { ContributionOverlay } from './ui/ContributionOverlay.js';
import { SmartSquidPanel } from './ui/SmartSquidPanel.js';
import { LoginOverlay } from './ui/LoginOverlay.js';
import { MultiplayerClient } from './network/MultiplayerClient.js';
import { SketchfabSpaceService } from './integrations/SketchfabSpaceService.js';
import { SpaceControlPanel } from './ui/SpaceControlPanel.js';
import { factCheckContribution } from './services/SmartSquidFactChecker.js';

const SKETCHFAB_TOKEN_KEY = 'sketchfab_api_token';
const DEBATE_TOPIC_KEY = 'debate_room_topic';
const DEBATE_STANCE_KEY = 'debate_room_stance';
const DEBATE_INTRO_AUDIO_KEY = 'debate_intro_audio_data_url';
const USER_NAME_KEY = 'user_name';
const LIQUID_CONTENT_TOTAL = 4;

export class App {
  constructor(root) {
    this.root = root;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.scene.fog = new THREE.Fog(0x000000, 50, 200);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.clock = new THREE.Clock();
    this.tmpMoveDir = new THREE.Vector3();
    this.tmpPortalWorld = new THREE.Vector3();
    this.pointerNdc = new THREE.Vector2();
    this.pointerRaycaster = new THREE.Raycaster();
    this.portalCooldown = 0;
    this.portalTransitionActive = false;
    this.networkTick = 0;
    this.consumedContent = new Set();
    this.debatePortalUnlocked = false;
    this.lastOpenedBoothId = null;
    this.boothOpenCooldown = 0;

    this.assetManager = new AssetManager();

    this.hall = new ExhibitionHall(this.scene);
    const hallData = this.hall.build();

    this.boothFactory = new BoothFactory(this.scene, this.assetManager);
    const boothData = this.boothFactory.buildBooths(boothConfigs);
    this.boothFactory.createStandalonePortal({
      id: 'portal-debate',
      position: { x: 0, y: 0.1, z: -68 },
      triggerRadius: 2.8,
      teleportTarget: { x: 0, y: 0, z: -4.6 },
      label: 'LIVE DEBATE',
      visible: false
    });

    this.debateRoom = new JubileeDebateRoom(this.scene);
    const debateRoomData = this.debateRoom.build();
    const savedTopic = localStorage.getItem(DEBATE_TOPIC_KEY);
    if (savedTopic) this.debateRoom.setTopic(savedTopic);

    this.navigationContexts = {
      main: {
        bounds: hallData.bounds,
        obstacles: boothData.obstacles,
        sceneMeshes: [this.hall.group, this.boothFactory.group],
        spawnPoint: { x: 0, y: 0, z: 2 }
      },
      debate: {
        bounds: debateRoomData.bounds,
        obstacles: debateRoomData.obstacles,
        sceneMeshes: [this.debateRoom.group],
        spawnPoint: debateRoomData.spawnPoint
      }
    };
    this.currentRoom = 'main';

    this.avatar = new Avatar({
      scene: this.scene,
      bounds: this.navigationContexts.main.bounds,
      obstacles: this.navigationContexts.main.obstacles
    });

    this.debateStance = localStorage.getItem(DEBATE_STANCE_KEY) || 'neutral';
    this.hasDebateVoted = false;
    this.avatar.setSentimentColor(this.debateStance);
    this.debateIntroAudioDataUrl = localStorage.getItem(DEBATE_INTRO_AUDIO_KEY) || '';
    this.debateIntroAudio = new Audio();
    this.debateIntroAudio.preload = 'auto';
    if (this.debateIntroAudioDataUrl) this.debateIntroAudio.src = this.debateIntroAudioDataUrl;

    this.userName = null;
    this.isAuthenticated = false;
    this.smartSquid = new SmartSquidPanel(this.root);
    this.remoteAvatars = new RemoteAvatarManager(this.scene);

    this.isPlacementMode = false;
    this.placedProps = [];
    this.currentPropModelUrl = null;

    this.movement = new MovementSystem({ domElement: this.renderer.domElement });

    this.cameraFollow = new CameraFollowSystem({
      camera: this.camera,
      bounds: this.navigationContexts.main.bounds,
      sceneMeshes: this.navigationContexts.main.sceneMeshes
    });

    this.overlay = new LiquidContentOverlay(this.root, {
      onOpen: (payload) => this.#onContentOpen(payload),
      onClose: () => this.movement.enable()
    });
    this.loginOverlay = new LoginOverlay(this.root, {
      initialUsername: this.#getStoredUsername(),
      onSubmit: ({ username }) => this.#onLogin({ username })
    });
    this.lobbyProgress = new LobbyProgressPanel(this.root);
    this.lobbyProgress.setProgress(0, LIQUID_CONTENT_TOTAL, false);

    this.debateChoice = new DebateChoiceOverlay(this.root, {
      onSelect: (choice) => {
        this.debateStance = choice || 'neutral';
        this.hasDebateVoted = true;
        this.avatar.setSentimentColor(this.debateStance);
        localStorage.setItem(DEBATE_STANCE_KEY, this.debateStance);
        setTimeout(() => this.debateChoice.hide(), 220);
      }
    });
    this.contributionOverlay = new ContributionOverlay(this.root, {
      onSubmit: (contribution) => this.#submitContribution(contribution),
      onHide: () => this.smartSquid.hide()
    });
    this.smartSquid = new SmartSquidPanel(this.root);

    this.spaceService = new SketchfabSpaceService({
      scene: this.scene,
      defaultHallGroup: this.hall.group
    });

    this.spacePanel = new SpaceControlPanel(this.root, {
      onUploadFile: async (file) => this.spaceService.loadSpaceFromFile(file),
      onLoadSketchfab: async (uidOrUrl) => {
        const token = this.#getSketchfabToken();
        await this.spaceService.loadSpaceFromModelUid(uidOrUrl, token);
      },
      onReset: () => this.spaceService.clearLoadedSpace(),
      onUpdateDebateTopic: (topic) => {
        this.debateRoom.setTopic(topic);
        localStorage.setItem(DEBATE_TOPIC_KEY, topic);
      },
      onUploadDebateIntroAudio: async (file) => this.#setDebateIntroAudioFromFile(file),
      onClearDebateIntroAudio: () => this.#clearDebateIntroAudio(),
      onUploadDebateCenterModel: async (file) => this.#setDebateCenterModelFromFile(file),
      onClearDebateCenterModel: () => this.#clearDebateCenterModel(),
      onGenerateJoinLink: async () => this.#generateJoinLink(),
      onTogglePlacementMode: (val) => { this.isPlacementMode = val; },
      onClearProps: () => this.#clearProps(),
      onSetPropModel: async (file) => {
        if (this.currentPropModelUrl) URL.revokeObjectURL(this.currentPropModelUrl);
        this.currentPropModelUrl = URL.createObjectURL(file);
      },
      onUpdateMultiplayerServer: (url) => {
        localStorage.setItem('nexus_mp_server', url);
        this.configuredMultiplayerUrl = url;
        if (this.isAuthenticated) this.#initMultiplayer(this.userName);
      }
    });

    this.spacePanel.setServerUrl(this.#getMultiplayerUrl());

    this.interaction = new InteractionSystem({
      camera: this.camera,
      domElement: this.renderer.domElement,
      interactiveObjects: boothData.interactive,
      onSelect: (payload) => this.overlay.show(payload)
    });

    this.xr = new XRSystem({
      renderer: this.renderer,
      scene: this.scene,
      floorMeshes: [...hallData.floorMeshes, ...debateRoomData.floorMeshes],
      onControllerSelect: (controller) => this.interaction.selectFromController(controller)
    });

    this.avatar.attachVRHands(this.xr.getControllerGrips());

    this.root.appendChild(this.renderer.domElement);
    this.portalTransitionEl = document.createElement('div');
    this.portalTransitionEl.className = 'portal-transition';
    this.root.appendChild(this.portalTransitionEl);

    this.touchUI = this.#buildTouchUI();
    this.movement.bindTouchButtons(this.touchUI.buttonMap);

    this.onResize = this.#onResize.bind(this);
    window.addEventListener('resize', this.onResize);

    this.onKeyDown = (event) => {
      if (event.key === 'Escape' && this.overlay.isOpen()) {
        this.overlay.hide();
        return;
      }
      if (event.key !== 'Escape') return;
      if (this.currentRoom === 'debate') this.#returnToLobby();
    };
    window.addEventListener('keydown', this.onKeyDown);

    this.onFirstInteract = () => this.assetManager.resumeVideos();
    window.addEventListener('pointerdown', this.onFirstInteract, { once: true });
    window.addEventListener('touchstart', this.onFirstInteract, { once: true });

    this.onScenePointerDown = (event) => this.#handleSceneTap(event.clientX, event.clientY);
    this.onSceneTouchStart = (event) => {
      const touch = event.changedTouches?.[0];
      if (!touch) return;
      this.#handleSceneTap(touch.clientX, touch.clientY);
    };
    this.renderer.domElement.addEventListener('pointerdown', this.onScenePointerDown);
    this.renderer.domElement.addEventListener('touchstart', this.onSceneTouchStart, { passive: true });
  }

  #buildTouchUI() {
    const container = document.createElement('div');
    container.className = 'touch-controls';
    container.innerHTML = `
      <button data-dir="forward">▲</button>
      <button data-dir="left">◀</button>
      <button data-dir="back">▼</button>
      <button data-dir="right">▶</button>
    `;

    this.root.appendChild(container);

    const buttonMap = {
      forward: container.querySelector('[data-dir="forward"]'),
      left: container.querySelector('[data-dir="left"]'),
      back: container.querySelector('[data-dir="back"]'),
      right: container.querySelector('[data-dir="right"]')
    };

    return { container, buttonMap };
  }

  start() {
    this.renderer.setAnimationLoop(this.#render.bind(this));
  }

  #render() {
    const delta = Math.min(this.clock.getDelta(), 0.05);

    if (this.isAuthenticated && this.renderer.xr.isPresenting) {
      const xrCamera = this.renderer.xr.getCamera(this.camera);
      this.avatar.updateVR(delta, xrCamera);
    } else if (this.isAuthenticated) {
      const input = this.movement.getInputVector();
      const forward = this.cameraFollow.getFlatForward();
      const right = this.cameraFollow.getFlatRight();

      const moveDir = this.tmpMoveDir.set(0, 0, 0)
        .addScaledVector(right, input.x)
        .addScaledVector(forward, input.z);

      if (moveDir.lengthSq() > 1) moveDir.normalize();

      this.avatar.updateDesktop(delta, moveDir);
      this.cameraFollow.update(delta, this.avatar.getPosition(), this.avatar.getForward());
      if (!this.overlay.isOpen()) this.interaction.update();
    }
    this.avatar.setContributionVisible(this.currentRoom === 'debate');

    this.boothFactory.updateLazyLoading(this.avatar.getPosition());
    this.boothFactory.updatePortalAnimations(delta);
    this.boothFactory.updateDigitalDisplays(delta);
    this.boothFactory.updateFloatingCards(delta);
    this.debateRoom.update(delta);

    if (this.isAuthenticated) {
      this.#checkPortalTransfer(delta);
      this.boothOpenCooldown = Math.max(0, this.boothOpenCooldown - delta);
      this.#checkBoothProximity();
      this.#broadcastLocalState(delta);
    }

    this.remoteAvatars.update(delta, {
      localRoom: this.currentRoom,
      localHasVoted: this.hasDebateVoted
    });
    this.renderer.render(this.scene, this.camera);
  }

  #broadcastLocalState(delta) {
    if (!this.multiplayer) return;

    this.networkTick += delta;
    if (this.networkTick < 0.08) return;
    this.networkTick = 0;

    this.multiplayer.sendState({
      position: {
        x: this.avatar.getPosition().x,
        z: this.avatar.getPosition().z
      },
      yaw: this.avatar.getYaw(),
      sentiment: this.avatar.getSentiment(),
      room: this.currentRoom,
      hasVoted: this.hasDebateVoted,
      visible: true
    });
  }

  async #submitContribution(contribution) {
    if (!contribution) return;
    const factCheck = await factCheckContribution(contribution, this.multiplayer);
    const enriched = { ...contribution, factCheck };
    this.avatar.setContribution(enriched);
    if (this.multiplayer) this.multiplayer.sendContribution(enriched);
  }

  #onContentOpen(payload) {
    if (payload?.type !== 'audio') {
      this.movement.disable();
    }
    const boothId = payload?.id;
    if (!boothId || this.consumedContent.has(boothId)) return;

    this.consumedContent.add(boothId);
    if (this.consumedContent.size >= LIQUID_CONTENT_TOTAL && !this.debatePortalUnlocked) {
      this.debatePortalUnlocked = true;
      this.boothFactory.setPortalVisible('portal-debate', true);
    }
    this.lobbyProgress.setProgress(this.consumedContent.size, LIQUID_CONTENT_TOTAL, this.debatePortalUnlocked);
  }

  #handleSceneTap(clientX, clientY) {
    if (!this.isAuthenticated) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerNdc.set(x, y);
    this.pointerRaycaster.setFromCamera(this.pointerNdc, this.camera);

    // Prop Placement Mode
    if (this.isPlacementMode && this.currentPropModelUrl) {
      const terrain = [];
      if (this.hall.group.visible) terrain.push(this.hall.group);
      if (this.spaceService.loadedSpace) terrain.push(this.spaceService.loadedSpace);
      if (this.debateRoom.group.visible) terrain.push(this.debateRoom.group);

      const terrainHits = this.pointerRaycaster.intersectObjects(terrain, true);
      if (terrainHits.length > 0) {
        this.#placeProp(terrainHits[0].point);
        return;
      }
    }

    const targets = [
      ...this.avatar.getInteractiveSprites(),
      ...this.remoteAvatars.getInteractiveSprites()
    ];
    if (!targets.length) return;

    const hits = this.pointerRaycaster.intersectObjects(targets, false);
    if (!hits.length) return;

    const hit = hits[0].object;
    const action = hit.userData?.clickAction;

    if (action === 'self-name') {
      if (this.currentRoom !== 'debate') return;
      this.smartSquid.hide();
      this.contributionOverlay.showComposer();
      return;
    }

    if (action === 'self-contribution') {
      const content = this.avatar.getContribution();
      this.smartSquid.hide();
      if (content) this.contributionOverlay.showViewer(this.userName, content);
      return;
    }

    if (action === 'peer-contribution') {
      const peerId = hit.userData?.peerId;
      const content = this.remoteAvatars.getPeerContribution(peerId);
      if (!content) return;
      const username = this.remoteAvatars.getPeerUsername(peerId);
      this.contributionOverlay.showViewer(username, content);
      this.#showSmartSquidIfNeeded(username, content);
    }
  }

  async #showSmartSquidIfNeeded(username, contribution) {
    const result = contribution?.factCheck || await factCheckContribution(contribution, this.multiplayer);
    if (result?.needsPanel) {
      this.smartSquid.show({ username, result });
    } else {
      this.smartSquid.hide();
    }
  }

  #checkBoothProximity() {
    if (this.currentRoom !== 'main' || this.portalTransitionActive) return;

    const avatarPos = this.avatar.getPosition();
    const threshold = 3.0;

    // Handle Article Popups
    if (!this.overlay.isOpen() && this.boothOpenCooldown <= 0) {
      for (const booth of boothConfigs) {
        if (booth.content?.type !== 'article') continue;
        const dist = Math.hypot(avatarPos.x - booth.position.x, avatarPos.z - booth.position.z);
        if (dist < threshold) {
          if (this.lastOpenedBoothId === booth.id) continue;
          const interactive = this.interaction.interactiveObjects.find(obj =>
            obj.userData.interaction?.boothId === booth.id
          );
          if (interactive) {
            this.overlay.show(interactive.userData.interaction);
            this.lastOpenedBoothId = booth.id;
            this.boothOpenCooldown = 2.5;
            break;
          }
        }
      }
    }

    // Handle Audio Playback
    if (this.boothFactory.audioOrbs) {
      this.boothFactory.audioOrbs.forEach(orb => {
        const dist = Math.hypot(avatarPos.x - orb.config.position.x, avatarPos.z - orb.config.position.z);
        if (dist < 4.5) {
          orb.play();
          // Mark as consumed for progress
          this.#onContentOpen({ id: orb.config.id, type: 'audio' });
        }
        else orb.stop();
      });
    }

    // Reset last opened tracker
    if (this.lastOpenedBoothId) {
      const activeBooth = boothConfigs.find(b => b.id === this.lastOpenedBoothId);
      if (activeBooth) {
        const dist = Math.hypot(avatarPos.x - activeBooth.position.x, avatarPos.z - activeBooth.position.z);
        if (dist > threshold + 2.0) this.lastOpenedBoothId = null;
      }
    }
  }

  #checkPortalTransfer(delta) {
    if (this.currentRoom !== 'main') return;
    if (!this.boothFactory.portals?.length) return;

    this.portalCooldown = Math.max(0, this.portalCooldown - delta);
    if (this.portalCooldown > 0) return;

    const avatarPos = this.avatar.getPosition();

    for (const portal of this.boothFactory.portals) {
      if (portal.visible === false) continue;
      portal.sphere.getWorldPosition(this.tmpPortalWorld);
      const dx = avatarPos.x - this.tmpPortalWorld.x;
      const dz = avatarPos.z - this.tmpPortalWorld.z;
      const distance = Math.hypot(dx, dz);
      if (distance > portal.triggerRadius) continue;

      if (portal.portalId === 'portal-debate') {
        this.#enterDebateRoom();
      } else {
        this.avatar.teleportTo(portal.teleportTarget);
        this.portalCooldown = 1.2;
        this.overlay.hide();
      }
      break;
    }
  }

  #enterDebateRoom() {
    if (this.portalTransitionActive) return;
    this.portalTransitionActive = true;
    this.#playPortalTransition(() => this.#activateDebateRoom());
  }

  #playPortalTransition(onMidpoint) {
    this.portalTransitionEl.classList.remove('active');
    void this.portalTransitionEl.offsetWidth;
    this.portalTransitionEl.classList.add('active');

    window.setTimeout(() => {
      onMidpoint?.();
    }, 250);

    window.setTimeout(() => {
      this.portalTransitionEl.classList.remove('active');
      this.portalTransitionActive = false;
    }, 760);
  }

  #activateDebateRoom() {
    this.currentRoom = 'debate';
    this.hall.group.visible = false;
    this.boothFactory.group.visible = false;
    this.debateRoom.group.visible = true;

    const ctx = this.navigationContexts.debate;
    this.avatar.setNavigationContext(ctx.bounds, ctx.obstacles);
    this.cameraFollow.setBounds(ctx.bounds);
    this.cameraFollow.setSceneMeshes(ctx.sceneMeshes);
    this.avatar.teleportTo(ctx.spawnPoint);
    this.hasDebateVoted = false;
    this.avatar.setSentimentColor(this.debateStance);
    this.overlay.hide();
    this.debateChoice.show(this.debateRoom.topicText, this.debateStance);
    this.contributionOverlay.hide();
    this.smartSquid.hide();
    this.lobbyProgress.hide();
    this.#playDebateIntroAudio();
    this.portalCooldown = 1.4;
    this.networkTick = 0;
  }

  #returnToLobby() {
    this.currentRoom = 'main';
    this.hall.group.visible = true;
    this.boothFactory.group.visible = true;
    this.debateRoom.group.visible = false;

    const ctx = this.navigationContexts.main;
    this.avatar.setNavigationContext(ctx.bounds, ctx.obstacles);
    this.cameraFollow.setBounds(ctx.bounds);
    this.cameraFollow.setSceneMeshes(ctx.sceneMeshes);
    this.avatar.teleportTo(ctx.spawnPoint);
    this.hasDebateVoted = false;
    this.avatar.setSentimentColor('neutral');
    this.debateIntroAudio.pause();
    this.debateIntroAudio.currentTime = 0;
    this.overlay.hide();
    this.debateChoice.hide();
    this.contributionOverlay.hide();
    this.smartSquid.hide();
    this.lobbyProgress.show();
    this.lobbyProgress.setProgress(this.consumedContent.size, LIQUID_CONTENT_TOTAL, this.debatePortalUnlocked);
    this.portalCooldown = 1;
    this.networkTick = 0;
  }

  #onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  #getSketchfabToken() {
    const envToken = import.meta.env.VITE_SKETCHFAB_API_TOKEN;
    if (envToken) return envToken;
    const stored = localStorage.getItem(SKETCHFAB_TOKEN_KEY);
    if (stored) return stored;
    const entered = window.prompt('Enter Sketchfab API token');
    if (!entered || !entered.trim()) return '';
    const token = entered.trim();
    localStorage.setItem(SKETCHFAB_TOKEN_KEY, token);
    return token;
  }

  #getStoredUsername() {
    return localStorage.getItem(USER_NAME_KEY) || '';
  }

  async #setDebateIntroAudioFromFile(file) {
    const dataUrl = await this.#readFileAsDataUrl(file);
    this.debateIntroAudioDataUrl = dataUrl;
    this.debateIntroAudio.src = dataUrl;
    try {
      localStorage.setItem(DEBATE_INTRO_AUDIO_KEY, dataUrl);
    } catch { }
  }

  #clearDebateIntroAudio() {
    this.debateIntroAudio.pause();
    this.debateIntroAudio.currentTime = 0;
    this.debateIntroAudioDataUrl = '';
    this.debateIntroAudio.removeAttribute('src');
    this.debateIntroAudio.load();
    localStorage.removeItem(DEBATE_INTRO_AUDIO_KEY);
  }

  async #setDebateCenterModelFromFile(file) {
    if (!file) throw new Error('Missing model file.');
    const ext = file.name.toLowerCase().split('.').pop();
    if (ext !== 'glb') throw new Error('Only .glb supported.');
    const objectUrl = URL.createObjectURL(file);
    try {
      const model = await this.assetManager.loadGLTF(objectUrl);
      this.debateRoom.setCenterObject(model);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  #clearDebateCenterModel() {
    this.debateRoom.clearCenterObject();
  }

  #playDebateIntroAudio() {
    if (!this.debateIntroAudioDataUrl) return;
    this.debateIntroAudio.currentTime = 0;
    this.debateIntroAudio.play().catch(() => { });
  }

  async #placeProp(position) {
    if (!this.currentPropModelUrl) return;
    try {
      this.spacePanel.setStatus('Placing prop...');
      const model = await this.assetManager.loadGLTF(this.currentPropModelUrl);

      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
      const targetSize = 1.0;
      model.scale.multiplyScalar(targetSize / maxDim);

      const centeredBox = new THREE.Box3().setFromObject(model);
      const centered = centeredBox.getCenter(new THREE.Vector3());
      const minY = centeredBox.min.y;

      model.position.copy(position);
      model.position.y -= (minY - centered.y) * model.scale.y;

      this.scene.add(model);
      this.placedProps.push(model);
      this.spacePanel.setStatus('Prop placed.');
    } catch (e) {
      console.error('Prop placement failed', e);
      this.spacePanel.setStatus('Error placing prop.');
    }
  }

  #clearProps() {
    this.placedProps.forEach(p => {
      p.traverse(child => {
        if (child.isMesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
          else child.material.dispose();
        }
      });
      this.scene.remove(p);
    });
    this.placedProps = [];
    this.spacePanel.setStatus('All props cleared.');
  }

  #readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsDataURL(file);
    });
  }

  async #generateJoinLink() {
    const base = `${window.location.origin}${window.location.pathname}`;
    const wsUrl = this.#getMultiplayerUrl();
    const url = `${base}?join=1&ws=${encodeURIComponent(wsUrl)}`;
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
    return url;
  }

  #getMultiplayerUrl() {
    const params = new URLSearchParams(window.location.search);
    const queryWs = params.get('ws');
    if (queryWs && queryWs.trim()) return queryWs.trim();

    if (this.configuredMultiplayerUrl) return this.configuredMultiplayerUrl;
    const stored = localStorage.getItem('nexus_mp_server');
    if (stored) return stored;

    return import.meta.env.VITE_MULTIPLAYER_WS_URL || 'local';
  }

  #onLogin({ username }) {
    this.userName = username;
    this.isAuthenticated = true;
    localStorage.setItem(USER_NAME_KEY, username);
    this.avatar.setUsername(username);
    this.loginOverlay.hide();
    this.lobbyProgress.show();
    this.lobbyProgress.setProgress(this.consumedContent.size, LIQUID_CONTENT_TOTAL, this.debatePortalUnlocked);
    this.#returnToLobby();
    this.#initMultiplayer(username);
  }

  #initMultiplayer(username) {
    if (this.multiplayer) this.multiplayer.dispose();
    this.multiplayer = new MultiplayerClient({
      username,
      onWelcome: (msg) => {
        msg.peers.forEach((peer) => {
          this.remoteAvatars.upsertPeer(peer.id, peer.username);
          if (peer.state) this.remoteAvatars.updatePeerState(peer.id, peer.username, peer.state);
          if (peer.contribution) this.remoteAvatars.setPeerContribution(peer.id, peer.contribution, peer.username);
        });
      },
      onPeerJoin: (msg) => this.remoteAvatars.upsertPeer(msg.id, msg.username),
      onPeerLeave: (id) => this.remoteAvatars.removePeer(id),
      onPeerState: (msg) => this.remoteAvatars.updatePeerState(msg.id, msg.username, msg.state),
      onPeerContribution: async (msg) => {
        const incoming = msg.contribution || null;
        if (!incoming) {
          this.remoteAvatars.setPeerContribution(msg.id, null, msg.username);
          return;
        }
        const enriched = { ...incoming, factCheck: await factCheckContribution(incoming, this.multiplayer) };
        this.remoteAvatars.setPeerContribution(msg.id, enriched, msg.username);
      }
    });
    const wsUrl = this.#getMultiplayerUrl();
    this.multiplayer.connect(wsUrl);
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    this.renderer.domElement.removeEventListener('pointerdown', this.onScenePointerDown);
    this.renderer.domElement.removeEventListener('touchstart', this.onSceneTouchStart);
    this.interaction.dispose();
    this.cameraFollow.dispose();
    this.movement.dispose();
    this.avatar.dispose();
    this.xr.dispose();
    this.spaceService.dispose();
    this.spacePanel.dispose();
    this.loginOverlay.dispose();
    this.lobbyProgress.dispose();
    this.debateChoice.dispose();
    this.contributionOverlay.dispose();
    this.smartSquid.dispose();
    if (this.multiplayer) this.multiplayer.dispose();
    this.remoteAvatars.dispose();
    this.boothFactory.dispose();
    this.debateRoom.dispose();
    this.hall.dispose();
    this.overlay.dispose();
    this.assetManager.dispose();
    this.renderer.dispose();
    this.debateIntroAudio.pause();
    this.debateIntroAudio.src = '';
    if (this.renderer.domElement.parentElement === this.root) this.root.removeChild(this.renderer.domElement);
    if (this.portalTransitionEl?.parentElement === this.root) this.root.removeChild(this.portalTransitionEl);
    if (this.touchUI.container.parentElement === this.root) this.root.removeChild(this.touchUI.container);
  }
}
