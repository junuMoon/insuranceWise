import { handleChat } from "./agent.js";

const message = process.argv.slice(2).join(" ");

if (!message) {
  console.error('Usage: pnpm chat -- "여자, 월 4만원 이하, 온라인 비갱신"');
  process.exit(1);
}

const result = await handleChat(message);
console.log(result.message);
