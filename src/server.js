import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SwarmCoordinator } from "./swarmCoordinator.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_HTML = path.join(__dirname, "..", "public", "index.html");
const PORT = Number(process.env.PORT || 3456);

const swarm = new SwarmCoordinator("irys-swarm-01");
const sseClients = new Set();

swarm.store.subscribe((snapshot) => {
  const payload = `data: ${JSON.stringify(snapshot)}\n\n`;
  for (const res of sseClients) res.write(payload);
});

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    fs.createReadStream(PUBLIC_HTML).pipe(res);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/state") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      swarmId: swarm.store.swarmId,
      version: swarm.store.version,
      state: swarm.store.state,
      chain: swarm.store.verifyChain(),
      irysPayload: swarm.store.toIrysPayload(),
    }));
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/snapshots") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ snapshots: swarm.store.snapshots, chain: swarm.store.verifyChain() }));
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(`data: ${JSON.stringify(swarm.store.snapshots.at(-1))}\n\n`);
    sseClients.add(res);
    req.on("close", () => sseClients.delete(res));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/run") {
    let body = "";
    for await (const chunk of req) body += chunk;
    try {
      const { goal } = JSON.parse(body || "{}");
      const result = await swarm.runTask(goal || "Coordinate decentralized AI task", { stepDelayMs: 250 });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`Irys Stateful Swarms dashboard running at http://localhost:${PORT}`);
});
