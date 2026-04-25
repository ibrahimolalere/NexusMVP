export class LobbyProgressPanel {
  constructor(parent) {
    this.el = document.createElement('aside');
    this.el.className = 'lobby-progress';
    this.el.innerHTML = `
      <div class="lobby-progress-header">
        <p class="lobby-progress-kicker">SEQUENCE PROGRESS</p>
        <div class="lobby-stars"></div>
      </div>
      <div class="lobby-progress-bar">
        <div class="lobby-progress-fill"></div>
      </div>
      <h3 class="lobby-progress-count">0 / 4 EXPLORED</h3>
      <p class="lobby-progress-text">Discover all nodes to activate the portal.</p>
    `;

    parent.appendChild(this.el);

    this.starsContainer = this.el.querySelector('.lobby-stars');
    this.fillEl = this.el.querySelector('.lobby-progress-fill');
    this.countEl = this.el.querySelector('.lobby-progress-count');
    this.textEl = this.el.querySelector('.lobby-progress-text');
    this.total = 4; // Default to 4
  }

  setProgress(current, total, unlocked) {
    this.total = total;
    const pct = Math.min(100, (current / total) * 100);
    this.fillEl.style.width = `${pct}%`;
    this.countEl.textContent = `${current} / ${total} EXPLORED`;

    // Update stars
    this.starsContainer.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const star = document.createElement('span');
      star.className = i < current ? 'star active' : 'star';
      this.starsContainer.appendChild(star);
    }

    this.textEl.textContent = unlocked
      ? 'SEQUENCE COMPLETE. PORTAL ACTIVATED.'
      : 'Connect with all nodes to unlock the next room.';
    this.el.classList.toggle('ready', Boolean(unlocked));
  }

  show() {
    this.el.classList.add('visible');
  }

  hide() {
    this.el.classList.remove('visible');
  }

  dispose() {
    this.el.remove();
  }
}
