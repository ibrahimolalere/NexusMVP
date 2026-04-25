export class DebateChoiceOverlay {
  #el;
  #statementEl;
  #buttons;
  #onSelect;

  constructor(parent, { onSelect }) {
    this.#onSelect = onSelect;
    this.#el = document.createElement('section');
    this.#el.className = 'debate-choice-overlay';
    this.#el.innerHTML = `
      <div class="debate-choice-card">
        <div class="debate-choice-head">
          <p class="debate-choice-kicker">Debate Stance</p>
          <h3>Where do you stand?</h3>
        </div>
        <p class="debate-choice-instruction">Choose a position for the live room, or walk directly onto one of the glowing stance rings.</p>
        <p class="debate-choice-statement"></p>
        <div class="debate-choice-actions">
          <button data-choice="agree" type="button">Agree</button>
          <button data-choice="neutral" type="button">Neutral</button>
          <button data-choice="disagree" type="button">Disagree</button>
        </div>
      </div>
    `;

    this.#statementEl = this.#el.querySelector('.debate-choice-statement');
    this.#buttons = Array.from(this.#el.querySelectorAll('[data-choice]'));
    this.#buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const choice = button.dataset.choice;
        this.setSelected(choice);
        this.#onSelect?.(choice);
      });
    });

    parent.appendChild(this.#el);
  }

  show(statement, selected = 'neutral') {
    this.#statementEl.textContent = statement || '';
    this.setSelected(selected);
    this.#el.classList.add('visible');
  }

  hide() {
    this.#el.classList.remove('visible');
  }

  isOpen() {
    return this.#el.classList.contains('visible');
  }

  setSelected(choice) {
    this.#buttons.forEach((button) => {
      button.classList.toggle('active', button.dataset.choice === choice);
    });
  }
}
