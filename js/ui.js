/**
 * Manages DOM HUD, overlays, sector cards, compass, and responsive touch controls.
 */
export class UIManager {
  constructor() {
    this.hud = document.getElementById('hud');
    this.compass = document.getElementById('hud-compass');
    this.compassNeedle = document.getElementById('compass-needle');
    this.compassDistance = document.getElementById('compass-distance');
    this.debugBadge = document.getElementById('debug-badge');
    this.toastBanner = document.getElementById('toast-banner');
    this.touchControls = document.getElementById('touch-controls');

    this.hullText = document.getElementById('hud-hull-text');
    this.hullBar = document.getElementById('hud-hull-bar');
    this.speedText = document.getElementById('hud-speed-text');
    this.throttleBar = document.getElementById('hud-throttle-bar');
    this.sectorName = document.getElementById('hud-sector-name');
    this.objectiveText = document.getElementById('hud-objective');
    this.cargoText = document.getElementById('hud-cargo');
    this.timeText = document.getElementById('hud-time');
    this.scoreText = document.getElementById('hud-score');

    this.overlays = {
      MENU: document.getElementById('overlay-menu'),
      PAUSED: document.getElementById('overlay-pause'),
      LEVEL_COMPLETE: document.getElementById('overlay-level-complete'),
      GAME_OVER: document.getElementById('overlay-gameover'),
      VICTORY: document.getElementById('overlay-victory'),
    };

    this.sectorCardsRoot = document.getElementById('sector-cards');
    this.completeStars = document.getElementById('complete-stars');
    this.completeStats = document.getElementById('complete-stats');
    this.gameoverReason = document.getElementById('gameover-reason');
    this.gameoverStats = document.getElementById('gameover-stats');
    this.victoryStats = document.getElementById('victory-stats');

    this.btnMute = document.getElementById('btn-mute');
    this.btnMenuMute = document.getElementById('btn-menu-mute');
    this._toastTimer = null;
  }

  bindActions(handlers) {
    document.getElementById('btn-start').addEventListener('click', handlers.onStart);
    document.getElementById('btn-pause').addEventListener('click', handlers.onTogglePause);
    document.getElementById('btn-resume').addEventListener('click', handlers.onTogglePause);
    document.getElementById('btn-restart-pause').addEventListener('click', handlers.onRestart);
    document.getElementById('btn-quit-menu').addEventListener('click', handlers.onMainMenu);
    document.getElementById('btn-next-level').addEventListener('click', handlers.onNextLevel);
    document.getElementById('btn-replay-level').addEventListener('click', handlers.onRestart);
    document.getElementById('btn-retry').addEventListener('click', handlers.onRestart);
    document.getElementById('btn-gameover-menu').addEventListener('click', handlers.onMainMenu);
    document.getElementById('btn-play-again').addEventListener('click', handlers.onNewCampaign);
    document.getElementById('btn-victory-menu').addEventListener('click', handlers.onMainMenu);

    this.btnMute.addEventListener('click', handlers.onToggleMute);
    this.btnMenuMute.addEventListener('click', handlers.onToggleMute);
  }

  renderSectorSelector(sectors, selectedIndex, onSelect) {
    this.sectorCardsRoot.innerHTML = '';
    sectors.forEach((sector, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `sector-card${index === selectedIndex ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="sector-card-title">${sector.code}: ${sector.name}</div>
        <div class="sector-card-meta">${sector.difficulty} · ${sector.description}</div>
      `;
      card.addEventListener('click', () => {
        onSelect(index);
        this.renderSectorSelector(sectors, index, onSelect);
      });
      this.sectorCardsRoot.appendChild(card);
    });
  }

  setState(state, showTouch) {
    const playingOrPaused = state === 'PLAYING' || state === 'PAUSED';
    this.hud.classList.toggle('hidden', !playingOrPaused);
    this.compass.classList.toggle('hidden', state !== 'PLAYING');
    this.touchControls.classList.toggle('hidden', !(state === 'PLAYING' && showTouch));

    Object.entries(this.overlays).forEach(([key, el]) => {
      if (el) {
        el.classList.toggle('hidden', key !== state);
      }
    });
  }

  updateMuteState(muted) {
    this.btnMute.textContent = muted ? '🔇' : '🔊';
    this.btnMenuMute.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
  }

  updateHUD(data) {
    const hullPct = Math.max(0, Math.round(data.hull));
    this.hullText.textContent = `${hullPct}%`;
    this.hullBar.style.width = `${hullPct}%`;
    this.hullBar.classList.toggle('warning', hullPct <= 55 && hullPct > 25);
    this.hullBar.classList.toggle('critical', hullPct <= 25);

    const knots = (data.speed * 0.085).toFixed(1);
    this.speedText.textContent = `${knots} kts`;
    this.throttleBar.style.width = `${Math.round(Math.abs(data.throttle) * 100)}%`;

    this.sectorName.textContent = `${data.sectorCode} · ${data.sectorName.toUpperCase()}`;
    this.objectiveText.textContent = data.objective;
    this.cargoText.textContent = `${data.cargoCollected} / ${data.cargoTotal}`;
    this.timeText.textContent = this._formatTime(data.elapsedTime);
    this.scoreText.textContent = String(data.score);

    // Compass bearing toward next active objective
    if (data.compassTarget) {
      const deg = (data.compassTarget.angle * 180) / Math.PI + 90;
      this.compassNeedle.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      this.compassDistance.textContent = `${Math.round(data.compassTarget.distance)} m`;
    }
  }

  setDebugVisible(visible) {
    this.debugBadge.classList.toggle('hidden', !visible);
  }

  updateDebug(fps, entityCount, speed) {
    this.debugBadge.textContent = `${fps} FPS · ENT ${entityCount} · ${Math.round(speed)} px/s`;
  }

  showToast(message, durationMs = 2200) {
    this.toastBanner.textContent = message;
    this.toastBanner.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.toastBanner.classList.add('hidden');
    }, durationMs);
  }

  showLevelComplete(summary) {
    this.completeStars.textContent = '★'.repeat(summary.stars) + '☆'.repeat(3 - summary.stars);
    this.completeStats.innerHTML = this._buildStatsHTML([
      ['TRANSIT TIME', this._formatTime(summary.elapsedTime)],
      ['HULL REMAINING', `${Math.round(summary.hull)}%`],
      ['SECTOR BONUS', `+${summary.sectorBonus}`],
      ['TOTAL SCORE', `${summary.totalScore}`],
    ]);
  }

  showGameOver(reason, summary) {
    this.gameoverReason.textContent = reason;
    this.gameoverStats.innerHTML = this._buildStatsHTML([
      ['SECTOR', summary.sectorName],
      ['CARGO LOADED', `${summary.cargoCollected} / ${summary.cargoTotal}`],
      ['TRANSIT TIME', this._formatTime(summary.elapsedTime)],
      ['SCORE', `${summary.totalScore}`],
    ]);
  }

  showVictory(summary) {
    this.victoryStats.innerHTML = this._buildStatsHTML([
      ['CAMPAIGN SCORE', `${summary.totalScore}`],
      ['SECTORS CLEARED', `${summary.sectorsCleared}`],
    ]);
  }

  _buildStatsHTML(rows) {
    return rows
      .map(
        ([label, val]) => `
        <div class="stat-box">
          <span class="stat-box-label">${label}</span>
          <span class="stat-box-value">${val}</span>
        </div>`
      )
      .join('');
  }

  _formatTime(seconds) {
    const whole = Math.max(0, Math.floor(seconds));
    const mins = String(Math.floor(whole / 60)).padStart(2, '0');
    const secs = String(whole % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }
}
