import type { SearchCancerInsuranceInput, SearchCancerInsuranceOutput } from "@insurancewise/agent-core";

export function formatAskForMissing(missing: string[]): string {
  return `좋아요. 우선 ${missing.join(", ")}을 알려주세요.\n예: “여자, 월 4만원 이하, 온라인으로 보고 싶어”`;
}

export function formatSearchResponse(
  input: SearchCancerInsuranceInput,
  output: SearchCancerInsuranceOutput
): string {
  if (output.candidates.length === 0) {
    return [
      "조건에 맞는 후보를 찾지 못했어요.",
      `예산 초과 ${output.excludedReasonCounts.overBudget}개, 채널 불일치 ${output.excludedReasonCounts.channelMismatch}개, 갱신 조건 불일치 ${output.excludedReasonCounts.renewalMismatch}개가 걸렸습니다.`,
      "예산을 조금 올리거나 채널/갱신 조건을 넓혀서 다시 볼 수 있어요."
    ].join("\n");
  }

  const lines = [
    `조건에 맞는 후보를 공시 데이터 기준으로 ${output.candidates.length}개 좁혀봤어요.`,
    ""
  ];

  output.candidates.forEach((candidate, index) => {
    lines.push(`${index + 1}. ${formatProductTitle(candidate.company, candidate.productName)}`);
    lines.push(`   - ${input.gender === "male" ? "남자" : "여자"} 보험료: ${candidate.premiumKrw.toLocaleString("ko-KR")}원`);
    lines.push(`   - 채널: ${candidate.salesChannel}`);
    lines.push(`   - 갱신 여부: ${candidate.renewalType}`);
    lines.push(`   - ${candidate.reason}`);
    if (candidate.cautions.length > 0) {
      lines.push(`   - 주의: ${candidate.cautions[0]}`);
    }
    lines.push("");
  });

  lines.push("주의: 공시 보험료라 실제 가입 보험료와 가입 가능 여부는 심사 후 달라질 수 있어요.");
  return lines.join("\n").trim();
}

function formatProductTitle(company: string, productName: string): string {
  const companyBase = company.replace(/생명$/, "");
  return productName.startsWith(company) || productName.startsWith(companyBase) ? productName : `${company} ${productName}`;
}
