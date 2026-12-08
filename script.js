import { GameEngine } from './js/engine.js';
import { GameState, LEVEL_CONFIGS } from './js/config.js';

window.addEventListener('DOMContentLoaded', () => {
  const engine = new GameEngine();
  engine.init();
  window.__G0269__ = engine;

  const introOverlay = document.getElementById('intro-overlay');
  const mainMenu = document.getElementById('main-menu-overlay');
  const levelSelect = document.getElementById('level-select-overlay');
  const settingsOverlay = document.getElementById('settings-overlay');
  const levelGrid = document.getElementById('level-select-grid');

  // Keep HUD hidden behind intro & main menu while ocean/ship animate live at 60 FPS
  const setHUDVisible = (visible) => {
    engine.hudHidden = !visible;
    engine.hudBar.classList.toggle('hidden', !visible);
    engine.hudFooter.classList.toggle('hidden', !visible);
    engine.cargoStagingBar?.classList.toggle('hidden', !visible);
    engine.missionBanner?.classList.toggle('hidden', !visible);
    const showTouch = (engine.input.isTouchCapable() || engine.forceTouchBar) && visible;
    engine.touchBar.classList.toggle('hidden', !showTouch);
  };

  setHUDVisible(false);
  engine.state = GameState.PAUSED;

  const showMainMenu = () => {
    introOverlay?.classList.add('fade-out');
    setTimeout(() => introOverlay?.classList.add('hidden'), 750);
    mainMenu?.classList.remove('hidden');
  };

  // Auto-transition from animated intro to Main Menu (or skip on click/key)
  const introTimer = setTimeout(showMainMenu, 2100);
  introOverlay?.addEventListener('pointerdown', () => {
    clearTimeout(introTimer);
    showMainMenu();
  });

  const launchLevel = (levelId) => {
    mainMenu?.classList.add('hidden');
    levelSelect?.classList.add('hidden');
    settingsOverlay?.classList.add('hidden');
    setHUDVisible(true);
    engine.startLevel(levelId, levelId === 1);
  };

  document.getElementById('menu-btn-play')?.addEventListener('click', () => {
    launchLevel(engine.missions.currentLevel || 1);
  });

  document.getElementById('menu-btn-levels')?.addEventListener('click', () => {
    mainMenu?.classList.add('hidden');
    renderLevelCards();
    levelSelect?.classList.remove('hidden');
  });

  document.getElementById('btn-levels-back')?.addEventListener('click', () => {
    levelSelect?.classList.add('hidden');
    mainMenu?.classList.remove('hidden');
  });

  document.getElementById('menu-btn-settings')?.addEventListener('click', () => {
    mainMenu?.classList.add('hidden');
    settingsOverlay?.classList.remove('hidden');
  });

  document.getElementById('btn-settings-back')?.addEventListener('click', () => {
    const soundOn = document.getElementById('set-sound').checked;
    const touchOn = document.getElementById('set-touch').checked;
    const fpsOn = document.getElementById('set-fps').checked;

    engine.sound.setMuted(!soundOn);
    engine.btnSound.textContent = soundOn ? 'SOUND: ON' : 'SOUND: OFF';
    engine.btnSound.classList.toggle('active', soundOn);

    engine.forceTouchBar = touchOn;
    engine.btnTouchToggle.classList.toggle('active', touchOn);

    engine.showTelemetry = fpsOn;
    engine.telemetryPanel.classList.toggle('hidden', !fpsOn);
    engine.btnTelemetry.classList.toggle('active', fpsOn);

    settingsOverlay?.classList.add('hidden');
    mainMenu?.classList.remove('hidden');
  });

  function renderLevelCards() {
    if (!levelGrid) return;
    levelGrid.innerHTML = '';
    Object.keys(LEVEL_CONFIGS).map(Number).sort((a, b) => a - b).forEach((id) => {
      const cfg = LEVEL_CONFIGS[id];
      const unlocked = engine.missions.unlockedLevel >= id;
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'level-tile';
      tile.disabled = !unlocked;
      tile.innerHTML = `
        <div class="level-tile-num">LEVEL ${id} ${unlocked ? '· UNLOCKED' : '· 🔒 LOCKED'}</div>
        <div class="level-tile-name">${cfg.name}</div>
        <div class="level-tile-meta">${cfg.subtitle}</div>
      `;
      tile.addEventListener('click', () => launchLevel(id));
      levelGrid.appendChild(tile);
    });
  }
});
