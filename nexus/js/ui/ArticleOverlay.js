export class ArticleOverlay {
  #el;

  constructor(root, onClose) {
    this.#el = document.createElement('div');
    this.#el.className = 'overlay overlay-article';
    this.#el.innerHTML = `
      <div class="overlay-panel">
        <div class="overlay-header">
          <div>
            <div class="overlay-type-tag">Article</div>
            <h2 class="overlay-title"></h2>
          </div>
          <button class="overlay-close" aria-label="Close">&#x2715;</button>
        </div>
        <div class="overlay-body"></div>
      </div>
    `;
    root.appendChild(this.#el);
    this.#el.querySelector('.overlay-close').addEventListener('click', onClose);
    // Close on backdrop click
    this.#el.addEventListener('click', (e) => {
      if (e.target === this.#el) onClose();
    });
  }

  show({ title, body }) {
    this.#el.querySelector('.overlay-title').textContent = title;
    this.#el.querySelector('.overlay-body').innerHTML = body;
    this.#el.classList.add('visible');
  }

  hide() { this.#el.classList.remove('visible'); }
}
