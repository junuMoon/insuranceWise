import type { RenewalFilter, SalesChannelFilter, SearchCancerInsuranceInput } from "@insurancewise/agent-core";
import { env } from "./env.js";

export type ParsedFilters = {
  gender: "male" | "female" | null;
  budget: number | null;
  channel: SalesChannelFilter | null;
  renewal: RenewalFilter | null;
};

export async function parseFilters(message: string): Promise<ParsedFilters> {
  const regexParsed = parseFiltersWithRegex(message);

  if (!env.alibabaApiKey || !env.alibabaBaseUrl) {
    return regexParsed;
  }

  try {
    const modelParsed = await parseFiltersWithQwen(message);
    return {
      gender: modelParsed.gender ?? regexParsed.gender,
      budget: modelParsed.budget ?? regexParsed.budget,
      channel: modelParsed.channel ?? regexParsed.channel,
      renewal: modelParsed.renewal ?? regexParsed.renewal
    };
  } catch {
    return regexParsed;
  }
}

export function toSearchInput(filters: ParsedFilters): SearchCancerInsuranceInput | null {
  if (!filters.gender || !filters.budget) {
    return null;
  }

  return {
    gender: filters.gender,
    budget: filters.budget,
    channel: filters.channel ?? "any",
    renewal: filters.renewal ?? "any",
    limit: 3
  };
}

export function missingRequiredFields(filters: ParsedFilters): string[] {
  const missing: string[] = [];
  if (!filters.gender) {
    missing.push("성별");
  }
  if (!filters.budget) {
    missing.push("월 예산");
  }
  return missing;
}

function parseFiltersWithRegex(message: string): ParsedFilters {
  const normalized = message.replace(/\s+/g, " ");
  return {
    gender: parseGender(normalized),
    budget: parseBudget(normalized),
    channel: parseChannel(normalized),
    renewal: parseRenewal(normalized)
  };
}

function parseGender(message: string): ParsedFilters["gender"] {
  if (/(여자|여성|여\b)/.test(message)) {
    return "female";
  }
  if (/(남자|남성|남\b)/.test(message)) {
    return "male";
  }
  return null;
}

function parseBudget(message: string): number | null {
  const manwon = message.match(/월?\s*(\d+(?:\.\d+)?)\s*만\s*원?\s*(?:이하|까지|안|내)?/);
  if (manwon) {
    return Math.round(Number(manwon[1]) * 10000);
  }

  const won = message.match(/월?\s*([\d,]+)\s*원\s*(?:이하|까지|안|내)?/);
  if (won) {
    const value = Number(won[1].replace(/,/g, ""));
    return Number.isFinite(value) ? value : null;
  }

  return null;
}

function parseChannel(message: string): SalesChannelFilter | null {
  if (/(온라인|인터넷|CM)/i.test(message)) {
    return "CM";
  }
  if (/(전화|텔레마케팅|TM)/i.test(message)) {
    return "TM";
  }
  if (/(대면|설계사|상담|advisor)/i.test(message)) {
    return "대면채널";
  }
  return null;
}

function parseRenewal(message: string): RenewalFilter | null {
  if (/(비갱신|비 갱신)/.test(message)) {
    return "비갱신형";
  }
  if (/(갱신형|갱신)/.test(message)) {
    return "갱신형";
  }
  return null;
}

async function parseFiltersWithQwen(message: string): Promise<ParsedFilters> {
  const response = await fetch(chatCompletionsUrl(env.alibabaBaseUrl!), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${env.alibabaApiKey}`
    },
    body: JSON.stringify({
      model: env.alibabaModel,
      temperature: 0,
      messages: [
        {
          role: "system",
          content:
            "You parse Korean cancer insurance search messages into strict JSON. Return only JSON with keys gender, budget, channel, renewal. gender is male/female/null. budget is monthly KRW integer/null. channel is CM/TM/대면채널/null. renewal is 갱신형/비갱신형/null."
        },
        { role: "user", content: message }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Qwen parse failed: ${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Qwen response did not include message content");
  }

  return coerceParsedFilters(JSON.parse(extractJson(content)));
}

function coerceParsedFilters(value: Record<string, unknown>): ParsedFilters {
  return {
    gender: value.gender === "male" || value.gender === "female" ? value.gender : null,
    budget: typeof value.budget === "number" && Number.isFinite(value.budget) ? Math.round(value.budget) : null,
    channel:
      value.channel === "CM" || value.channel === "TM" || value.channel === "대면채널"
        ? value.channel
        : null,
    renewal: value.renewal === "갱신형" || value.renewal === "비갱신형" ? value.renewal : null
  };
}

function extractJson(content: string): string {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end < start) {
    throw new Error("No JSON object found");
  }
  return content.slice(start, end + 1);
}

function chatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  if (trimmed.endsWith("/chat/completions")) {
    return trimmed;
  }
  if (trimmed.endsWith("/v1")) {
    return `${trimmed}/chat/completions`;
  }
  return `${trimmed}/v1/chat/completions`;
}
