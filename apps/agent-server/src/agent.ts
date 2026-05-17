import { searchCancerInsuranceProducts } from "@insurancewise/agent-core";
import { parseFilters, missingRequiredFields, toSearchInput } from "./filterParser.js";
import { formatAskForMissing, formatSearchResponse } from "./responseFormatter.js";
import { createRepository } from "./repository.js";

export type ChatResult = {
  message: string;
  filters: Awaited<ReturnType<typeof parseFilters>>;
  toolResult: Awaited<ReturnType<typeof searchCancerInsuranceProducts>> | null;
};

const repository = createRepository();

export async function handleChat(userMessage: string): Promise<ChatResult> {
  const filters = await parseFilters(userMessage);
  const missing = missingRequiredFields(filters);
  const searchInput = toSearchInput(filters);

  if (missing.length > 0 || !searchInput) {
    return {
      message: formatAskForMissing(missing),
      filters,
      toolResult: null
    };
  }

  const toolResult = await searchCancerInsuranceProducts(searchInput, repository);
  return {
    message: formatSearchResponse(searchInput, toolResult),
    filters,
    toolResult
  };
}
