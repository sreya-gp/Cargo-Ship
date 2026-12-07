import { GameEngine } from './js/engine.js';

window.addEventListener('DOMContentLoaded', async () => {
  const game = new GameEngine();
  await game.init();
  window.__CARGOSHIP_G0269__ = game;
});
