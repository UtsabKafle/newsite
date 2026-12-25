const DEFAULTS = Object.freeze({
  springStrength: 0.19,
  returnStrength: 0.24,
  damping: 0.72,
  maxStretch: 150,
  maxVelocity: 72,
  settleDistance: 0.45,
  settleVelocity: 0.22
});

/**
 * Lightweight transient displacement physics for graph-connected blocks.
 * It owns no document state: all values are temporary visual offsets only.
 */
export class BlockPhysicsSimulation {
  constructor(entries, sourceIds, options = {}) {
    this.options = { ...DEFAULTS, ...options };
    this.sourceIds = new Set(sourceIds ?? []);
    this.entries = new Map();
    this.order = [];
    for (const entry of entries ?? []) {
      if (!entry?.id || this.entries.has(entry.id)) continue;
      const state = {
        id: entry.id,
        driverId: entry.driverId ?? null,
        relation: entry.relation ?? "source",
        key: entry.key ?? null,
        distance: Number.isFinite(entry.distance) ? entry.distance : 0,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        targetX: 0,
        targetY: 0
      };
      this.entries.set(state.id, state);
      this.order.push(state.id);
    }
    for (const id of this.sourceIds) {
      const state = this.entries.get(id);
      if (state) state.driverId = null;
    }
  }

  setSourceTarget(x, y) {
    for (const id of this.sourceIds) {
      const state = this.entries.get(id);
      if (!state) continue;
      state.targetX = finite(x);
      state.targetY = finite(y);
    }
  }

  releaseToStructure() {
    for (const id of this.sourceIds) {
      const state = this.entries.get(id);
      if (!state) continue;
      state.targetX = 0;
      state.targetY = 0;
    }
  }

  step(deltaMs = 16.67, { pinSources = true } = {}) {
    const frame = clamp(finite(deltaMs) / 16.67, 0.2, 2.2);
    const damping = Math.pow(this.options.damping, frame);

    for (const id of this.order) {
      const state = this.entries.get(id);
      if (!state) continue;
      const isSource = this.sourceIds.has(id);
      if (isSource && pinSources) {
        state.vx = (state.targetX - state.x) / Math.max(frame, 0.2);
        state.vy = (state.targetY - state.y) / Math.max(frame, 0.2);
        state.x = state.targetX;
        state.y = state.targetY;
        continue;
      }

      const driver = state.driverId ? this.entries.get(state.driverId) : null;
      const targetX = driver ? driver.x : state.targetX;
      const targetY = driver ? driver.y : state.targetY;
      const strength = isSource ? this.options.returnStrength : this.options.springStrength;
      state.vx = clamp((state.vx + (targetX - state.x) * strength * frame) * damping, -this.options.maxVelocity, this.options.maxVelocity);
      state.vy = clamp((state.vy + (targetY - state.y) * strength * frame) * damping, -this.options.maxVelocity, this.options.maxVelocity);
      state.x += state.vx * frame;
      state.y += state.vy * frame;

      if (driver) constrainStretch(state, driver, this.options.maxStretch);
    }

    return this.snapshot();
  }

  snapshot() {
    const result = new Map();
    for (const [id, state] of this.entries) result.set(id, { x: state.x, y: state.y, vx: state.vx, vy: state.vy });
    return result;
  }

  isSettled() {
    for (const state of this.entries.values()) {
      if (Math.hypot(state.x, state.y) > this.options.settleDistance) return false;
      if (Math.hypot(state.vx, state.vy) > this.options.settleVelocity) return false;
    }
    return true;
  }
}

function constrainStretch(state, driver, maxStretch) {
  const dx = state.x - driver.x;
  const dy = state.y - driver.y;
  const distance = Math.hypot(dx, dy);
  if (!(distance > maxStretch) || !distance) return;
  const scale = maxStretch / distance;
  state.x = driver.x + dx * scale;
  state.y = driver.y + dy * scale;
  state.vx *= 0.45;
  state.vy *= 0.45;
}

function finite(value) {
  return Number.isFinite(value) ? value : 0;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
