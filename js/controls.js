/**
 * Manages keyboard and responsive touch input with edge-triggered action support.
 */
export class InputManager {
  constructor(touchRoot = null) {
    this.keysDown = new Set();
    this.justPressedKeys = new Set();
    this.touchActions = new Set();
    this.justPressedTouch = new Set();
    this.touchRoot = touchRoot;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._handleBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    if (this.touchRoot) {
      this._bindTouchButtons(this.touchRoot);
    }
  }

  _handleKeyDown(event) {
    const code = event.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      event.preventDefault();
    }
    if (!this.keysDown.has(code)) {
      this.justPressedKeys.add(code);
    }
    this.keysDown.add(code);
  }

  _handleKeyUp(event) {
    this.keysDown.delete(event.code);
  }

  _handleBlur() {
    this.keysDown.clear();
    this.justPressedKeys.clear();
    this.touchActions.clear();
    this.justPressedTouch.clear();
  }

  _bindTouchButtons(root) {
    const buttons = root.querySelectorAll('[data-action]');
    buttons.forEach((btn) => {
      const action = btn.dataset.action;

      const press = (e) => {
        e.preventDefault();
        if (!this.touchActions.has(action)) {
          this.justPressedTouch.add(action);
        }
        this.touchActions.add(action);
        btn.classList.add('active');
      };

      const release = (e) => {
        e.preventDefault();
        this.touchActions.delete(action);
        btn.classList.remove('active');
      };

      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });
  }

  isKeyDown(code) {
    return this.keysDown.has(code);
  }

  wasKeyJustPressed(code) {
    return this.justPressedKeys.has(code);
  }

  isTouchDevice() {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }

  /**
   * Returns normalized ship navigation inputs for the current frame.
   */
  getShipControls() {
    const ahead =
      this.isKeyDown('KeyW') ||
      this.isKeyDown('ArrowUp') ||
      this.touchActions.has('up');
    const astern =
      this.isKeyDown('KeyS') ||
      this.isKeyDown('ArrowDown') ||
      this.touchActions.has('down');
    const port =
      this.isKeyDown('KeyA') ||
      this.isKeyDown('ArrowLeft') ||
      this.touchActions.has('left');
    const starboard =
      this.isKeyDown('KeyD') ||
      this.isKeyDown('ArrowRight') ||
      this.touchActions.has('right');

    const brake = this.isKeyDown('Space') || this.touchActions.has('horn');
    const hornPressed =
      this.wasKeyJustPressed('Space') ||
      this.wasKeyJustPressed('KeyH') ||
      this.justPressedTouch.has('horn');

    return {
      throttleInput: (ahead ? 1 : 0) - (astern ? 1 : 0),
      steerInput: (starboard ? 1 : 0) - (port ? 1 : 0),
      brake,
      hornPressed,
    };
  }

  endFrame() {
    this.justPressedKeys.clear();
    this.justPressedTouch.clear();
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
