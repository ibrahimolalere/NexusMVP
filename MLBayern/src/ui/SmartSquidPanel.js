export class SmartSquidPanel {
  constructor(parent) {
    this.el = document.createElement('aside');
    this.el.className = 'smart-squid-panel';
    this.el.innerHTML = `
      <div class="smart-squid-head">
        <div class="smart-squid-icon" aria-hidden="true">
          <svg viewBox="0 0 120 120" width="64" height="64">
            <defs>
              <linearGradient id="squidFill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#71ffe3" />
                <stop offset="100%" stop-color="#21d9bd" />
              </linearGradient>
            </defs>
            <path d="M60 12c-20 0-33 15-33 33 0 18 12 30 33 30s33-12 33-30c0-18-13-33-33-33z" fill="url(#squidFill)"/>
            <rect x="28" y="40" width="24" height="14" rx="4" fill="#163645"/>
            <rect x="68" y="40" width="24" height="14" rx="4" fill="#163645"/>
            <rect x="50" y="44" width="20" height="6" rx="3" fill="#163645"/>
            <circle cx="39" cy="47" r="2.4" fill="#d7f8ff"/>
            <circle cx="80" cy="47" r="2.4" fill="#d7f8ff"/>
            <path d="M36 78c0 9-6 10-6 16M50 78c0 10-7 11-7 17M63 78c0 10-7 11-7 17M76 78c0 10-7 11-7 17M88 78c0 9-6 10-6 16" stroke="#22d2b7" stroke-width="4" fill="none" stroke-linecap="round"/>
          </svg>
        </div>
        <div>
          <h3>Smart Squid</h3>
          <p>AI fact-check</p>
        </div>
        <button type="button" class="smart-squid-close" aria-label="Close Smart Squid">Close</button>
      </div>
      <div class="smart-squid-body">
        <p class="smart-squid-status"></p>
        <p class="smart-squid-summary"></p>
        <ul class="smart-squid-facts"></ul>
      </div>
    `;
    parent.appendChild(this.el);

    this.statusEl = this.el.querySelector('.smart-squid-status');
    this.summaryEl = this.el.querySelector('.smart-squid-summary');
    this.factsEl = this.el.querySelector('.smart-squid-facts');
    this.closeBtn = this.el.querySelector('.smart-squid-close');
    this.closeBtn.addEventListener('click', () => this.hide());
  }

  show({ username, result }) {
    if (!result) return;
    this.el.classList.add('visible');
    const verdict = result.verdict || 'insufficient';
    const verdictLabel = verdict === 'disputed'
      ? 'Potentially Incorrect'
      : verdict === 'caution'
        ? 'Needs Verification'
        : verdict === 'supported'
          ? 'No conflict detected'
          : 'Not enough information';
    this.statusEl.textContent = `${username || 'User'}: ${verdictLabel}`;
    this.summaryEl.textContent = result.summary || '';

    this.factsEl.innerHTML = '';
    (result.facts || []).forEach((fact) => {
      const li = document.createElement('li');
      li.textContent = fact;
      this.factsEl.appendChild(li);
    });
  }

  hide() {
    this.el.classList.remove('visible');
  }

  dispose() {
    this.el.remove();
  }
}

