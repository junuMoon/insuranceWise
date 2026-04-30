# Product Summary Parsing

This document describes how the cancer insurance product summary PDFs in `data/raw/` are parsed into machine-readable files for the InsuranceWise MVP.

## Inputs

- `data/cancer_insurance_disclosure.csv`
  - Manually normalized product comparison disclosure data.
  - This is the product/coverage backbone and provides `product_id`, product metadata, disclosed benefit names, premiums, and coverage amounts.
- `data/raw/*.pdf`
  - Product summary PDFs downloaded from the public disclosure site.

## Parser

Run the parser from the repository root:

```bash
rtk /Users/fran/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/parse_product_summaries.py
```

The parser uses `pypdf` for text extraction. It does not currently require network access or external APIs.

## Outputs

The parser writes four generated data files:

- `data/summary_documents.csv`
  - One row per unique PDF, deduplicated by SHA-256 hash.
  - Tracks canonical file, duplicate files, page count, text extraction size, OCR need, and mapped product IDs.
- `data/product_summary_facts.csv`
  - Product-level facts extracted from summary document sections.
  - Examples: product name, insurance type, insurance period, payment period, payment frequency, entry age, subscription limit, health exam notes, refund notes, renewal notes, waiting period, premium waiver notes.
- `data/coverage_details.csv`
  - Coverage-level rows matched from disclosure benefit names to summary document text.
  - Includes page, benefit name, disclosed basis amount, extracted payment amount text, first-payment-only flag, waiting period flag, reduction period text, source snippet ID, and confidence.
- `data/source_snippets.jsonl`
  - Source evidence snippets keyed by `source_snippet_id`.
  - This preserves page-level source context for later recommendation explanations and manual review.

## Current Run

Current generated state:

- Unique PDFs: `22`
- Content-parsed PDFs: `21`
- OCR-pending PDFs: `1`
- Product summary fact rows: `321`
- Coverage detail rows: `182`
- Source snippets: `503`
- Product IDs with parsed facts/details: `27`

The OCR-pending document is:

- `data/raw/온라인 암보험 무배당_상품요약서_20260201.pdf`
  - Mapped to `cancer_028`, `cancer_029`, `cancer_030`.
  - It is image-heavy, and `pypdf` extracts almost no usable text.
  - Local `tesseract` OCR was tested, but quality was noisy enough that the extracted text was not mixed into the structured outputs.

## Deduplication

Raw downloads contain multiple identical PDFs with different local filenames such as `(1)` and `(2)`.

The parser:

1. Computes SHA-256 for every `data/raw/*.pdf`.
2. Groups files by hash.
3. Chooses the shortest/cleanest filename as the canonical file.
4. Stores all equivalent filenames in `duplicate_files`.
5. Parses each unique PDF only once.
6. Maps the parsed document to one or more `product_id` values.

This matters because the disclosure table can have multiple product rows that share one summary document.

## Product Mapping

The mapping from raw PDF files to disclosure `product_id` values is defined in `DOCUMENT_PRODUCT_MAP` inside `scripts/parse_product_summaries.py`.

Examples:

- Hanwha e-cancer PDF maps to both standard and non-smoking products:
  - `cancer_006`
  - `cancer_007`
- Heungkuk 언제나안심암보험 PDF maps to three refund variants:
  - `cancer_015`
  - `cancer_016`
  - `cancer_017`
- Mirae Asset online cancer PDF maps to three products, but remains OCR-pending:
  - `cancer_028`
  - `cancer_029`
  - `cancer_030`

## Fact Extraction

Product facts are extracted by keyword-window matching.

The parser searches each PDF for section keywords such as:

- `보험종류`, `보험의 종류`
- `보험기간`
- `보험료 납입기간`, `납입기간`
- `납입주기`
- `가입나이`, `피보험자 가입나이`
- `가입한도`
- `건강진단`
- `해약환급금`
- `자동갱신`, `갱신제도`, `갱신`
- `암보장개시일`, `암 보장개시일`
- `보험료 납입을 면제`, `납입을 면제`, `납입면제`

For each matched fact, the parser saves:

- `fact_key`
- text value/snippet
- page range
- confidence
- `source_snippet_id`

These fact values are intentionally stored as source text snippets rather than over-normalized scalar fields. Korean insurance summary PDFs vary heavily in table layout, so keeping source text avoids false precision while still making the data useful for MVP filtering and explanation.

## Coverage Matching

Coverage matching starts from `data/cancer_insurance_disclosure.csv`.

For each product:

1. The parser reads unique disclosed `benefit_name` values.
2. It searches the mapped PDF for matching benefit names.
3. It captures the nearby text segment on the matched page.
4. It extracts visible payment amount strings from that segment.
5. It flags common conditions:
   - `first_payment_only` when the snippet contains `최초 1회` or `최초1회`.
   - `waiting_period_days=90` when the snippet mentions `90일`, `암보장개시일`, or `암 보장개시일`.
   - `reduction_period_text` when the snippet mentions patterns such as `1년미만`, `1년 미만`, `180일 이내`, or `90일`.
6. It stores a snippet reference in `source_snippets.jsonl`.

## Alias Matching

PDF benefit names often differ slightly from disclosure table names. The parser applies conservative aliases before matching.

Examples:

- `무배당` can appear as `(무)`.
- Refund-type suffixes such as `(해약환급금 미지급형...)` are removed for matching.
- `？` is normalized to `·`.
- `·` and `∙` are treated as variants.
- Hanwha summary names can insert `S` into a rider name:
  - `암주요치료보장특약Ⅱ`
  - `암주요치료보장S특약Ⅱ`
- Heungkuk robot surgery names differ:
  - disclosure: `다빈치로봇 암...`
  - PDF: `다빈치 또는 레보아이로봇암...`
- Some rider names add `진단` in the PDF:
  - disclosure: `허혈심장질환특약Ⅱ`
  - PDF: `허혈심장질환진단특약Ⅱ`

Alias-based matches receive lower confidence (`0.55`) than exact matches (`0.65`).

## Confidence

Current confidence values are intentionally simple:

- `0.65`
  - Exact or near-exact benefit match.
- `0.55`
  - Alias-based match.
- `0.70`
  - Product-level fact section snippets.
- `0.95`
  - Product name extracted from the PDF title/intro.

These numbers are not actuarial or statistical confidence scores. They are practical parser-quality hints for later manual review and UI behavior.

## Known Limitations

- PDF table structure is not preserved. `pypdf` gives text flow, not reliable cells.
- `payment_amount_text` can include multiple amounts from a nearby table segment.
- Some rows are benefit-level evidence, not a fully normalized coverage model.
- OCR is not currently included in generated structured outputs.
- Product fact values are source snippets, not final normalized values.
- The parser depends on explicit file-to-product mappings in `DOCUMENT_PRODUCT_MAP`.

## Recommended Next Steps

- Add a lightweight review script that samples low-confidence rows.
- Add normalized scalar columns later for high-value fields:
  - entry age min/max
  - insurance period
  - payment period
  - main cancer diagnosis amount
  - small/similar cancer amount
  - high-cost cancer amount
  - treatment rider amount
- Handle OCR-pending Mirae Asset documents separately, preferably with better PDF rendering/OCR or manual extraction.
- Keep `source_snippets.jsonl` as the traceability layer for user-facing explanation.
