#!/usr/bin/env python3
from __future__ import annotations

import csv
import hashlib
import json
import re
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from pypdf import PdfReader


ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "data" / "raw"
DISCLOSURE_CSV = ROOT / "data" / "cancer_insurance_disclosure.csv"
SUMMARY_DOCUMENTS_CSV = ROOT / "data" / "summary_documents.csv"
PRODUCT_FACTS_CSV = ROOT / "data" / "product_summary_facts.csv"
COVERAGE_DETAILS_CSV = ROOT / "data" / "coverage_details.csv"
SOURCE_SNIPPETS_JSONL = ROOT / "data" / "source_snippets.jsonl"


DOCUMENT_PRODUCT_MAP = {
    "data/raw/한화생명 간편가입 시그니처H암보험 무배당_상품요약서_20260401 (1).pdf": ["cancer_001"],
    "data/raw/한화생명 시그니처H암보험 무배당_상품요약서_20260401 (2).pdf": ["cancer_002"],
    "data/raw/한화생명 시그니처H보장보험 무배당_상품요약서_20260401 (2).pdf": ["cancer_003"],
    "data/raw/한화생명 간편가입 시그니처H보장보험 무배당_상품요약서_20260401_5 (1).pdf": ["cancer_004"],
    "data/raw/한화생명 장애인전용 곰두리보장보험 무배당_상품요약서_20260401_pdf.pdf": ["cancer_005"],
    "data/raw/한화생명 e암보험(비갱신형) 무배당_상품요약서_20260401.pdf": ["cancer_006", "cancer_007"],
    "data/raw/한화생명 간편가입 Need AI 암보험 무배당_상품요약서_20260401.pdf": ["cancer_008"],
    "data/raw/한화생명 Need AI 암보험 무배당_상품요약서_20260401.pdf": ["cancer_009"],
    "data/raw/NP_우리WON인터넷암보험(갱신형)_상품요약서(260401).pdf": ["cancer_010"],
    "data/raw/NP_우리WON인터넷5대미니암보험_상품요약서(260401).pdf": ["cancer_011"],
    "data/raw/곰두리 요약서.pdf": ["cancer_012"],
    "data/raw/인터넷암.pdf": ["cancer_013"],
    "data/raw/인터넷비갱암.pdf": ["cancer_014"],
    "data/raw/(무)흥국생명 언제나안심암보험2602_상품요약서(20260401).pdf": [
        "cancer_015",
        "cancer_016",
        "cancer_017",
    ],
    "data/raw/(무)흥국생명 다재다능종합보험_상품요약서(20260208).pdf": ["cancer_018", "cancer_019"],
    "data/raw/교보통합암보험 (무배당) 상품요약서(2026_04_01).pdf": ["cancer_020", "cancer_021"],
    "data/raw/교보간편통합암보험 (무배당) 상품요약서(2026_04_01).pdf": ["cancer_022", "cancer_023"],
    "data/raw/장애인전용 무배당 교보곰두리보장보험 상품요약서(2026_01_01).pdf": ["cancer_024"],
    "data/raw/교보간편암보험 (D2408)(무배당_갱신형) 상품요약서(2025_04_01).pdf": ["cancer_025"],
    "data/raw/교보암보험 (D2408)(무배당_갱신형) 상품요약서(2025_04_01).pdf": ["cancer_026"],
    "data/raw/iM 프리미엄건강보험 무배당 2404_상품요약서.pdf": ["cancer_027"],
    "data/raw/온라인 암보험 무배당_상품요약서_20260201.pdf": ["cancer_028", "cancer_029", "cancer_030"],
}


FACT_SPECS = [
    ("insurance_type", ["보험종류", "보험의 종류"], 900),
    ("insurance_period", ["보험기간"], 1100),
    ("premium_payment_period", ["보험료 납입기간", "납입기간"], 1100),
    ("premium_payment_frequency", ["납입주기"], 700),
    ("entry_age", ["가입나이", "피보험자 가입나이"], 1200),
    ("subscription_limit", ["가입한도"], 1200),
    ("health_exam", ["건강진단"], 1000),
    ("refund", ["해약환급금"], 1200),
    ("renewal", ["자동갱신", "갱신제도", "갱신"], 1400),
    ("cancer_waiting_period", ["암보장개시일", "암 보장개시일"], 1000),
    ("premium_waiver", ["보험료 납입을 면제", "납입을 면제", "납입면제"], 1200),
]


