import { App } from './App.js';
import './styles.css';

const root = document.getElementById('app');
const app = new App(root);
app.start();

window.addEventListener('beforeunload', () => {
  app.dispose();
});
