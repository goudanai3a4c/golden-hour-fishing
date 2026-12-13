// Keyboard + mouse input for Golden Hour Fishing.
// held is a level (Space or mouse button down). A press is latched the
// moment it happens and stays latched until the world consumes it — the
// main loop only clears it when a fixed step reports it used, so a fast
// frame that runs no step can never swallow a press.
export class Input {
  constructor() {
    this.held = false;
    this.spaceHeld = false;
    this.mouseHeld = false;
    this.pressPending = false;
    this.pressAt = 0;
    this.actions = [];
    this.onFirstGesture = null;
  }

  attach(target) {
    target.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          this.spaceHeld = true;
          this.updateHeld();
          this.latchPress();
        }
        this.gesture();
      } else if (e.code === 'Enter') {
        if (!e.repeat) this.actions.push('enter');
        this.gesture();
      } else if (e.code === 'KeyB') {
        if (!e.repeat) this.actions.push('b');
      } else if (e.code === 'KeyP') {
        if (!e.repeat) this.actions.push('p');
      } else if (e.code === 'KeyR') {
        if (!e.repeat) this.actions.push('r');
      } else if (e.code === 'KeyM') {
        if (!e.repeat) this.actions.push('m');
      } else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
        if (!e.repeat) this.actions.push(e.code.slice(-1));
      }
    });
    target.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        this.spaceHeld = false;
        this.updateHeld();
      }
    });
    target.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouseHeld = true;
        this.updateHeld();
        this.latchPress();
        this.gesture();
      }
    });
    target.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.mouseHeld = false;
        this.updateHeld();
      }
    });
    target.addEventListener('blur', () => {
      this.spaceHeld = false;
      this.mouseHeld = false;
      this.updateHeld();
    });
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  gesture() {
    if (this.onFirstGesture) {
      const fn = this.onFirstGesture;
      this.onFirstGesture = null;
      fn();
    }
  }

  updateHeld() {
    this.held = this.spaceHeld || this.mouseHeld;
  }

  latchPress() {
    this.pressPending = true;
    this.pressAt = performance.now();
  }

  clearPress() {
    this.pressPending = false;
  }

  // A press that no step has used for a while is stale (a tap during a
  // fight must not dismiss the catch card that comes after it).
  clearStalePress(nowMs, maxAgeMs) {
    if (this.pressPending && nowMs - this.pressAt > maxAgeMs) this.pressPending = false;
  }
}
