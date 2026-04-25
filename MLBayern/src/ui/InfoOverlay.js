export class InfoOverlay {
  constructor(parent) {
    this.el = document.createElement('div');
    this.el.className = 'info-overlay';
    this.el.innerHTML = `
      <button class="close-btn" aria-label="Close panel">Close</button>
      <h2></h2>
      <p></p>
      <a target="_blank" rel="noreferrer"></a>
    `;

    parent.appendChild(this.el);

    this.titleEl = this.el.querySelector('h2');
    this.descEl = this.el.querySelector('p');
    this.linkEl = this.el.querySelector('a');

    this.el.querySelector('.close-btn').addEventListener('click', () => this.hide());
  }

  show(metadata) {
    this.titleEl.textContent = metadata?.title || 'Booth';
    this.descEl.textContent = metadata?.description || '';

    if (metadata?.website) {
      this.linkEl.href = metadata.website;
      this.linkEl.textContent = 'Open exhibitor site';
      this.linkEl.style.display = 'inline-flex';
    } else {
      this.linkEl.style.display = 'none';
    }

    this.el.classList.add('visible');
  }

  hide() {
    this.el.classList.remove('visible');
  }

  dispose() {
    this.el.remove();
  }
}
