# InsuranceWise

InsuranceWise is an early-stage product concept for helping people compare cancer insurance options with less confusion and more confidence.

The first version focuses on Korean cancer insurance products disclosed through public insurance comparison data. It does not try to replace professional advice or sell a single "best" product. Instead, it helps users narrow the field, understand tradeoffs, and prepare better questions before applying or speaking with an advisor.

## Target User

The initial MVP is for people in their 30s and 40s who want to compare cancer insurance options online before talking to an insurance planner.

They usually want to know:

- Which products fit their monthly budget
- Whether renewable or non-renewable coverage is better for them
- How much general cancer diagnosis coverage they can get
- Whether small cancer, similar cancer, high-cost cancer, and treatment riders are meaningfully covered
- Which products are available through online channels
- What to double-check before applying

## Product Direction

InsuranceWise should feel like a comparison assistant, not a sales agent.

The MVP should provide:

- Simple user input
- Product filtering based on disclosed data
- A short list of matching product groups
- Plain-language explanations for why each option may fit
- Clear warnings about limitations, exclusions, and items to verify
- Links or references to product summaries when available

## Initial User Inputs

The first matching flow can start with a small set of questions:

- Gender
- Age range
- Monthly premium budget
- Preferred sales channel: online, advisor, or no preference
- Main priority: lower premium, non-renewable coverage, larger diagnosis benefit, or treatment riders
- Existing cancer insurance coverage: yes, no, or unsure

## Data Sources

The first dataset can be prepared manually from the public insurance product disclosure site:

- Product comparison disclosure data
- Downloaded Excel files
- Product summary documents

Useful fields to normalize early:

- Insurance company
- Product name
- Sales channel
- Sales date
- Premium by gender
- Main coverage amount
- Renewable or non-renewable type
- Renewal cycle and expected renewal premium
- Refund type
- Insurance price index
- Coverage scope index
- General cancer, small cancer, similar cancer, high-cost cancer, diagnosis, hospitalization, outpatient, and treatment rider details
- Product summary file reference
- Customer service phone number

## Matching Principles

The first recommendation engine should be rule-based and explainable.

Example scoring factors:

- Prefer CM products when the user wants online enrollment
- Prefer non-renewable products when the user wants long-term premium stability
- Prefer lower monthly premiums for budget-sensitive users
- Prefer lower insurance price index when comparing similar products
- Prefer stronger diagnosis and treatment coverage for coverage-focused users
- Separate simplified-issue products from standard products unless the user needs them

The result should avoid presenting a single absolute winner. A better first experience is to show a few understandable paths, such as:

- Budget-friendly option
- Balanced option
- Coverage-focused option

## Important Limitations

InsuranceWise should make these limitations visible from the beginning:

- Public disclosure premiums may not match a user's actual premium.
- Actual eligibility and premium can change after underwriting.
- Product coverage definitions differ by company and product summary.
- A low premium does not always mean a better product.
- A high coverage amount does not always mean broader protection.
- InsuranceWise is an information and comparison aid, not financial, legal, medical, or insurance sales advice.

## Early Roadmap

1. Collect and normalize cancer insurance disclosure data.
2. Define a simple product schema.
3. Build the first filtering and scoring rules.
4. Design a lightweight questionnaire.
5. Generate explainable comparison results.
6. Add product summary parsing for deeper coverage checks.
7. Validate recommendations against real product summaries.

## Status

Pre-planning.
