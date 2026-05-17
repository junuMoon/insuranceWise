import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..", "..");
const envPath = join(root, ".env");

if (existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else {
  dotenv.config();
}

export const repoRoot = root;

export const env = {
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY,
  dataSource: process.env.AGENT_DATA_SOURCE ?? "auto",
  alibabaApiKey: process.env.ALIBABA_CLOUD_API_KEY,
  alibabaBaseUrl: process.env.ALIBABA_CLOUD_BASE_URL,
  alibabaModel: process.env.ALIBABA_CLOUD_MODEL ?? "qwen/qwen3.6-flash",
  port: Number(process.env.AGENT_PORT ?? 8787)
};
