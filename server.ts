// Node.js server: serves the Next.js site and the WebSocket endpoints: /ws for online play, /chat-ws for chat.
//   npm run dev   -> node server.ts --dev
//   npm start     -> node server.ts        (run `npm run build` first)
import { createServer } from "node:http";
import next from "next";
import { attachRealtime } from "./server/realtime.ts";
import { attachChat } from "./server/chat.ts";

const dev = process.argv.includes("--dev");
(process.env as Record<string, string>).NODE_ENV = dev ? "development" : "production";

const port = Number(process.env.PORT) || 3000;
const hostname = process.env.HOST || "0.0.0.0";

const app = next({ dev, port });
const handle = app.getRequestHandler();

await app.prepare();

const server = createServer((req, res) => {
  handle(req, res);
});
attachRealtime(server);
attachChat(server); // after attachRealtime: it extends the admin kick hook

server.listen(port, hostname, () => {
  console.log(`> Stackfall ready at http://localhost:${port} (${dev ? "development" : "production"})`);
});
