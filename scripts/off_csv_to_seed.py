#!/usr/bin/env python3
import argparse
import csv
import json
import re
import sqlite3
import sys
import time
from typing import Dict, Optional


def digits_only(value: Optional[str]) -> str:
    return re.sub(r"\D", "", value or "")


def canonical_gtin(raw: Optional[str]) -> Optional[str]:
    d = digits_only(raw)
    if not d:
        return None
    if len(d) == 13 and d.startswith("0"):
        return d[1:]
    if len(d) in (8, 12, 13, 14):
        return d
    return None


def pick_first(row: Dict[str, str], keys) -> Optional[str]:
    for k in keys:
        v = row.get(k)
        if v and v.strip():
            return v.strip()
    return None


def is_us_product(row: Dict[str, str]) -> bool:
    tags = (row.get("countries_tags") or "").lower()
    if "en:united-states" in tags or "en:usa" in tags or "en:us" in tags:
        return True

    countries_en = (row.get("countries_en") or "").lower()
    if "united states" in countries_en or re.search(r"\busa\b", countries_en):
        return True

    countries = (row.get("countries") or "").lower()
    if "united states" in countries or re.search(r"\busa\b", countries):
        return True

    return False


def is_low_quality(row: Dict[str, str]) -> bool:
    states_tags = (row.get("states_tags") or "").lower()
    if "product-name-to-be-completed" in states_tags:
        return True
    if "brands-to-be-completed" in states_tags:
        return True
    if "quantity-to-be-completed" in states_tags:
        return True
    return False


def open_dedupe_db(path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(path)
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("CREATE TABLE IF NOT EXISTS seen (upc TEXT PRIMARY KEY);")
    return conn


def dedupe_has(conn: sqlite3.Connection, upc: str) -> bool:
    cur = conn.execute("SELECT 1 FROM seen WHERE upc = ?;", (upc,))
    return cur.fetchone() is not None


def dedupe_add(conn: sqlite3.Connection, upc: str) -> None:
    conn.execute("INSERT OR IGNORE INTO seen (upc) VALUES (?);", (upc,))


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Filter OFF CSV to Convex products seed JSONL (US-only, high-quality)."
    )
    parser.add_argument("--input", required=True, help="Path to OFF CSV (tab-delimited)")
    parser.add_argument("--output", required=True, help="Path to output JSONL")
    parser.add_argument("--rejects", help="Optional path to write rejected rows (JSONL)")
    parser.add_argument("--max-rows", type=int, default=0, help="Stop after N rows read")
    parser.add_argument("--max-output", type=int, default=0, help="Stop after N rows kept")
    parser.add_argument(
        "--progress-every", type=int, default=50000, help="Log progress every N rows"
    )
    parser.add_argument(
        "--dedupe-db",
        help="Optional SQLite path for cross-run de-duplication (recommended for large runs)",
    )
    parser.add_argument(
        "--no-us-only",
        action="store_true",
        help="Disable US-only filter (default is US-only)",
    )
    args = parser.parse_args()

    seed_time = int(time.time() * 1000)

    dedupe_conn = open_dedupe_db(args.dedupe_db) if args.dedupe_db else None
    seen = set() if not dedupe_conn else None

    total = kept = dupes = bad = missing = not_us = low_quality = 0

    with open(args.input, "r", newline="", encoding="utf-8") as f_in, open(
        args.output, "w", encoding="utf-8"
    ) as f_out:
        writer_rejects = None
        if args.rejects:
            writer_rejects = open(args.rejects, "w", encoding="utf-8")

        reader = csv.DictReader(f_in, delimiter="\t")

        for row in reader:
            total += 1

            if args.max_rows and total > args.max_rows:
                break

            if not args.no_us_only and not is_us_product(row):
                not_us += 1
                continue

            if is_low_quality(row):
                low_quality += 1
                continue

            code = row.get("code") or row.get("_id") or ""
            upc = canonical_gtin(code)
            if not upc:
                bad += 1
                continue

            name = pick_first(
                row,
                [
                    "product_name",
                    "product_name_en",
                    "abbreviated_product_name",
                    "generic_name",
                    "generic_name_en",
                ],
            )
            brand = pick_first(row, ["brands", "brands_en"])
            if not name or not brand:
                missing += 1
                continue

            if dedupe_conn:
                if dedupe_has(dedupe_conn, upc):
                    dupes += 1
                    continue
                dedupe_add(dedupe_conn, upc)
            else:
                if upc in seen:
                    dupes += 1
                    continue
                seen.add(upc)

            last_modified_t = row.get("last_modified_t")
            try:
                last_modified_ms = int(float(last_modified_t)) * 1000
            except (TypeError, ValueError):
                last_modified_ms = None

            doc = {
                "upc": upc,
                "name": name,
                "brand": brand,
                "sizeText": pick_first(row, ["quantity"]),
                "imageUrl": pick_first(row, ["image_url", "image_front_url"]),
                "offLastModifiedT": last_modified_ms,
                "source": "seed",
                "createdAt": last_modified_ms or seed_time,
                "updatedAt": seed_time,
            }

            f_out.write(json.dumps(doc, ensure_ascii=True) + "\n")
            kept += 1

            if args.max_output and kept >= args.max_output:
                break

            if args.progress_every and total % args.progress_every == 0:
                print(
                    json.dumps(
                        {
                            "total": total,
                            "kept": kept,
                            "dupes": dupes,
                            "bad": bad,
                            "missing": missing,
                            "not_us": not_us,
                            "low_quality": low_quality,
                        }
                    ),
                    file=sys.stderr,
                )

        if writer_rejects:
            writer_rejects.close()

    if dedupe_conn:
        dedupe_conn.commit()
        dedupe_conn.close()

    print(
        json.dumps(
            {
                "total": total,
                "kept": kept,
                "dupes": dupes,
                "bad": bad,
                "missing": missing,
                "not_us": not_us,
                "low_quality": low_quality,
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
