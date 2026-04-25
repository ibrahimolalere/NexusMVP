export class MultiplayerClient {
  constructor({ username, onWelcome, onPeerJoin, onPeerLeave, onPeerState, onPeerContribution }) {
    this.username = username;
    this.onWelcome = onWelcome;
    this.onPeerJoin = onPeerJoin;
    this.onPeerLeave = onPeerLeave;
    this.onPeerState = onPeerState;
    this.onPeerContribution = onPeerContribution;

    this.socket = null;
    this.channel = null;
    this.id = null;
    this.connected = false;
    this.transport = null;
    this.peers = new Map();
    this.lastState = null;
    this.lastContribution = null;
    this.hasWelcomed = false;
    this.wsFallbackTimer = null;
    this.pendingFactChecks = new Map();
  }

  connect(url) {
    this.#clearWsFallbackTimer();

    // Manual opt-in for local tab-to-tab transport.
    if (url === 'local') {
      this.#connectBroadcastChannel();
      return;
    }

    this.socket = new WebSocket(url);
    this.transport = 'ws';

    // If WS does not connect quickly, fallback to BroadcastChannel for local testing.
    this.wsFallbackTimer = setTimeout(() => {
      if (!this.connected) this.#fallbackToBroadcast();
    }, 1800);

    this.socket.addEventListener('open', () => {
      this.#clearWsFallbackTimer();
      this.connected = true;
      this.send({ type: 'join', username: this.username });
    });

    this.socket.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === 'welcome') {
        this.id = msg.id;
        this.hasWelcomed = true;
        this.onWelcome?.(msg);
      }

      if (msg.type === 'peer-join') this.onPeerJoin?.(msg);
      if (msg.type === 'peer-leave') this.onPeerLeave?.(msg.id);
      if (msg.type === 'peer-state') this.onPeerState?.(msg);
      if (msg.type === 'peer-contribution') this.onPeerContribution?.(msg);

      if (msg.type === 'fact-check-response') {
        const promise = this.pendingFactChecks?.get(msg.requestId);
        if (promise) {
          promise.resolve(msg.result);
          this.pendingFactChecks.delete(msg.requestId);
        }
      }
    });

    this.socket.addEventListener('close', () => {
      this.connected = false;
      if (!this.hasWelcomed) this.#fallbackToBroadcast();
    });

    this.socket.addEventListener('error', () => {
      if (!this.hasWelcomed) this.#fallbackToBroadcast();
    });
  }

  sendState(state) {
    this.lastState = state;
    if (!this.connected) return;
    if (this.transport === 'bc') {
      this.channel?.postMessage({
        type: 'bc-state',
        id: this.id,
        username: this.username,
        state
      });
      return;
    }
    this.send({ type: 'state', state });
  }

  send(message) {
    if (!this.socket || this.socket.readyState !== 1) return;
    this.socket.send(JSON.stringify(message));
  }

  sendContribution(contribution) {
    if (!contribution) return;
    this.lastContribution = contribution;
    if (!this.connected) return;
    if (this.transport === 'bc') {
      this.channel?.postMessage({
        type: 'bc-contribution',
        id: this.id,
        username: this.username,
        contribution
      });
      return;
    }
    this.send({ type: 'contribution', contribution });
  }

  async factCheck(text, type) {
    if (!this.connected || this.transport === 'bc') return null;

    const requestId = Math.random().toString(36).slice(2, 10);
    return new Promise((resolve) => {
      this.pendingFactChecks.set(requestId, { resolve });
      this.send({
        type: 'fact-check-request',
        requestId,
        text,
        contributionType: type
      });

      // Timeout if server doesn't respond
      setTimeout(() => {
        if (this.pendingFactChecks.has(requestId)) {
          resolve({ error: 'Fact-check timeout' });
          this.pendingFactChecks.delete(requestId);
        }
      }, 10000);
    });
  }

  #fallbackToBroadcast() {
    if (this.transport === 'bc') return;
    this.#clearWsFallbackTimer();

    try {
      if (this.socket) this.socket.close();
    } catch {
      // Ignore close errors.
    }
    this.socket = null;
    this.connected = false;
    this.hasWelcomed = false;
    this.#connectBroadcastChannel();
  }

  #connectBroadcastChannel() {
    this.transport = 'bc';
    this.id = `b${Math.random().toString(36).slice(2, 10)}`;
    this.connected = true;
    this.peers.clear();

    this.channel = new BroadcastChannel('mlbayern-multiplayer');
    this.channel.addEventListener('message', (event) => this.#onBroadcastMessage(event.data));

    this.channel.postMessage({
      type: 'bc-presence',
      id: this.id,
      username: this.username,
      state: this.lastState,
      contribution: this.lastContribution || null
    });

    // Give peers a short window to reply with presence before welcome snapshot.
    setTimeout(() => {
      if (this.hasWelcomed) return;
      this.hasWelcomed = true;
      this.onWelcome?.({
        type: 'welcome',
        id: this.id,
        peers: Array.from(this.peers.values())
      });
    }, 220);
  }

  #onBroadcastMessage(msg) {
    if (!msg || msg.id === this.id) return;

    if (msg.type === 'bc-presence') {
      const firstSeen = !this.peers.has(msg.id);
      this.peers.set(msg.id, {
        id: msg.id,
        username: msg.username,
        state: msg.state || null,
        contribution: msg.contribution || null
      });
      if (firstSeen) this.onPeerJoin?.({ id: msg.id, username: msg.username });
      if (msg.state) this.onPeerState?.({ id: msg.id, username: msg.username, state: msg.state });
      if (msg.contribution) this.onPeerContribution?.({ id: msg.id, username: msg.username, contribution: msg.contribution });

      this.channel?.postMessage({
        type: 'bc-presence-ack',
        id: this.id,
        username: this.username,
        state: this.lastState,
        contribution: this.lastContribution || null,
        to: msg.id
      });
      return;
    }

    if (msg.type === 'bc-presence-ack') {
      if (msg.to !== this.id) return;
      const firstSeen = !this.peers.has(msg.id);
      this.peers.set(msg.id, {
        id: msg.id,
        username: msg.username,
        state: msg.state || null,
        contribution: msg.contribution || null
      });
      if (firstSeen) this.onPeerJoin?.({ id: msg.id, username: msg.username });
      if (msg.state) this.onPeerState?.({ id: msg.id, username: msg.username, state: msg.state });
      if (msg.contribution) this.onPeerContribution?.({ id: msg.id, username: msg.username, contribution: msg.contribution });
      return;
    }

    if (msg.type === 'bc-state') {
      this.peers.set(msg.id, {
        id: msg.id,
        username: msg.username,
        state: msg.state
      });
      this.onPeerState?.({ id: msg.id, username: msg.username, state: msg.state });
      return;
    }

    if (msg.type === 'bc-contribution') {
      const peer = this.peers.get(msg.id) || { id: msg.id, username: msg.username, state: null, contribution: null };
      peer.username = msg.username;
      peer.contribution = msg.contribution;
      this.peers.set(msg.id, peer);
      this.onPeerContribution?.({ id: msg.id, username: msg.username, contribution: msg.contribution });
      return;
    }

    if (msg.type === 'bc-leave') {
      this.peers.delete(msg.id);
      this.onPeerLeave?.(msg.id);
    }
  }

  #clearWsFallbackTimer() {
    if (!this.wsFallbackTimer) return;
    clearTimeout(this.wsFallbackTimer);
    this.wsFallbackTimer = null;
  }

  dispose() {
    this.#clearWsFallbackTimer();
    if (this.transport === 'bc' && this.channel) {
      this.channel.postMessage({ type: 'bc-leave', id: this.id });
      this.channel.close();
      this.channel = null;
    }
    if (this.socket) this.socket.close();
  }
}
