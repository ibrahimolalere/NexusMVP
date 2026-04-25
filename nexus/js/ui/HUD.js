export class HUD {
  #progressEl;
  #returnEl;
  #el;
  #onReturn;

  constructor(root, onReturn) {
    this.#onReturn = onReturn;
    this.#el = document.createElement('div');
    this.#el.className = 'hud';
    this.#el.innerHTML = `
      <span class="hud-progress">0 / 3 explored</span>
      <span class="hud-return">&#8592; Return to Nexus</span>
    `;
    root.appendChild(this.#el);
    this.#progressEl = this.#el.querySelector('.hud-progress');
    this.#returnEl   = this.#el.querySelector('.hud-return');
    this.#returnEl.addEventListener('click', () => this.#onReturn?.());
  }

  show() { this.#el.classList.add('visible'); }
  hide() { this.#el.classList.remove('visible'); }

  update(visited, total) {
    this.#progressEl.textContent = `${visited} / ${total} explored`;
    this.#progressEl.classList.toggle('complete', visited >= total);
  }

  showReturn() { this.#returnEl.classList.add('visible'); }
  hideReturn() { this.#returnEl.classList.remove('visible'); }
}
