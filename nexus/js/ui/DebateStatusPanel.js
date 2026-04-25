function summarizeContribution(contribution) {
  if (!contribution) return 'No argument submitted yet.';
  if (contribution.type === 'audio') {
    const transcript = String(contribution.transcript || '').trim();
    return transcript || 'Voice note recorded and ready to review.';
  }
  return String(contribution.text || '').trim() || 'Text argument ready.';
}

function labelForStance(stance) {
  if (stance === 'agree') return 'Agree';
  if (stance === 'disagree') return 'Disagree';
  return 'Neutral';
}

export class DebateStatusPanel {
  #el;
  #topicEl;
  #stanceEl;
  #summaryEl;
  #promptEl;
  #reviewBtn;

  constructor(parent, { onChooseStance, onCompose, onReview, onEditTopic }) {
    this.#el = document.createElement('aside');
    this.#el.className = 'debate-status-panel';
    this.#el.innerHTML = `
      <div class="debate-status-head">
        <p class="debate-status-kicker">Live Debate</p>
        <h3 class="debate-status-topic"></h3>
      </div>
      <p class="debate-status-stance"></p>
      <p class="debate-status-summary"></p>
      <p class="debate-status-prompt"></p>
      <div class="debate-status-actions">
        <button data-action="stance" type="button">Choose stance</button>
        <button data-action="compose" type="button">Add argument</button>
        <button data-action="review" type="button">Review argument</button>
        <button data-action="topic" type="button">Edit topic</button>
      </div>
      <p class="debate-status-shortcuts">Shortcuts: <strong>1</strong> agree, <strong>2</strong> neutral, <strong>3</strong> disagree, <strong>C</strong> compose, <strong>V</strong> review.</p>
    `;

    this.#topicEl = this.#el.querySelector('.debate-status-topic');
    this.#stanceEl = this.#el.querySelector('.debate-status-stance');
    this.#summaryEl = this.#el.querySelector('.debate-status-summary');
    this.#promptEl = this.#el.querySelector('.debate-status-prompt');
    this.#reviewBtn = this.#el.querySelector('[data-action="review"]');

    this.#el.querySelector('[data-action="stance"]').addEventListener('click', () => onChooseStance?.());
    this.#el.querySelector('[data-action="compose"]').addEventListener('click', () => onCompose?.());
    this.#reviewBtn.addEventListener('click', () => onReview?.());
    this.#el.querySelector('[data-action="topic"]').addEventListener('click', () => onEditTopic?.());

    parent.appendChild(this.#el);
  }

  setState({ topic, stance, contribution, prompt }) {
    this.#topicEl.textContent = topic || '';
    this.#stanceEl.textContent = `Current stance: ${labelForStance(stance)}`;
    this.#summaryEl.textContent = summarizeContribution(contribution);
    this.#promptEl.textContent = prompt || '';
    this.#reviewBtn.disabled = !contribution;
  }

  show() {
    this.#el.classList.add('visible');
  }

  hide() {
    this.#el.classList.remove('visible');
  }
}
