import { AFTER, BEFORE, scrubState, stateAt, totalDuration, type RenderState, type Timing } from "./timeline";

export type Side = "before" | "after";
/** Resting on a side (and editable), held somewhere between, or moving. */
export type Mode = Side | "scrub" | "play";

/**
 * Owns the clock. It lives outside React because it changes sixty times a
 * second: canvases listen to `onFrame`, components only hear about `mode`.
 */
export class Player {
  private timing: Timing = { hold: 1, morph: 1, loopBack: false };
  private current: Mode = "before";
  private time = 0;
  private scrubbed = 0;
  private last = 0;
  private raf = 0;
  private frameListeners = new Set<(state: RenderState) => void>();
  private modeListeners = new Set<() => void>();

  get mode() {
    return this.current;
  }

  get state(): RenderState {
    if (this.current === "before") return BEFORE;
    if (this.current === "after") return AFTER;
    if (this.current === "scrub") return scrubState(this.scrubbed);
    return stateAt(this.time, this.timing);
  }

  /** Whichever side is closer to what's on screen. */
  get nearestSide(): Side {
    return this.state.p < 0.5 ? "before" : "after";
  }

  setTiming(timing: Timing) {
    // Keep the same moment on screen when the lengths change mid-play.
    const ratio = totalDuration(timing) / totalDuration(this.timing);
    this.time *= ratio;
    this.timing = timing;
  }

  play({ fromStart = false } = {}) {
    if (this.current === "play" && !fromStart) return;
    this.time =
      fromStart || this.current !== "scrub"
        ? 0
        : this.timing.hold + this.scrubbed * this.timing.morph;
    // Starting from rest, skip most of the opening pause: the click was the cue.
    if (!fromStart && this.current !== "scrub") this.time = this.timing.hold * 0.4;
    this.last = 0;
    this.setMode("play");
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.tick);
  }

  pause() {
    if (this.current !== "play") return;
    const { p } = this.state;
    if (p === 0) this.goTo("before");
    else if (p === 1) this.goTo("after");
    else this.scrub(p);
  }

  toggle() {
    if (this.current === "play") this.pause();
    else this.play();
  }

  goTo(side: Side) {
    cancelAnimationFrame(this.raf);
    this.setMode(side);
    this.emit();
  }

  scrub(p: number) {
    if (p <= 0) return this.goTo("before");
    if (p >= 1) return this.goTo("after");
    cancelAnimationFrame(this.raf);
    this.scrubbed = p;
    this.setMode("scrub");
    this.emit();
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  /** Redraw without moving, for when the scene itself changed. */
  emit = () => {
    const { state } = this;
    for (const listener of this.frameListeners) listener(state);
  };

  onFrame(listener: (state: RenderState) => void) {
    this.frameListeners.add(listener);
    return () => void this.frameListeners.delete(listener);
  }

  subscribe = (listener: () => void) => {
    this.modeListeners.add(listener);
    return () => void this.modeListeners.delete(listener);
  };

  getMode = () => this.current;

  private setMode(mode: Mode) {
    if (mode === this.current) return;
    this.current = mode;
    for (const listener of this.modeListeners) listener();
  }

  private tick = (now: number) => {
    // Cap the step so coming back to a sleeping tab doesn't skip ahead.
    const step = this.last ? Math.min((now - this.last) / 1000, 0.1) : 0;
    this.last = now;
    this.time = (this.time + step) % totalDuration(this.timing);
    this.emit();
    this.raf = requestAnimationFrame(this.tick);
  };
}
