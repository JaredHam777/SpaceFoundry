/** Keyboard state, normalized to a simple input intent. */
export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed this frame

    addEventListener("keydown", (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
      }
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => this.keys.clear());
  }

  down(code) { return this.keys.has(code); }

  /** True only on the frame a key was first pressed. */
  justPressed(code) { return this.pressed.has(code); }

  endFrame() { this.pressed.clear(); }

  get intent() {
    const k = this.keys;
    return {
      forward: (k.has("KeyW") ? 1 : 0) - (k.has("KeyS") ? 1 : 0),
      strafe: (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0),
      up: (k.has("Space") ? 1 : 0) - (k.has("ControlLeft") ? 1 : 0),
      roll: (k.has("KeyE") ? 1 : 0) - (k.has("KeyQ") ? 1 : 0),
      pitch: (k.has("ArrowUp") ? 1 : 0) - (k.has("ArrowDown") ? 1 : 0),
      yaw: (k.has("ArrowLeft") ? 1 : 0) - (k.has("ArrowRight") ? 1 : 0),
    };
  }
}

