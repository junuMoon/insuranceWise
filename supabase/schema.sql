create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  product_id text not null unique,
  company text not null,
  product_name text not null,
  sales_channel text not null,
  sales_date date,
  renewal_type text,
  refund_type text,
  universal_type text,
  male_premium_krw integer,
  female_premium_krw integer,
  representative_coverage_amount_krw integer,
  insurance_price_index_male_pct numeric,
  insurance_price_index_female_pct numeric,
  coverage_scope_index_cancer_diagnosis_pct numeric,
  customer_service_phone text,
  is_simplified_issue boolean not null default false,
  is_disability_only boolean not null default false,
  is_online boolean not null default false,
  summary_content_parsed boolean,
  needs_ocr boolean,
  created_at timestamptz not null default now()
);

create table if not exists public.product_coverages (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(product_id) on delete cascade,
  row_type text,
  benefit_name text not null,
  basis_amount_text text,
  basis_amount_krw integer,
  male_premium_krw integer,
  female_premium_krw integer,
  payment_amount_text text,
  first_payment_only boolean,
  waiting_period_days integer,
  reduction_period_text text,
  confidence numeric,
  source_snippet_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.summary_documents (
  id uuid primary key default gen_random_uuid(),
  document_id text not null unique,
  sha256 text not null,
  canonical_file text not null,
  duplicate_files text,
  duplicate_count integer,
  page_count integer,
  nonempty_pages integer,
  extracted_text_chars integer,
  extraction_method text,
  needs_ocr boolean,
  content_parsed boolean,
  mapped_product_ids text,
  created_at timestamptz not null default now()
);

create table if not exists public.product_summary_facts (
  id uuid primary key default gen_random_uuid(),
  document_id text,
  product_id text not null references public.products(product_id) on delete cascade,
  fact_key text not null,
  fact_value text not null,
  page_start integer,
  page_end integer,
  confidence numeric,
  source_snippet_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.source_snippets (
  id uuid primary key default gen_random_uuid(),
  snippet_id text not null unique,
  document_id text,
  product_id text not null references public.products(product_id) on delete cascade,
  source_file text,
  page integer,
  snippet_type text,
  text text not null,
  created_at timestamptz not null default now()
);

create index if not exists products_filter_idx
  on public.products (is_disability_only, is_online, renewal_type, female_premium_krw, male_premium_krw);

create index if not exists product_coverages_product_idx
  on public.product_coverages (product_id);

create index if not exists product_summary_facts_product_idx
  on public.product_summary_facts (product_id, fact_key);

create index if not exists source_snippets_product_idx
  on public.source_snippets (product_id, snippet_type);
