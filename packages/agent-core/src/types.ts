export type Gender = "male" | "female";
export type SalesChannelFilter = "CM" | "TM" | "대면채널" | "any";
export type RenewalFilter = "갱신형" | "비갱신형" | "any";

export type SearchCancerInsuranceInput = {
  gender: Gender;
  budget: number;
  channel?: SalesChannelFilter;
  renewal?: RenewalFilter;
  limit?: number;
};

export type ProductRecord = {
  productId: string;
  company: string;
  productName: string;
  salesChannel: string;
  salesDate: string;
  renewalType: string;
  refundType: string;
  universalType: string;
  malePremiumKrw: number | null;
  femalePremiumKrw: number | null;
  representativeCoverageAmountKrw: number | null;
  insurancePriceIndexMalePct: number | null;
  insurancePriceIndexFemalePct: number | null;
  coverageScopeIndexCancerDiagnosisPct: number | null;
  customerServicePhone: string;
  isSimplifiedIssue: boolean;
  isDisabilityOnly: boolean;
  isOnline: boolean;
  summaryContentParsed: boolean | null;
  needsOcr: boolean | null;
};

export type Candidate = {
  productId: string;
  company: string;
  productName: string;
  premiumKrw: number;
  salesChannel: string;
  renewalType: string;
  refundType: string;
  reason: string;
  cautions: string[];
};

export type SearchCancerInsuranceOutput = {
  candidates: Candidate[];
  excludedReasonCounts: {
    overBudget: number;
    channelMismatch: number;
    renewalMismatch: number;
    specialProduct: number;
    missingPremium: number;
  };
};

export interface ProductRepository {
  listProducts(): Promise<ProductRecord[]>;
}