AMOUNT_RE = re.compile(r"\d[\d,]*(?:억|천)?만원|\d[\d,]*원")
REDUCTION_RE = re.compile(r"(?:계약체결 후 )?\d+년\s*미만|1년미만|180일\s*이내|90일")


@dataclass(frozen=True)
class PdfText:
    document_id: str
    sha256: str
    canonical_path: Path
    duplicate_paths: list[Path]
    page_count: int
    pages: list[str]

    @property
    def extracted_text_chars(self) -> int:
        return sum(len(page.strip()) for page in self.pages)

    @property
    def nonempty_pages(self) -> int:
        return sum(bool(page.strip()) for page in self.pages)

    @property
    def needs_ocr(self) -> bool:
        return self.page_count > 0 and self.extracted_text_chars < max(200, self.page_count * 25)


def rel(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def clean_text(text: str) -> str:
    lines = [line.strip() for line in text.replace("\u00a0", " ").splitlines()]
    text = " ".join(line for line in lines if line)
    return re.sub(r"\s+", " ", text).strip()


def compact(text: str, limit: int = 1600) -> str:
    text = clean_text(text)
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "…"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def load_pdfs() -> list[PdfText]:
    by_hash: dict[str, list[Path]] = defaultdict(list)
    for path in sorted(RAW_DIR.glob("*.pdf")):
        by_hash[sha256(path)].append(path)

    docs: list[PdfText] = []
    for digest, paths in sorted(by_hash.items(), key=lambda item: rel(item[1][0])):
        canonical = sorted(paths, key=lambda p: (len(p.name), p.name))[0]
        reader = PdfReader(str(canonical))
        pages = [clean_text(page.extract_text() or "") for page in reader.pages]
        docs.append(
            PdfText(
                document_id=f"doc_{digest[:12]}",
                sha256=digest,
                canonical_path=canonical,
                duplicate_paths=sorted(paths),
                page_count=len(reader.pages),
                pages=pages,
            )
        )
    return docs


def load_disclosure_rows() -> dict[str, list[dict[str, str]]]:
    by_product: dict[str, list[dict[str, str]]] = defaultdict(list)
    with DISCLOSURE_CSV.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            by_product[row["product_id"]].append(row)
    return by_product


def normalized_with_map(text: str) -> tuple[str, list[int]]:
    chars: list[str] = []
    index_map: list[int] = []
    for idx, ch in enumerate(text):
        if ch.isspace():
            continue
        chars.append(ch)
        index_map.append(idx)
    return "".join(chars), index_map


def find_term_positions(pages: list[str], term: str) -> list[tuple[int, int]]:
    if not term:
        return []
    norm_term = re.sub(r"\s+", "", term)
    positions: list[tuple[int, int]] = []
    for page_no, page in enumerate(pages, start=1):
        direct_start = page.find(term)
        while direct_start >= 0:
            positions.append((page_no, direct_start))
            direct_start = page.find(term, direct_start + max(1, len(term)))
        if positions and len(norm_term) <= 5:
            continue

        norm_page, index_map = normalized_with_map(page)
        search_from = 0
        while True:
            pos = norm_page.find(norm_term, search_from)
            if pos < 0:
                break
            positions.append((page_no, index_map[pos]))
            search_from = pos + max(1, len(norm_term))
    return positions


def benefit_aliases(benefit_name: str) -> list[str]:
    aliases: list[str] = []

    def add(value: str) -> None:
        value = clean_text(value)
        if len(re.sub(r"\s+", "", value)) >= 4 and value not in aliases:
            aliases.append(value)

    base = benefit_name.replace("？", "·")
    add(base)

    without_refund = re.sub(r"\(해약환급금.*$", "", base).strip()
    add(without_refund)
    add(re.sub(r"\(\d+년만기\)", "", without_refund).strip())

    idx = 0
    while idx < len(aliases):
        value = aliases[idx]
        idx += 1
        add(value.replace(" 무배당", "(무)"))
        add(value.replace(" 무배당", ""))
        add(value.replace("무배당", "(무)"))
        add(value.replace("무배당", ""))
        add(value.replace("(무)", "무배당"))
        add(value.replace("(무)", ""))
        add(value.replace("·", "∙"))
        add(value.replace("∙", "·"))
        add(value.replace("암주요치료보장특약Ⅱ", "암주요치료보장S특약Ⅱ"))
        add(value.replace("다빈치로봇 암", "다빈치 또는 레보아이로봇암"))
        add(value.replace("다빈치로봇 특정암", "다빈치 또는 레보아이로봇특정암"))
        add(value.replace("허혈심장질환특약Ⅱ", "허혈심장질환진단특약Ⅱ"))

    return aliases


def find_best_benefit_position(
    pages: list[str],
    benefit_name: str,
    row_type: str,
) -> tuple[int, int, str, bool] | None:
    candidates: list[tuple[int, int, str, bool]] = []
    for alias in benefit_aliases(benefit_name):
        for page, start in find_term_positions(pages, alias):
            candidates.append((page, start, alias, alias == benefit_name))
    if not candidates:
        return None

    if row_type == "main_contract":
        with_amount = [
            item
            for item in candidates
            if AMOUNT_RE.search(pages[item[0] - 1][item[1] : item[1] + 800])
            or "급부명" in pages[item[0] - 1][max(0, item[1] - 350) : item[1] + 800]
        ]
        if with_amount:
            return min(with_amount, key=lambda item: (item[0], item[1]))
        return min(candidates, key=lambda item: (item[0], item[1]))

    return max(
        candidates,
        key=lambda item: score_coverage_segment(pages[item[0] - 1][max(0, item[1] - 350) : item[1] + 1000]),
    )


def find_keyword_snippet(pages: list[str], keywords: Iterable[str], window: int) -> tuple[int, str] | None:
    for page_no, page in enumerate(pages, start=1):
        for keyword in keywords:
            pos = page.find(keyword)
            if pos < 0:
                continue
            start = max(0, pos - 180)
            end = min(len(page), pos + window)
            return page_no, compact(page[start:end], window)
    return None


def extract_product_name(pages: list[str]) -> str:
    first_pages = " ".join(pages[:2])
    quoted = re.search(r"[「『](.*?보험.*?)\s*[」』]", first_pages)
    if quoted:
        return clean_text(quoted.group(1))

    foundation = re.search(r"보험약관 등\s+(.+?)의 기초", first_pages)
    if foundation:
        return clean_text(foundation.group(1))

    summary = re.search(r"(.+?)\s*상품요약서", first_pages)
    if summary:
        return clean_text(summary.group(1))

    return ""


def make_snippet(
    snippets: list[dict[str, object]],
    doc: PdfText,
    product_id: str,
    page: int,
    snippet_type: str,
    text: str,
) -> str:
    snippet_id = f"snip_{doc.document_id}_{len(snippets) + 1:04d}"
    snippets.append(
        {
            "snippet_id": snippet_id,
            "document_id": doc.document_id,
            "product_id": product_id,
            "source_file": rel(doc.canonical_path),
            "page": page,
            "snippet_type": snippet_type,
            "text": compact(text, 1800),
        }
    )
    return snippet_id


def parse_facts(doc: PdfText, product_ids: list[str], snippets: list[dict[str, object]]) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    title = extract_product_name(doc.pages)
    for product_id in product_ids:
        if title:
            snippet_id = make_snippet(snippets, doc, product_id, 1, "fact", doc.pages[0][:1200])
            rows.append(
                fact_row(
                    doc,
                    product_id,
                    "product_name_from_pdf",
                    title,
                    1,
                    1,
                    "0.95",
                    snippet_id,
                )
            )

        for fact_key, keywords, window in FACT_SPECS:
            found = find_keyword_snippet(doc.pages, keywords, window)
            if not found:
                continue
            page, text = found
            snippet_id = make_snippet(snippets, doc, product_id, page, "fact", text)
            rows.append(fact_row(doc, product_id, fact_key, text, page, page, "0.70", snippet_id))
    return rows


def fact_row(
    doc: PdfText,
    product_id: str,
    fact_key: str,
    fact_value: str,
    page_start: int,
    page_end: int,
    confidence: str,
    snippet_id: str,
) -> dict[str, str]:
    return {
        "document_id": doc.document_id,
        "product_id": product_id,
        "source_file": rel(doc.canonical_path),
        "fact_key": fact_key,
        "fact_value": compact(fact_value, 1200),
        "page_start": str(page_start),
        "page_end": str(page_end),
        "confidence": confidence,
        "source_snippet_id": snippet_id,
    }


def amount_summary(snippet: str) -> str:
    seen: list[str] = []
    for amount in AMOUNT_RE.findall(snippet):
        if amount not in seen:
            seen.append(amount)
    return "|".join(seen[:8])


def score_coverage_segment(segment: str) -> int:
    return (
        len(AMOUNT_RE.findall(segment)) * 3
        + segment.count("지급")
        + segment.count("급부")
        + segment.count("보험금")
        + (15 if "급부명" in segment else 0)
        + (8 if "급부명" in segment and "지급금액" in segment else 0)
        - (20 * segment.count("상품의 구성"))
    )


def reduction_summary(snippet: str) -> str:
    seen: list[str] = []
    for value in REDUCTION_RE.findall(snippet):
        normalized = clean_text(value)
        if normalized not in seen:
            seen.append(normalized)
    return "|".join(seen[:6])


def parse_coverage(
    doc: PdfText,
    product_ids: list[str],
    disclosure_rows: dict[str, list[dict[str, str]]],
    snippets: list[dict[str, object]],
) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    for product_id in product_ids:
        seen_terms: set[tuple[str, str]] = set()
        candidate_terms = []
        for source_row in disclosure_rows.get(product_id, []):
            benefit_name = source_row["benefit_name"].strip()
            if not benefit_name or (product_id, benefit_name) in seen_terms:
                continue
            seen_terms.add((product_id, benefit_name))
            candidate_terms.append((source_row, benefit_name))

        chosen_positions: dict[str, tuple[int, int, str, bool]] = {}
        for source_row, benefit_name in candidate_terms:
            best = find_best_benefit_position(doc.pages, benefit_name, source_row["row_type"].strip())
            if best:
                chosen_positions[benefit_name] = best

        starts_by_page: dict[int, list[int]] = defaultdict(list)
        for page, start, _alias, _exact in chosen_positions.values():
            starts_by_page[page].append(start)
        for page in starts_by_page:
            starts_by_page[page].sort()

        for source_row, benefit_name in candidate_terms:
            if benefit_name not in chosen_positions:
                continue
            row_type = source_row["row_type"].strip()
            page, start, matched_alias, exact_match = chosen_positions[benefit_name]
            overlap_guard = start + max(2, len(re.sub(r"\s+", "", benefit_name)))
            next_starts = [value for value in starts_by_page[page] if value > overlap_guard]
            end = next_starts[0] if next_starts and next_starts[0] - start <= 1200 else start + 800
            raw_segment = doc.pages[page - 1][start:end]
            snippet = compact(raw_segment, 900)
            snippet_id = make_snippet(snippets, doc, product_id, page, "coverage", snippet)
            rows.append(
                {
                    "document_id": doc.document_id,
                    "product_id": product_id,
                    "coverage_id": f"{product_id}_cov_{len(rows) + 1:04d}",
                    "source_file": rel(doc.canonical_path),
                    "page": str(page),
                    "row_type": row_type,
                    "benefit_name": benefit_name,
                    "basis_amount_text": source_row["coverage_amount_text"],
                    "basis_amount_krw": source_row["coverage_amount_krw"],
                    "payment_amount_text": amount_summary(snippet),
                    "first_payment_only": "true" if "최초 1회" in snippet or "최초1회" in snippet else "",
                    "waiting_period_days": "90" if "90일" in snippet or "암보장개시일" in snippet or "암 보장개시일" in snippet else "",
                    "reduction_period_text": reduction_summary(snippet),
                    "source_snippet_id": snippet_id,
                    "confidence": "0.65" if exact_match or matched_alias == benefit_name else "0.55",
                }
            )
    return rows


def write_csv(path: Path, rows: list[dict[str, str]], fieldnames: list[str]) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    docs = load_pdfs()
    disclosure_rows = load_disclosure_rows()
    products_by_path = {str((ROOT / path).resolve()): product_ids for path, product_ids in DOCUMENT_PRODUCT_MAP.items()}

    manifest_rows: list[dict[str, str]] = []
    fact_rows: list[dict[str, str]] = []
    coverage_rows: list[dict[str, str]] = []
    snippets: list[dict[str, object]] = []

    for doc in docs:
        all_paths = [str(path.resolve()) for path in doc.duplicate_paths]
        mapped_product_ids: list[str] = []
        content_parsed = False
        for absolute_path in all_paths:
            if absolute_path in products_by_path:
                mapped_product_ids.extend(products_by_path[absolute_path])
                content_parsed = True
        mapped_product_ids = sorted(set(mapped_product_ids))
        content_parsed = content_parsed and not doc.needs_ocr

        manifest_rows.append(
            {
                "document_id": doc.document_id,
                "sha256": doc.sha256,
                "canonical_file": rel(doc.canonical_path),
                "duplicate_files": "|".join(rel(path) for path in doc.duplicate_paths),
                "duplicate_count": str(len(doc.duplicate_paths)),
                "page_count": str(doc.page_count),
                "nonempty_pages": str(doc.nonempty_pages),
                "extracted_text_chars": str(doc.extracted_text_chars),
                "extraction_method": "pypdf",
                "needs_ocr": "true" if doc.needs_ocr else "false",
                "content_parsed": "true" if content_parsed else "false",
                "mapped_product_ids": "|".join(mapped_product_ids),
            }
        )

        if content_parsed and mapped_product_ids:
            fact_rows.extend(parse_facts(doc, mapped_product_ids, snippets))
            coverage_rows.extend(parse_coverage(doc, mapped_product_ids, disclosure_rows, snippets))

    write_csv(
        SUMMARY_DOCUMENTS_CSV,
        manifest_rows,
        [
            "document_id",
            "sha256",
            "canonical_file",
            "duplicate_files",
            "duplicate_count",
            "page_count",
            "nonempty_pages",
            "extracted_text_chars",
            "extraction_method",
            "needs_ocr",
            "content_parsed",
            "mapped_product_ids",
        ],
    )
    write_csv(
        PRODUCT_FACTS_CSV,
        fact_rows,
        [
            "document_id",
            "product_id",
            "source_file",
            "fact_key",
            "fact_value",
            "page_start",
            "page_end",
            "confidence",
            "source_snippet_id",
        ],
    )
    write_csv(
        COVERAGE_DETAILS_CSV,
        coverage_rows,
        [
            "document_id",
            "product_id",
            "coverage_id",
            "source_file",
            "page",
            "row_type",
            "benefit_name",
            "basis_amount_text",
            "basis_amount_krw",
            "payment_amount_text",
            "first_payment_only",
            "waiting_period_days",
            "reduction_period_text",
            "source_snippet_id",
            "confidence",
        ],
    )
    with SOURCE_SNIPPETS_JSONL.open("w", encoding="utf-8") as f:
        for snippet in snippets:
            f.write(json.dumps(snippet, ensure_ascii=False) + "\n")

    print(f"summary_documents={len(manifest_rows)}")
    print(f"product_summary_facts={len(fact_rows)}")
    print(f"coverage_details={len(coverage_rows)}")
    print(f"source_snippets={len(snippets)}")


if __name__ == "__main__":
    main()
