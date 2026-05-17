import cors from "@fastify/cors";
import Fastify from "fastify";
import { z } from "zod";
import { handleChat } from "./agent.js";
import { env } from "./env.js";

const app = Fastify({
  logger: true
});

await app.register(cors, {
  origin: true
});

app.get("/health", async () => ({
  ok: true,
  service: "insurancewise-agent-server"
}));

app.post("/chat", async (request, reply) => {
  const body = z.object({ message: z.string().min(1) }).safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: "message is required" });
  }

  return handleChat(body.data.message);
});

await app.listen({
  port: env.port,
  host: "0.0.0.0"
});
