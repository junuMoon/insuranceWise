import type {
  Candidate,
  ProductRecord,
  ProductRepository,
  RenewalFilter,
  SalesChannelFilter,
  SearchCancerInsuranceInput,
  SearchCancerInsuranceOutput
} from "./types.js";

export async function searchCancerInsuranceProducts(
  input: SearchCancerInsuranceInput,
  repository: ProductRepository
): Promise<SearchCancerInsuranceOutput> {
  const products = await repository.listProducts();
  const channel = input.channel ?? "any";
  const renewal = input.renewal ?? "any";
  const limit = input.limit ?? 3;
  const excludedReasonCounts = {
    overBudget: 0,
    channelMismatch: 0,
    renewalMismatch: 0,
    specialProduct: 0,
    missingPremium: 0
  };

  const candidates: Array<Candidate & { score: number }> = [];

  for (const product of products) {
    const premium = premiumForGender(product, input.gender);
    if (premium == null) {
      excludedReasonCounts.missingPremium += 1;
      continue;
    }

    if (isSpecialProduct(product)) {
      excludedReasonCounts.specialProduct += 1;
      continue;
    }

    if (premium > input.budget) {
      excludedReasonCounts.overBudget += 1;
      continue;
    }

    if (!matchesChannel(product, channel)) {
      excludedReasonCounts.channelMismatch += 1;
      continue;
    }

    if (!matchesRenewal(product, renewal)) {
      excludedReasonCounts.renewalMismatch += 1;
      continue;
    }

    candidates.push({
      productId: product.productId,
      company: product.company,
      productName: product.productName,
      premiumKrw: premium,
      salesChannel: product.salesChannel,
      renewalType: product.renewalType,
      refundType: product.refundType,
      reason: buildReason(product, premium, input.budget, channel, renewal),
      cautions: buildCautions(product),
      score: scoreProduct(product, premium, input.budget, channel, renewal)
    });
  }

  const sorted = candidates
    .sort((left, right) => right.score - left.score || left.premiumKrw - right.premiumKrw)
    .slice(0, limit)
    .map(({ score: _score, ...candidate }) => candidate);

  return {
    candidates: sorted,
    excludedReasonCounts
  };
}

function isSpecialProduct(product: ProductRecord): boolean {
  return product.isDisabilityOnly || product.productName.includes("미니");
}

function premiumForGender(product: ProductRecord, gender: "male" | "female"): number | null {
  return gender === "male" ? product.malePremiumKrw : product.femalePremiumKrw;
}

function matchesChannel(product: ProductRecord, channel: SalesChannelFilter): boolean {
  if (channel === "any") {
    return true;
  }
  if (channel === "CM") {
    return product.salesChannel.split("|").includes("CM") || product.isOnline;
  }
  return product.salesChannel.split("|").includes(channel);
}

function matchesRenewal(product: ProductRecord, renewal: RenewalFilter): boolean {
  if (renewal === "any") {
    return true;
  }
  return product.renewalType === renewal;
}

function scoreProduct(
  product: ProductRecord,
  premium: number,
  budget: number,
  channel: SalesChannelFilter,
  renewal: RenewalFilter
): number {
  let score = 100;
  score -= Math.round((premium / Math.max(budget, 1)) * 35);

  if (channel !== "any" && matchesChannel(product, channel)) {
    score += 12;
  }
  if (renewal !== "any" && product.renewalType === renewal) {
    score += 12;
  }
  if (product.isOnline) {
    score += 4;
  }
  if (product.summaryContentParsed) {
    score += 3;
  }
  if (product.needsOcr) {
    score -= 8;
  }
  if (product.isSimplifiedIssue) {
    score -= 5;
  }

  return score;
}

function buildReason(
  product: ProductRecord,
  premium: number,
  budget: number,
  channel: SalesChannelFilter,
  renewal: RenewalFilter
): string {
  const parts = [`월 예산 ${formatKrw(budget)} 안에 들어오는 상품입니다`];

  if (channel === "CM") {
    parts.push(product.isOnline ? "온라인(CM) 채널 조건에 맞습니다" : "채널 조건에 맞습니다");
  } else if (channel !== "any") {
    parts.push(`${channel} 채널 조건에 맞습니다`);
  }

  if (renewal !== "any") {
    parts.push(`${renewal} 조건에 맞습니다`);
  }

  parts.push(`공시 보험료는 ${formatKrw(premium)}입니다`);
  return `${parts.join(". ")}.`;
}

function buildCautions(product: ProductRecord): string[] {
  const cautions = ["공시 보험료라 실제 가입 보험료와 다를 수 있습니다"];

  if (product.isSimplifiedIssue) {
    cautions.push("간편가입 상품이라 일반심사 상품과 조건을 따로 비교해야 합니다");
  }
  if (product.productName.includes("비흡연")) {
    cautions.push("비흡연체형 가입 조건 확인이 필요합니다");
  }
  if (product.needsOcr) {
    cautions.push("상품요약서가 OCR 보류 상태라 세부 보장 근거 확인이 필요합니다");
  }

  return cautions;
}

function formatKrw(value: number): string {
  return `${value.toLocaleString("ko-KR")}원`;
}
