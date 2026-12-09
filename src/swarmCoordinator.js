import { SharedStateStore } from "./stateStore.js";

const DEFAULT_AGENTS = [
  { id: "planner", role: "Task Planner", capability: "Decomposes goal into verifiable milestones" },
  { id: "researcher", role: "Context Researcher", capability: "Gathers constraints & prior state" },
  { id: "builder", role: "Artifact Builder", capability: "Synthesizes solution & code artifacts" },
  { id: "verifier", role: "State Verifier", capability: "Audits outputs & signs state hash" },
];

/**
 * Coordinates autonomous multi-agent execution over a shared verifiable state store.
 */
export class SwarmCoordinator {
  constructor(swarmId = "irys-swarm-01") {
    this.store = new SharedStateStore(swarmId);
    this.store.commit("system", "INIT_SWARM", (s) => {
      for (const a of DEFAULT_AGENTS) {
        s.agents[a.id] = { ...a, status: "idle", lastNote: "Ready" };
      }
    });
  }

  /** Execute a full multi-agent pipeline for a given goal. */
  async runTask(goal, { stepDelayMs = 120 } = {}) {
    if (!goal || !goal.trim()) throw new Error("Goal is required");
    const wait = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

    this.store.commit("system", "SET_GOAL", (s) => {
      s.goal = goal.trim();
      s.status = "running";
      s.artifacts = [];
      s.handoffs = [];
    });

    // 1. Planner
    this.store.commit("planner", "PLAN_START", (s) => {
      s.agents.planner.status = "working";
      s.agents.planner.lastNote = `Decomposing: ${goal.slice(0, 48)}`;
    });
    await wait(stepDelayMs);
    this.store.commit("planner", "PLAN_COMPLETE", (s) => {
      s.agents.planner.status = "done";
      s.agents.planner.lastNote = "3 milestones created";
      s.artifacts.push({ by: "planner", type: "plan", summary: `Milestones for "${goal}"` });
      s.handoffs.push({ from: "planner", to: "researcher", note: "Plan ready for research" });
    });

    // 2. Researcher
    this.store.commit("researcher", "RESEARCH_START", (s) => {
      s.agents.researcher.status = "working";
      s.agents.researcher.lastNote = "Querying shared state & constraints";
    });
    await wait(stepDelayMs);
    this.store.commit("researcher", "RESEARCH_COMPLETE", (s) => {
      s.agents.researcher.status = "done";
      s.agents.researcher.lastNote = "Context & schema validated";
      s.artifacts.push({ by: "researcher", type: "context", summary: "Irys-compatible schema verified" });
      s.handoffs.push({ from: "researcher", to: "builder", note: "Context attached to shared state" });
    });

    // 3. Builder
    this.store.commit("builder", "BUILD_START", (s) => {
      s.agents.builder.status = "working";
      s.agents.builder.lastNote = "Synthesizing output artifact";
    });
    await wait(stepDelayMs);
    this.store.commit("builder", "BUILD_COMPLETE", (s) => {
      s.agents.builder.status = "done";
      s.agents.builder.lastNote = "Artifact committed to state";
      s.artifacts.push({ by: "builder", type: "build", summary: `Executable output for "${goal}"` });
      s.handoffs.push({ from: "builder", to: "verifier", note: "Ready for cryptographic verification" });
    });

    // 4. Verifier
    this.store.commit("verifier", "VERIFY_START", (s) => {
      s.agents.verifier.status = "working";
      s.agents.verifier.lastNote = "Auditing hash chain & artifacts";
    });
    await wait(stepDelayMs);
    const chainCheck = this.store.verifyChain();
    const finalSnap = this.store.commit("verifier", "VERIFY_COMPLETE", (s) => {
      s.agents.verifier.status = "done";
      s.agents.verifier.lastNote = `Chain valid (${chainCheck.length} blocks)`;
      s.status = "completed";
    });

    return {
      goal: this.store.state.goal,
      version: finalSnap.version,
      stateHash: finalSnap.stateHash,
      chain: this.store.verifyChain(),
      irysPayload: this.store.toIrysPayload(finalSnap.version),
    };
  }
}
