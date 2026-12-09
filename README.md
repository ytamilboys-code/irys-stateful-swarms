# Irys Stateful Swarms

Open-source multi-agent coordination framework with **cryptographically chained shared state snapshots** and **Irys-ready datachain payloads** — built for **IRYS Presents Prove & Build (Challenge 02)**.

## Architecture
- **`SharedStateStore` (`src/stateStore.js`)**: Immutable state log where every agent mutation produces a SHA-256 chained snapshot (`prevHash -> stateHash`) and exports Irys-tagged payloads (`toIrysPayload()`).
- **`SwarmCoordinator` (`src/swarmCoordinator.js`)**: Coordinates 4 autonomous roles (`Planner`, `Researcher`, `Builder`, `Verifier`) with deterministic handoffs and full hash-chain auditing.
- **Live Dashboard (`src/server.js` + `public/index.html`)**: Real-time SSE web UI to trigger swarm runs, inspect agent states, and verify state hashes.

## Quick Start
```bash
pnpm test
pnpm start
# Open http://localhost:3456
```
