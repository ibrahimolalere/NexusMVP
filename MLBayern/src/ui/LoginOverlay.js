export class LoginOverlay {
  constructor(parent, { onSubmit, initialUsername = '' }) {
    this.onSubmit = onSubmit;

    this.el = document.createElement('div');
    this.el.className = 'login-overlay';
    this.el.innerHTML = `
      <div class="login-card">
        <h2>Join to Participate</h2>
        <p>Choose a username to join the lobby.</p>
        <label for="login-username">Username</label>
        <input id="login-username" type="text" placeholder="e.g. Ada" maxlength="24" />
        <button type="button">Enter Lobby</button>
        <p class="login-error" aria-live="polite"></p>
      </div>
    `;

    parent.appendChild(this.el);

    this.usernameInput = this.el.querySelector('#login-username');
    this.errorEl = this.el.querySelector('.login-error');
    this.button = this.el.querySelector('button');

    this.usernameInput.value = initialUsername;

    this.button.addEventListener('click', () => this.#submit());
    this.usernameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this.#submit();
    });
  }

  #submit() {
    const username = this.usernameInput.value.trim();

    if (!this.#isValidUsername(username)) {
      this.errorEl.textContent = 'Username must be 2-24 characters.';
      return;
    }

    this.errorEl.textContent = '';
    this.onSubmit({ username });
  }

  #isValidUsername(username) {
    return username.length >= 2 && username.length <= 24;
  }

  hide() {
    this.el.classList.add('hidden');
  }

  dispose() {
    this.el.remove();
  }
}
