export class DebateChoiceOverlay {
  constructor(parent, { onSelect }) {
    this.parent = parent;
    this.onSelect = onSelect;

    this.el = document.createElement('div');
    this.el.className = 'debate-choice';
    this.el.innerHTML = `
      <h3>Debate Response</h3>
      <p class="debate-instruction">Look at the screen and choose whether you agree, disagree, or remain neutral to the statement.</p>
      <p class="debate-statement"></p>
      <div class="debate-actions">
        <button data-choice="agree" type="button">Agree</button>
        <button data-choice="disagree" type="button">Disagree</button>
        <button data-choice="neutral" type="button">Neutral</button>
      </div>
    `;

    this.statementEl = this.el.querySelector('.debate-statement');
    this.buttons = Array.from(this.el.querySelectorAll('[data-choice]'));

    this.buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const choice = button.getAttribute('data-choice');
        this.setSelected(choice);
        this.onSelect(choice);
      });
    });

    this.parent.appendChild(this.el);
  }

  show(statement, selected = 'neutral') {
    this.statementEl.textContent = statement || '';
    this.setSelected(selected);
    this.el.classList.add('visible');
  }

  hide() {
    this.el.classList.remove('visible');
  }

  setSelected(choice) {
    this.buttons.forEach((button) => {
      const active = button.getAttribute('data-choice') === choice;
      button.classList.toggle('active', active);
    });
  }

  dispose() {
    this.el.remove();
  }
}
