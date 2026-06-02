from __future__ import annotations

import argparse
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any


SEARCH_URL = "https://api.elsevier.com/content/search/scopus"
ABSTRACT_EID_URL = "https://api.elsevier.com/content/abstract/eid/{eid}"
ABSTRACT_DOI_URL = "https://api.elsevier.com/content/abstract/doi/{doi}"


PAPERS = [
    {
        "key": "waste_biomass_adsorption_cooling",
        "title": "Optimal Utilization of Waste Biomass for the Development of Minimal Emission Sustainable Cooling Systems",
        "aliases": [
            "Optimal Utilization of Waste Biomass Minimal Emission Sustainable Cooling Systems",
        ],
    },
    {
        "key": "ai_driven_energy_profile",
        "title": "AI-Driven Data Center Energy Profile, Power Quality, Sustainable Siting, and Energy Management: A Comprehensive Survey",
        "aliases": [
            "AI-Driven Data Center Energy Profile Power Quality Sustainable Sitting and Energy Management A Comprehensive Survey",
            "AI-Driven Data Center Energy Profile Power Quality Sustainable Siting Energy Management Comprehensive Survey",
        ],
    },
    {
        "key": "direct_to_silicon_cowos",
        "title": "Direct-to-Silicon Liquid Cooling Integrated on CoWoS Platform",
        "aliases": [
            "Direct-to-Silicon Liquid Cooling Integrated on Cowos Platform",
            "Direct to Silicon Liquid Cooling Integrated on CoWoS Platform",
        ],
    },
    {
        "key": "data_centers_prosumers",
        "title": "A review of data centers as prosumers in district energy systems: Renewable energy integration and waste heat reuse for district heating",
        "aliases": [
            "A review of data centers as prosumers in district energy systems",
            "Renewable energy integration and waste heat reuse for district heating",
        ],
    },
    {
        "key": "cooling_systems_survey",
        "title": "A survey on data center cooling systems: Technology, power consumption modeling and control strategy optimization",
        "aliases": [
            "A survey on data center cooling systems Technology power consumption modeling and control strategy optimization",
        ],
    },
    {
        "key": "immersion_cooling_review",
        "title": "The immersion cooling technology: Current and future development in energy saving",
        "aliases": [
            "The immersion cooling technology Current and future development in energy saving",
        ],
    },
]


def request_json(url: str, api_key: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(
        url,
        headers={
            "X-ELS-APIKey": api_key,
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as res:
        return json.loads(res.read().decode("utf-8", errors="replace"))


def search_by_title(title: str, api_key: str) -> dict[str, Any] | None:
    queries = [
        f'TITLE("{title}")',
        f'TITLE-ABS-KEY("{title}")',
    ]
    for query in queries:
        try:
            data = request_json(
                SEARCH_URL,
                api_key,
                {
                    "query": query,
                    "count": 1,
                    "field": "eid,dc:title,prism:doi,dc:identifier,prism:coverDate,prism:publicationName,citedby-count,dc:creator,dc:description",
                },
            )
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            if exc.code in {400, 404} and "empty" in body.lower():
                continue
            raise
        entries = data.get("search-results", {}).get("entry", [])
        if entries:
            return entries[0]
    return None


def extract_abstract(data: dict[str, Any]) -> str:
    response = data.get("abstracts-retrieval-response", {})
    core = response.get("coredata", {}) if isinstance(response, dict) else {}
    abstract = core.get("dc:description") or core.get("description") or ""
    if abstract:
        return str(abstract).strip()

    item = response.get("item", {}) if isinstance(response, dict) else {}
    bib = item.get("bibrecord", {}) if isinstance(item, dict) else {}
    head = bib.get("head", {}) if isinstance(bib, dict) else {}
    abstracts = head.get("abstracts", {}) if isinstance(head, dict) else {}
    raw = abstracts.get("abstract") if isinstance(abstracts, dict) else None
    if isinstance(raw, str):
        return raw.strip()
    if isinstance(raw, dict):
        return str(raw.get("$") or raw.get("_") or "").strip()
    return ""


def fetch_abstract(entry: dict[str, Any], api_key: str) -> str:
    eid = entry.get("eid")
    doi = entry.get("prism:doi")
    urls = []
    if eid:
        urls.append(ABSTRACT_EID_URL.format(eid=urllib.parse.quote(str(eid), safe="")))
    if doi:
        urls.append(ABSTRACT_DOI_URL.format(doi=urllib.parse.quote(str(doi), safe="")))
    for url in urls:
        data = request_json(url, api_key, {"view": "FULL"})
        abstract = extract_abstract(data)
        if abstract:
            return abstract
    return str(entry.get("dc:description") or "").strip()


def collect(api_key: str, pause: float) -> list[dict[str, Any]]:
    results = []
    for paper in PAPERS:
        entry = None
        tried = []
        for title in [paper["title"], *paper.get("aliases", [])]:
            tried.append(title)
            try:
                entry = search_by_title(title, api_key)
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
                entry = {"error": f"{type(exc).__name__}: {exc}"}
                break
            if entry:
                break
            time.sleep(pause)

        record = {
            "key": paper["key"],
            "target_title": paper["title"],
            "matched": False,
            "tried_titles": tried,
        }
        if entry and "error" not in entry:
            try:
                abstract = fetch_abstract(entry, api_key)
            except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
                abstract = str(entry.get("dc:description") or "")
                record["abstract_error"] = f"{type(exc).__name__}: {exc}"
            record.update(
                {
                    "matched": True,
                    "eid": entry.get("eid"),
                    "doi": entry.get("prism:doi"),
                    "title": entry.get("dc:title"),
                    "year": str(entry.get("prism:coverDate") or "")[:4],
                    "source": entry.get("prism:publicationName"),
                    "citedby_count": entry.get("citedby-count"),
                    "creator": entry.get("dc:creator"),
                    "abstract": abstract,
                }
            )
        elif entry and "error" in entry:
            record["error"] = entry["error"]

        results.append(record)
        print(f"[{'OK' if record['matched'] else 'MISS'}] {paper['key']} - {record.get('title') or paper['title']}")
        time.sleep(pause)
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Collect Scopus abstracts for AI data center cooling report papers.")
    parser.add_argument("--out", default="assets/data/scopus_paper_abstracts.json", help="Output JSON path.")
    parser.add_argument("--pause", type=float, default=0.35, help="Pause seconds between requests.")
    args = parser.parse_args()

    api_key = os.environ.get("SCOPUS_API_KEY", "").strip() or os.environ.get("ELSEVIER_API_KEY", "").strip()
    if not api_key:
        raise SystemExit("SCOPUS_API_KEY 환경변수를 먼저 설정하세요.")

    results = collect(api_key, args.pause)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved: {out}")


if __name__ == "__main__":
    main()
