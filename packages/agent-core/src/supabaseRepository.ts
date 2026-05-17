import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ProductRecord, ProductRepository } from "./types.js";

type SupabaseProductRow = {
  product_id: string;
  company: string | null;
  product_name: string | null;
  sales_channel: string | null;
  sales_date: string | null;
  renewal_type: string | null;
  refund_type: string | null;
  universal_type: string | null;
  male_premium_krw: number | null;
  female_premium_krw: number | null;
  representative_coverage_amount_krw: number | null;
  insurance_price_index_male_pct: number | null;
  insurance_price_index_female_pct: number | null;
  coverage_scope_index_cancer_diagnosis_pct: number | null;
  customer_service_phone: string | null;
  is_simplified_issue: boolean | null;
  is_disability_only: boolean | null;
  is_online: boolean | null;
  summary_content_parsed: boolean | null;
  needs_ocr: boolean | null;
};

export class SupabaseProductRepository implements ProductRepository {
  private readonly client: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }

  async listProducts(): Promise<ProductRecord[]> {
    const { data, error } = await this.client
      .from("products")
      .select(
        [
          "product_id",
          "company",
          "product_name",
          "sales_channel",
          "sales_date",
          "renewal_type",
          "refund_type",
          "universal_type",
          "male_premium_krw",
          "female_premium_krw",
          "representative_coverage_amount_krw",
          "insurance_price_index_male_pct",
          "insurance_price_index_female_pct",
          "coverage_scope_index_cancer_diagnosis_pct",
          "customer_service_phone",
          "is_simplified_issue",
          "is_disability_only",
          "is_online",
          "summary_content_parsed",
          "needs_ocr"
        ].join(",")
      )
      .order("product_id", { ascending: true });

    if (error) {
      throw new Error(`Failed to load products from Supabase: ${error.message}`);
    }

    return ((data ?? []) as unknown as SupabaseProductRow[]).map((row) => ({
      productId: row.product_id,
      company: row.company ?? "",
      productName: row.product_name ?? "",
      salesChannel: row.sales_channel ?? "",
      salesDate: row.sales_date ?? "",
      renewalType: row.renewal_type ?? "",
      refundType: row.refund_type ?? "",
      universalType: row.universal_type ?? "",
      malePremiumKrw: row.male_premium_krw,
      femalePremiumKrw: row.female_premium_krw,
      representativeCoverageAmountKrw: row.representative_coverage_amount_krw,
      insurancePriceIndexMalePct: row.insurance_price_index_male_pct,
      insurancePriceIndexFemalePct: row.insurance_price_index_female_pct,
      coverageScopeIndexCancerDiagnosisPct: row.coverage_scope_index_cancer_diagnosis_pct,
      customerServicePhone: row.customer_service_phone ?? "",
      isSimplifiedIssue: row.is_simplified_issue ?? false,
      isDisabilityOnly: row.is_disability_only ?? false,
      isOnline: row.is_online ?? false,
      summaryContentParsed: row.summary_content_parsed,
      needsOcr: row.needs_ocr
    }));
  }
}
