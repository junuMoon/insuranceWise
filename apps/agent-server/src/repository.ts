import {
  CsvProductRepository,
  SupabaseProductRepository,
  type ProductRepository,
  type ProductRecord
} from "@insurancewise/agent-core";
import { env, repoRoot } from "./env.js";

export function createRepository(): ProductRepository {
  const csvRepository = new CsvProductRepository({ rootDir: repoRoot });

  if (env.dataSource === "csv") {
    return csvRepository;
  }

  if (env.supabaseUrl && env.supabaseSecretKey && env.dataSource !== "csv") {
    const supabaseRepository = new SupabaseProductRepository(env.supabaseUrl, env.supabaseSecretKey);
    if (env.dataSource === "supabase") {
      return supabaseRepository;
    }
    return new AutoFallbackRepository(supabaseRepository, csvRepository);
  }

  return csvRepository;
}

class AutoFallbackRepository implements ProductRepository {
  constructor(
    private readonly primary: ProductRepository,
    private readonly fallback: ProductRepository
  ) {}

  async listProducts(): Promise<ProductRecord[]> {
    try {
      const products = await this.primary.listProducts();
      return products.length > 0 ? products : this.fallback.listProducts();
    } catch {
      return this.fallback.listProducts();
    }
  }
}
