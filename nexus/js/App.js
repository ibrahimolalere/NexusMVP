import * as THREE from 'three';
import { NODE_CONFIGS } from './config/nodes.js';
import { NexusScene } from './world/NexusScene.js';
import { NodeFactory } from './world/NodeFactory.js';
import { PortalObject } from './world/PortalObject.js';
import { DebateRoom } from './world/DebateRoom.js';
import { DebateAvatar } from './world/DebateAvatar.js';
import { MovementSystem } from './systems/MovementSystem.js';
import { ProximitySystem } from './systems/ProximitySystem.js';
import { ProgressTracker } from './systems/ProgressTracker.js';
import { HUD } from './ui/HUD.js';
import { OverlayManager } from './ui/OverlayManager.js';
import { DebateChoiceOverlay } from './ui/DebateChoiceOverlay.js';
import { ContributionOverlay } from './ui/ContributionOverlay.js';
import { DebateStatusPanel } from './ui/DebateStatusPanel.js';

const NEXUS_BOUNDS = { minX: -24, maxX: 24, minZ: -32, maxZ: 8 };
const SPAWN = new THREE.Vector3(0, 1.7, 4);
const DEBATE_ORIGIN = new THREE.Vector3(0, 0, -80);
const DEBATE_APP_PORT = '5173';
const DEBATE_WS_PORT = '8787';
const DEFAULT_DEBATE_TOPIC = 'NEXUS: The Future of Spatial Information';
const DEBATE_TOPIC_KEY = 'nexus_debate_topic';
const DEBATE_STANCE_KEY = 'nexus_debate_stance';

export class App {
  #renderer;
  #scene;
  #camera;
  #clock = new THREE.Clock();

  #nexusScene;
  #nodeFactory;
  #portal;
  #debateRoom;
  #debateAvatar;

  #movement;
  #proximity;
  #progress;

  #hud;
  #overlayManager;
  #debateChoice;
  #contributionOverlay;
  #debateStatus;
  #transitionEl;
  #lockHint;
  #touchControls;

  #currentRoom = 'nexus';
  #transitionActive = false;
  #started = false;
  #debateIntroSeen = false;
  #debateTopic = localStorage.getItem(DEBATE_TOPIC_KEY) || DEFAULT_DEBATE_TOPIC;
  #debateStance = localStorage.getItem(DEBATE_STANCE_KEY) || 'neutral';
  #debateContribution = null;

