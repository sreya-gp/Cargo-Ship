import { GameEngine } from './js/engine.js';

window.addEventListener('DOMContentLoaded', () => {
  const engine = new GameEngine();
  engine.init();
  window.__G0269__ = engine;
});
