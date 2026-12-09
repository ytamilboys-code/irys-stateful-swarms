import crypto from "node:crypto";

/**
 * Immutable Shared State Store with chained SHA-256 state hashes
 * and Irys-compatible verifiable snapshot payloads.
 */
export class SharedStateStore {
  constructor(swarmId = "swarm-alpha") {
    this.swarmId = swarmId;
    this.version = 0;
    this.state = {
      goal: null,
      status: "idle",
      agents: {},
      artifacts: [],
      handoffs: [],
    };
    this.snapshots = [];
    this.listeners = new Set();
  }

  /** Compute deterministic SHA-256 hash of state + prevHash. */
  static computeHash(payload, prevHash) {
    const canonical = JSON.stringify({ prevHash, payload });
    return crypto.createHash("sha256").update(canonical).digest("hex");
  }

  /** Commit a state mutation and append a verifiable snapshot. */
  commit(actor, action, mutator) {
    const nextState = structuredClone(this.state);
    mutator(nextState);
    this.version += 1;
    const prevHash = this.snapshots.length
      ? this.snapshots[this.snapshots.length - 1].stateHash
      : "0".repeat(64);
    const timestamp = new Date().toISOString();
    const record = {
      version: this.version,
      swarmId: this.swarmId,
      actor,
      action,
      timestamp,
      prevHash,
      state: nextState,
    };
    const stateHash = SharedStateStore.computeHash(record, prevHash);
    const snapshot = { ...record, stateHash };
    this.state = nextState;
    this.snapshots.push(snapshot);
    for (const fn of this.listeners) fn(snapshot);
    return snapshot;
  }

  /** Export snapshot in Irys-ready datachain tag/payload format. */
  toIrysPayload(version = this.version) {
    const snap = this.snapshots.find((s) => s.version === version);
    if (!snap) return null;
    return {
      data: JSON.stringify(snap),
      tags: [
        { name: "App-Name", value: "Irys-Stateful-Swarms" },
        { name: "Swarm-ID", value: this.swarmId },
        { name: "State-Version", value: String(snap.version) },
        { name: "State-Hash", value: snap.stateHash },
        { name: "Prev-Hash", value: snap.prevHash },
        { name: "Actor", value: snap.actor },
      ],
    };
  }

  /** Verify full hash chain integrity from genesis to latest snapshot. */
  verifyChain() {
    let expectedPrev = "0".repeat(64);
    for (const snap of this.snapshots) {
      if (snap.prevHash !== expectedPrev) return { valid: false, brokenAt: snap.version };
      const { stateHash, ...rest } = snap;
      const recomputed = SharedStateStore.computeHash(rest, snap.prevHash);
      if (recomputed !== stateHash) return { valid: false, brokenAt: snap.version };
      expectedPrev = stateHash;
    }
    return { valid: true, length: this.snapshots.length, headHash: expectedPrev };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