  constructor(appRoot, uiRoot) {
    this.#renderer = new THREE.WebGLRenderer({
      canvas: document.getElementById('nexus-canvas'),
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.#renderer.setSize(window.innerWidth, window.innerHeight);
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.#scene = new THREE.Scene();
    this.#scene.background = new THREE.Color(0x040810);
    this.#scene.fog = new THREE.FogExp2(0x040810, 0.028);

    this.#camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
    this.#camera.position.copy(SPAWN);

    this.#nexusScene = new NexusScene();
    this.#nexusScene.build(this.#scene);

    this.#nodeFactory = new NodeFactory();
    this.#nodeFactory.build(NODE_CONFIGS, this.#scene);

    this.#portal = new PortalObject(this.#scene, { x: 0, y: 0, z: -30 });

    this.#debateRoom = new DebateRoom();
    this.#debateRoom.build(this.#scene);
    this.#debateRoom.group.position.copy(DEBATE_ORIGIN);
    this.#debateRoom.setTopic(this.#debateTopic);
    this.#debateRoom.setStance(this.#debateStance);

    this.#debateAvatar = new DebateAvatar({ label: 'YOU' });
    this.#debateAvatar.setVisible(false);
    this.#scene.add(this.#debateAvatar.group);
    this.#syncDebateAvatar(true);

    this.#movement = new MovementSystem(this.#camera, this.#renderer.domElement);

    this.#proximity = new ProximitySystem();
    this.#registerNodeTriggers();
    this.#registerDebateTriggers();

    this.#progress = new ProgressTracker(NODE_CONFIGS.length);
    this.#progress.addEventListener('progress', (e) => {
      this.#hud?.update(e.detail.visited, e.detail.total);
    });
    this.#progress.addEventListener('complete', () => {
      this.#portal.show();
      this.#proximity.register(
        'portal',
        this.#portal.getWorldPosition(),
        this.#portal.triggerRadius,
        () => this.#beginTransitionToDebate(),
        null,
        true
      );
    });

    this.#hud = new HUD(uiRoot, () => this.#beginTransitionToNexus());
    this.#hud.update(0, NODE_CONFIGS.length);

    this.#overlayManager = new OverlayManager(
      uiRoot,
      () => this.#syncUiLock(true),
      () => this.#syncUiLock()
    );

    this.#debateChoice = new DebateChoiceOverlay(uiRoot, {
      onSelect: (stance) => {
        this.#setDebateStance(stance);
        this.#debateChoice.hide();
        this.#syncUiLock();
      }
    });

    this.#contributionOverlay = new ContributionOverlay(uiRoot, {
      onSubmit: (contribution) => this.#submitContribution(contribution),
      onHide: () => this.#syncUiLock()
    });

    this.#debateStatus = new DebateStatusPanel(uiRoot, {
      onChooseStance: () => this.#openStanceChooser(),
      onCompose: () => this.#openContributionComposer(),
      onReview: () => this.#reviewContribution(),
      onEditTopic: () => this.#editDebateTopic()
    });
    this.#debateStatus.hide();

    this.#transitionEl = document.getElementById('portal-transition');
    this.#buildLockHint(uiRoot);
    this.#buildTouchControls(uiRoot);
    this.#refreshDebateUi();

    window.addEventListener('resize', () => this.#onResize());
    window.addEventListener('keydown', (event) => this.#onKeyDown(event));
  }

  start() {
    this.#started = true;
    this.#hud.show();
    this.#renderer.setAnimationLoop(this.#render.bind(this));
  }

  #render() {
    const delta = Math.min(this.#clock.getDelta(), 0.05);
    const time = this.#clock.elapsedTime;

    if (!this.#transitionActive && !this.#isBlockingUiOpen()) {
      this.#movement.update(delta);
      this.#clampCamera();
    }

    this.#proximity.update(this.#camera.position);
    this.#nodeFactory.update(delta, time);
    this.#nexusScene.update(time);
    if (this.#portal.isVisible()) this.#portal.update(delta);
    this.#debateRoom.update(delta);
    this.#debateAvatar.update(delta, time);

    this.#renderer.render(this.#scene, this.#camera);
  }

  #clampCamera() {
    const p = this.#camera.position;
    p.y = 1.7;

    if (this.#currentRoom === 'nexus') {
      p.x = THREE.MathUtils.clamp(p.x, NEXUS_BOUNDS.minX, NEXUS_BOUNDS.maxX);
      p.z = THREE.MathUtils.clamp(p.z, NEXUS_BOUNDS.minZ, NEXUS_BOUNDS.maxZ);
    } else {
      const o = DEBATE_ORIGIN;
      const b = this.#debateRoom.localBounds;
      p.x = THREE.MathUtils.clamp(p.x, o.x + b.minX, o.x + b.maxX);
      p.z = THREE.MathUtils.clamp(p.z, o.z + b.minZ, o.z + b.maxZ);
    }
  }

  #registerNodeTriggers() {
    NODE_CONFIGS.forEach((cfg) => {
      this.#proximity.register(
        cfg.id,
        new THREE.Vector3(cfg.position.x, cfg.position.y, cfg.position.z),
        cfg.triggerRadius,
        (id) => this.#onNodeEnter(id),
        null,
        true
      );
    });
  }

  #registerDebateTriggers() {
    [
      ['debate-agree', 'agree', 1.6, () => this.#setDebateStance('agree')],
      ['debate-neutral', 'neutral', 1.6, () => this.#setDebateStance('neutral')],
      ['debate-disagree', 'disagree', 1.6, () => this.#setDebateStance('disagree')],
      ['debate-compose', 'compose', 1.45, () => this.#openContributionComposer()],
      ['debate-review', 'review', 1.45, () => this.#reviewContribution()]
    ].forEach(([id, anchor, radius, onEnter]) => {
      const position = this.#debateRoom.getWorldAnchor(anchor);
      this.#proximity.register(
        id,
        position,
        radius,
        () => {
          if (this.#currentRoom !== 'debate' || this.#transitionActive) return;
          onEnter();
        },
        null,
        false
      );
    });
  }

  #onNodeEnter(id) {
    const cfg = NODE_CONFIGS.find((node) => node.id === id);
    if (!cfg) return;
    this.#overlayManager.open(cfg);
    this.#progress.markVisited(id);
    this.#nodeFactory.markVisited(id);
  }

  #beginTransitionToDebate() {
    if (this.#transitionActive || this.#currentRoom === 'debate') return;
    this.#transitionActive = true;
    this.#playTransition(() => this.#navigateToDebateLobby());
  }

  #beginTransitionToNexus() {
    if (this.#transitionActive || this.#currentRoom === 'nexus') return;
    this.#transitionActive = true;
    this.#playTransition(() => this.#activateNexus());
  }

  #playTransition(onMidpoint) {
    const el = this.#transitionEl;
    el.classList.remove('active');
    void el.offsetWidth;
    el.classList.add('active');
    setTimeout(() => onMidpoint?.(), 250);
    setTimeout(() => {
      el.classList.remove('active');
      this.#transitionActive = false;
    }, 760);
  }

  #navigateToDebateLobby() {
    this.#movement.disable();
    this.#movement.unlock();
    this.#overlayManager.close();
    window.location.assign(this.#buildDebateLobbyUrl());
  }

  #buildDebateLobbyUrl() {
    const protocol = window.location.protocol || 'http:';
    const host = window.location.hostname || '127.0.0.1';
    const url = new URL(`${protocol}//${host}:${DEBATE_APP_PORT}/`);
    url.searchParams.set('ws', `ws://${host}:${DEBATE_WS_PORT}`);
    return url.toString();
  }

  #activateDebateRoom() {
    this.#currentRoom = 'debate';
    this.#nexusScene.setVisible(false);
    this.#debateRoom.setVisible(true);
    this.#debateAvatar.setVisible(true);

    const s = this.#debateRoom.localSpawn;
    this.#camera.position.set(DEBATE_ORIGIN.x + s.x, 1.7, DEBATE_ORIGIN.z + s.z);
    this.#camera.lookAt(DEBATE_ORIGIN.x, 1.7, DEBATE_ORIGIN.z + 1.2);

    this.#hud.showReturn();
    this.#debateStatus.show();
    this.#proximity.deregister('portal');
    this.#refreshDebateUi();
    this.#syncDebateAvatar(true);

    if (!this.#debateIntroSeen) {
      this.#debateIntroSeen = true;
      this.#openStanceChooser();
    } else {
      this.#syncUiLock();
    }
  }

  #activateNexus() {
    this.#currentRoom = 'nexus';
    this.#debateRoom.setVisible(false);
    this.#debateAvatar.setVisible(false);
    this.#debateStatus.hide();
    this.#debateChoice.hide();
    this.#contributionOverlay.hide();
    this.#camera.position.copy(SPAWN);
    this.#camera.lookAt(0, 1.7, -5);
    this.#nexusScene.setVisible(true);
    this.#hud.hideReturn();
    this.#refreshDebateUi();
    this.#syncUiLock();

    if (this.#portal.isVisible()) {
      this.#proximity.register(
        'portal',
        this.#portal.getWorldPosition(),
        this.#portal.triggerRadius,
        () => this.#beginTransitionToDebate(),
        null,
        true
      );
    }
  }

  #setDebateStance(stance) {
    if (!['agree', 'neutral', 'disagree'].includes(stance)) return;
    this.#debateStance = stance;
    localStorage.setItem(DEBATE_STANCE_KEY, stance);
    this.#debateRoom.setStance(stance);
    this.#syncDebateAvatar();
    this.#refreshDebateUi();
  }

  #submitContribution(contribution) {
    if (!contribution) return;
    this.#debateContribution = contribution;
    this.#debateAvatar.setContribution(contribution);
    this.#debateRoom.setContribution(contribution);
    this.#contributionOverlay.hide();
    this.#refreshDebateUi();
    this.#syncUiLock();
  }

  #reviewContribution() {
    if (this.#currentRoom !== 'debate') return;
    if (!this.#debateContribution) {
      this.#openContributionComposer();
      return;
    }
    this.#contributionOverlay.showViewer('You', this.#debateContribution);
    this.#syncUiLock(true);
  }

  #openStanceChooser() {
    if (this.#currentRoom !== 'debate') return;
    this.#debateChoice.show(this.#debateTopic, this.#debateStance);
    this.#syncUiLock(true);
  }

  #openContributionComposer() {
    if (this.#currentRoom !== 'debate') return;
    this.#contributionOverlay.showComposer(this.#debateContribution);
    this.#syncUiLock(true);
  }

  #editDebateTopic() {
    if (this.#currentRoom !== 'debate') return;
    this.#movement.disable();
    this.#movement.unlock();
    const nextTopic = window.prompt('Set the live debate topic', this.#debateTopic);
    if (typeof nextTopic === 'string' && nextTopic.trim()) {
      this.#debateTopic = nextTopic.trim();
      localStorage.setItem(DEBATE_TOPIC_KEY, this.#debateTopic);
      this.#debateRoom.setTopic(this.#debateTopic);
      this.#refreshDebateUi();
    }
    this.#syncUiLock();
  }

  #refreshDebateUi() {
    this.#debateRoom.setPrompt(this.#buildDebatePrompt());
    this.#debateRoom.setTopic(this.#debateTopic);
    this.#debateRoom.setStance(this.#debateStance);
    this.#debateRoom.setContribution(this.#debateContribution);
    this.#debateStatus.setState({
      topic: this.#debateTopic,
      stance: this.#debateStance,
      contribution: this.#debateContribution,
      prompt: this.#buildDebatePrompt()
    });
  }

  #buildDebatePrompt() {
    if (this.#currentRoom !== 'debate') {
      return 'Unlock all three content nodes to open the live debate room.';
    }

    if (!this.#debateContribution) {
      return 'Walk onto a stance ring or press 1, 2, or 3, then press C or step onto the studio ring to record or write your argument.';
    }

    return 'Press V to review your latest argument, press C to revise it, or step onto a different stance ring to change your position.';
  }

  #syncDebateAvatar(immediate = false) {
    const target = this.#debateRoom.getAvatarAnchor(this.#debateStance);
    this.#debateAvatar.setStance(this.#debateStance);
    this.#debateAvatar.setFocusTarget(this.#debateRoom.getFocusWorldPoint());
    this.#debateAvatar.moveTo(target, immediate);
  }

  #isBlockingUiOpen() {
    return this.#overlayManager.isOpen()
      || this.#debateChoice.isOpen()
      || this.#contributionOverlay.isOpen();
  }

  #syncUiLock(forceUnlock = false) {
    if (this.#isBlockingUiOpen() || forceUnlock) {
      this.#movement.disable();
      this.#movement.unlock();
      return;
    }
    this.#movement.enable();
  }

  #onKeyDown(event) {
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target?.isContentEditable) return;

    if (event.key === 'Escape') {
      if (this.#contributionOverlay.isOpen()) {
        this.#contributionOverlay.hide();
        this.#syncUiLock();
        return;
      }
      if (this.#debateChoice.isOpen()) {
        this.#debateChoice.hide();
        this.#syncUiLock();
      }
      return;
    }

    if (this.#currentRoom !== 'debate' || this.#transitionActive) return;

    const key = event.key.toLowerCase();
    if (key === '1') this.#setDebateStance('agree');
    if (key === '2') this.#setDebateStance('neutral');
    if (key === '3') this.#setDebateStance('disagree');
    if (key === 'c') this.#openContributionComposer();
    if (key === 'v') this.#reviewContribution();
    if (key === 't') this.#openStanceChooser();
  }

  #buildLockHint(root) {
    this.#lockHint = document.createElement('div');
    this.#lockHint.className = 'lock-hint';
    this.#lockHint.textContent = 'Click to capture mouse · ESC to release · Debate shortcuts: 1 / 2 / 3 / C / V';
    root.appendChild(this.#lockHint);
    if (!window.matchMedia('(pointer: coarse)').matches) {
      this.#lockHint.classList.add('visible');
      setTimeout(() => this.#lockHint.classList.remove('visible'), 5200);
    }
  }

  #buildTouchControls(root) {
    this.#touchControls = document.createElement('div');
    this.#touchControls.className = 'touch-controls';
    this.#touchControls.innerHTML = `
      <button data-dir="forward">↑</button>
      <button data-dir="left">←</button>
      <button data-dir="back">↓</button>
      <button data-dir="right">→</button>
    `;
    root.appendChild(this.#touchControls);

    const map = {};
    this.#touchControls.querySelectorAll('button').forEach((btn) => {
      map[btn.dataset.dir] = btn;
    });
    this.#movement.bindTouchButtons(map);
  }

  #onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.#camera.aspect = w / h;
    this.#camera.updateProjectionMatrix();
    this.#renderer.setSize(w, h);
  }
}
