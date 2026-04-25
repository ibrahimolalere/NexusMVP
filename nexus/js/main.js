import { App } from './App.js';

const appRoot  = document.getElementById('app');
const uiRoot   = document.getElementById('ui-root');
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');

const app = new App(appRoot, uiRoot);

startBtn.addEventListener('click', () => {
  startScreen.classList.add('hidden');
  // Remove from DOM after fade
  setTimeout(() => startScreen.remove(), 650);
  app.start();
});
