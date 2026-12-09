import test from "node:test";
import assert from "node:assert/strict";
import { SharedStateStore } from "../src/stateStore.js";
import { SwarmCoordinator } from "../src/swarmCoordinator.js";

test("SharedStateStore maintains valid SHA-256 hash chain and detects tampering", () => {
  const store = new SharedStateStore("test-swarm");
  store.commit("agent-a", "STEP_1", (s) => { s.status = "running"; });
  store.commit("agent-b", "STEP_2", (s) => { s.artifacts.push({ id: 1 }); });

  const check1 = store.verifyChain();
  assert.equal(check1.valid, true);
  assert.equal(check1.length, 2);

  // Tamper with snapshot 1
  store.snapshots[0].state.status = "hacked";
  const check2 = store.verifyChain();
  assert.equal(check2.valid, false);
  assert.equal(check2.brokenAt, 1);
});

test("SwarmCoordinator runs 4-agent pipeline and exports Irys-ready payload", async () => {
  const swarm = new SwarmCoordinator("irys-test");
  const result = await swarm.runTask("Verify Irys datachain state", { stepDelayMs: 0 });

  assert.equal(result.chain.valid, true);
  assert.equal(swarm.store.state.status, "completed");
  assert.equal(swarm.store.state.artifacts.length, 3);
  assert.equal(swarm.store.state.handoffs.length, 3);
  assert.ok(result.irysPayload.tags.some((t) => t.name === "State-Hash" && t.value === result.stateHash));
});
