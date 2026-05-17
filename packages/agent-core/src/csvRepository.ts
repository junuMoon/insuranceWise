import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCsv, toNumber } from "./csv.js";
import type { ProductRecord, ProductRepository } from "./types.js";

type CsvRepositoryOptions = {
  rootDir?: string;
};

type SummaryStatus = {
  contentParsed: boolean | null;
  needsOcr: boolean | null;
};

export class CsvProductRepository implements ProductRepository {
  private readonly rootDir: string;

  constructor(options: CsvRepositoryOptions = {}) {
    this.rootDir = options.rootDir ?? process.cwd();
  }

  async listProducts(): Promise<ProductRecord[]> {
    const disclosurePath = join(this.rootDir, "data", "cancer_insurance_disclosure.csv");
    const summaryPath = join(this.rootDir, "data", "summary_documents.csv");
    const disclosureRows = parseCsv(await readFile(disclosurePath, "utf8"));
    const summaryByProduct = await this.loadSummaryStatus(summaryPath);
    const firstRows = new Map<string, Record<string, string>>();

    for (const row of disclosureRows) {
      const productId = row.product_id;
      if (productId && !firstRows.has(productId)) {
        firstRows.set(productId, row);
      }
    }

    return [...firstRows.values()].map((row) => {
      const productName = row.product_name ?? "";
      const productId = row.product_id ?? "";
      const salesChannel = row.sales_channel ?? "";
      const summary = summaryByProduct.get(productId);

      return {
        productId,
        company: row.company ?? "",
        productName,
        salesChannel,
        salesDate: row.sales_date ?? "",
        renewalType: row.renewal_type ?? "",
        refundType: row.refund_type ?? "",
        universalType: row.universal_type ?? "",
        malePremiumKrw: toNumber(row.male_premium_krw),
        femalePremiumKrw: toNumber(row.female_premium_krw),
        representativeCoverageAmountKrw: toNumber(row.coverage_amount_krw),
        insurancePriceIndexMalePct: toNumber(row.insurance_price_index_male_pct),
        insurancePriceIndexFemalePct: toNumber(row.insurance_price_index_female_pct),
        coverageScopeIndexCancerDiagnosisPct: toNumber(row.coverage_scope_index_cancer_diagnosis_pct),
        customerServicePhone: row.customer_service_phone ?? "",
        isSimplifiedIssue: productName.includes("간편"),
        isDisabilityOnly: productName.includes("장애인") || productName.includes("곰두리"),
        isOnline: salesChannel.split("|").includes("CM") || salesChannel === "CM",
        summaryContentParsed: summary?.contentParsed ?? null,
        needsOcr: summary?.needsOcr ?? null
      };
    });
  }

  private async loadSummaryStatus(path: string): Promise<Map<string, SummaryStatus>> {
    const byProduct = new Map<string, SummaryStatus>();

    try {
      const rows = parseCsv(await readFile(path, "utf8"));
      for (const row of rows) {
        const productIds = (row.mapped_product_ids ?? "").split("|").filter(Boolean);
        for (const productId of productIds) {
          byProduct.set(productId, {
            contentParsed: parseBoolean(row.content_parsed),
            needsOcr: parseBoolean(row.needs_ocr)
          });
        }
      }
    } catch {
      return byProduct;
    }

    return byProduct;
  }
}

function parseBoolean(value: string | undefined): boolean | null {
  if (value === "true") {
    return true;
  }
  if (value === "false") {
    return false;
  }
  return null;
}
