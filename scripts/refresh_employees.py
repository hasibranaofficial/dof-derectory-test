#!/usr/bin/env python3
"""Refresh employee profiles from each office's official /pages/staff-profiles page.

A failed, empty, or changed source never deletes previously saved employees.
Employee records remain separate from officer records and portraits are mirrored
into this repository so visitor browsers do not request Supabase Storage.
"""
from __future__ import annotations

import concurrent.futures as cf
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urljoin, urlparse

import requests
from requests.exceptions import SSLError
from urllib3.exceptions import InsecureRequestWarning
from bs4 import BeautifulSoup

requests.packages.urllib3.disable_warnings(category=InsecureRequestWarning)

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "seed.json"
PHOTO_DIR = ROOT / "public" / "photos"
REPORT = ROOT / "data" / "employee-refresh.json"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
TIMEOUT = 12
MAX_WORKERS = 10
IMAGE_LIMIT = 3 * 1024 * 1024


def clean(value):
    return re.sub(r"\s+", " ", str(value or "")).strip()


def norm(value):
    return re.sub(r"[^\w\u0980-\u09ff]+", "", clean(value).lower())


def staff_url(value):
    if not value:
        return ""
    parsed = urlparse(value.strip())
    if not parsed.scheme or not parsed.netloc:
        return ""
    return f"{parsed.scheme}://{parsed.netloc}/pages/staff-profiles"


def get_response(url, headers=None):
    headers = headers or {"User-Agent": UA, "Accept": "*/*"}
    try:
        response = requests.get(url, headers=headers, timeout=TIMEOUT)
    except SSLError:
        # Some official .gov.bd sites have incomplete certificate chains.
        # Retry only those public read-only requests without certificate validation.
        response = requests.get(url, headers=headers, timeout=TIMEOUT, verify=False)
    response.raise_for_status()
    return response


def fetch(url):
    parsed = urlparse(url)
    candidates = [url]
    if parsed.scheme == "http":
        candidates.append(url.replace("http://", "https://", 1))
    if not url.endswith("/"):
        candidates.extend([candidate + "/" for candidate in list(candidates)])
    last_error = None
    for candidate in dict.fromkeys(candidates):
        parsed_candidate = urlparse(candidate)
        headers = {
            "User-Agent": UA,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
            "Accept-Language": "bn-BD,bn;q=0.9,en-US;q=0.8,en;q=0.7",
            "Referer": f"{parsed_candidate.scheme}://{parsed_candidate.netloc}/",
            "Cache-Control": "no-cache",
        }
        try:
            return get_response(candidate, headers)
        except requests.RequestException as exc:
            last_error = exc
            if getattr(exc.response, "status_code", None) != 403:
                continue
    if last_error:
        raise last_error
    raise requests.RequestException(f"Could not fetch official page: {url}")


def image_url_from_row(row, page_url):
    image = row.find("img")
    if image:
        for attr in ("src", "data-src", "data-original", "data-lazy-src",
                     "data-original-src", "data-echo", "data-url"):
            value = clean(image.get(attr))
            if value and not value.startswith("data:"):
                return urljoin(page_url, value)
        srcset = clean(image.get("srcset") or image.get("data-srcset"))
        if srcset:
            return urljoin(page_url, srcset.split(",")[0].strip().split(" ")[0])
    for anchor in row.find_all("a", href=True):
        label = clean(anchor.get_text(" ", strip=True))
        href = urljoin(page_url, anchor["href"])
        if "staff-profiles/" in href or label.lower() in ("দেখুন", "view"):
            return ""
    return ""


def detail_url_from_row(row, page_url):
    for anchor in row.find_all("a", href=True):
        href = urljoin(page_url, anchor["href"])
        label = clean(anchor.get_text(" ", strip=True))
        if "staff-profiles/" in href or label.lower() in ("দেখুন", "view"):
            return href
    return ""


def parse_page(html, page_url):
    soup = BeautifulSoup(html, "html.parser")
    people = []
    name_header = re.compile(r"(নাম|name|কর্মচারী|কর্মকর্তা)", re.I)
    role_header = re.compile(r"(পদবি|পদবী|পদ|designation|দায়িত্ব|দায়িত্ব)", re.I)

    # Government portal pages most often expose staff in a table. Header
    # synonyms vary between offices, so accept common Bengali/English forms.
    for table in soup.find_all("table"):
        rows = table.find_all("tr")
        headers = []
        header_row = None
        for row in rows:
            cells = row.find_all(["th", "td"], recursive=False)
            labels = [clean(cell.get_text(" ", strip=True)).lower() for cell in cells]
            if any(name_header.search(label) for label in labels) and any(
                role_header.search(label) for label in labels
            ):
                headers, header_row = labels, row
                break

        if not headers:
            continue
        name_idx = next((i for i, h in enumerate(headers) if name_header.search(h)), 1)
        designation_idx = next((i for i, h in enumerate(headers) if role_header.search(h)), 2)
        email_idx = next((i for i, h in enumerate(headers) if "ইমেইল" in h or "email" in h), None)
        mobile_idx = next((i for i, h in enumerate(headers) if any(x in h for x in ("মোবাইল", "mobile", "ফোন", "phone"))), None)

        for row in rows:
            if row is header_row:
                continue
            cells = row.find_all("td", recursive=False)
            values = [clean(cell.get_text(" ", strip=True)) for cell in cells]
            if len(values) <= max(name_idx, designation_idx):
                continue
            name, designation = values[name_idx], values[designation_idx]
            if len(name) < 3 or len(designation) < 2:
                continue
            if name_header.fullmatch(name) or role_header.fullmatch(designation):
                continue
            if not re.search(r"[\u0980-\u09ffA-Za-z]", name):
                continue

            email_text = values[email_idx] if email_idx is not None and email_idx < len(values) else " ".join(values)
            email_match = re.search(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", email_text)
            mobile_text = values[mobile_idx] if mobile_idx is not None and mobile_idx < len(values) else " ".join(values)
            phone_match = re.search(r"(?:\+?৮৮০|\+?880|0|০)[\d০-৯ +()-]{7,}", mobile_text)
            people.append({
                "name": name, "designation": designation,
                "email": email_match.group(0) if email_match else "",
                "mobile": re.sub(r"[^\d০-৯+()-]", "", phone_match.group(0)) if phone_match else "",
                "phone": "", "room": "", "fax": "", "bcs": "", "joined": "",
                "branch": "", "photo": "",
                "_photo_url": image_url_from_row(row, page_url),
                "_profile_url": detail_url_from_row(row, page_url),
            })

    # Some newer portal themes render employee profiles as cards/list items,
    # not tables. Parse only clearly labelled profile containers to avoid
    # mistaking navigation links or unrelated page text for people.
    if not people:
        selectors = (
            ".staff-profile", ".staff-item", ".employee-card", ".profile-card",
            ".team-member", ".views-row", ".card", "article"
        )
        seen_nodes = set()
        for selector in selectors:
            for node in soup.select(selector):
                if id(node) in seen_nodes:
                    continue
                seen_nodes.add(id(node))
                text = clean(node.get_text(" ", strip=True))
                if len(text) < 8:
                    continue
                heading = node.find(["h2", "h3", "h4", "h5", "strong"])
                if not heading:
                    continue
                name = clean(heading.get_text(" ", strip=True))
                if len(name) < 3 or len(name) > 100:
                    continue
                designation = ""
                for child in node.find_all(["p", "span", "div", "small", "td", "label"]):
                    value = clean(child.get_text(" ", strip=True))
                    if value and role_header.search(value) and len(value) <= 140:
                        designation = re.sub(r"^(পদবি|পদবী|পদ|designation|দায়িত্ব|দায়িত্ব)\s*[:：-]?\s*", "", value, flags=re.I).strip()
                        break
                if not designation:
                    candidates = [clean(x.get_text(" ", strip=True)) for x in node.find_all(["p", "small"])]
                    designation = next((x for x in candidates if 2 < len(x) < 100 and x != name), "")
                if len(designation) < 2:
                    continue
                email_match = re.search(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", text)
                phone_match = re.search(r"(?:\+?৮৮০|\+?880|0|০)[\d০-৯ +()-]{7,}", text)
                people.append({
                    "name": name, "designation": designation,
                    "email": email_match.group(0) if email_match else "",
                    "mobile": re.sub(r"[^\d০-৯+()-]", "", phone_match.group(0)) if phone_match else "",
                    "phone": "", "room": "", "fax": "", "bcs": "", "joined": "",
                    "branch": "", "photo": "",
                    "_photo_url": image_url_from_row(node, page_url),
                    "_profile_url": detail_url_from_row(node, page_url),
                })

    unique = {}
    for person in people:
        key = (norm(person["name"]), norm(person["designation"]))
        if key[0] and key[1]:
            unique[key] = person
    return list(unique.values())

def profile_photo(profile_url):
    if not profile_url:
        return ""
    try:
        response = fetch(profile_url)
        soup = BeautifulSoup(response.text, "html.parser")
        for selector in ("main img", "article img", ".content img",
                         ".page-content img", ".view-content img", "img"):
            for img in soup.select(selector):
                for attr in ("src", "data-src", "data-original", "data-lazy-src",
                             "data-original-src", "data-echo"):
                    src = clean(img.get(attr))
                    if src and not src.startswith("data:"):
                        return urljoin(response.url, src)
        return ""
    except Exception:
        return ""


def save_photo(url):
    if not url:
        return ""
    try:
        response = get_response(url, {"User-Agent": UA, "Accept": "image/avif,image/webp,image/*,*/*;q=0.8"})
        content = response.content
        if not content or len(content) > IMAGE_LIMIT:
            return ""
        mime = response.headers.get("content-type", "").lower()
        if "jpeg" in mime or content[:3] == b"\xff\xd8\xff":
            ext = ".jpg"
        elif "png" in mime or content.startswith(b"\x89PNG"):
            ext = ".png"
        elif "webp" in mime or (content[:4] == b"RIFF" and content[8:12] == b"WEBP"):
            ext = ".webp"
        else:
            return ""
        PHOTO_DIR.mkdir(parents=True, exist_ok=True)
        name = hashlib.sha256(content).hexdigest()[:24] + ext
        target = PHOTO_DIR / name
        if not target.exists():
            target.write_bytes(content)
        return "/photos/" + name
    except Exception:
        return ""


def scan_office(item):
    slug, url = item
    if not url:
        return slug, {"status": "no_official_url", "rows": []}
    try:
        response = fetch(url)
        rows = parse_page(response.text, response.url)
        return slug, {
            "status": "ok" if rows else "no_employee_rows_found",
            "url": response.url,
            "rows": rows,
        }
    except Exception as exc:
        return slug, {"status": type(exc).__name__, "url": url, "error": clean(exc), "rows": []}


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    offices = {office.get("slug"): office for office in data}
    jobs = [(office.get("slug"), staff_url(office.get("url"))) for office in data]
    jobs = [(slug, url) for slug, url in jobs if slug]

    report = {
        "source": "/pages/staff-profiles",
        "offices_checked": len(jobs),
        "offices_with_employees": 0,
        "offices_with_errors": 0,
        "rows_found": 0,
        "new_employees": 0,
        "updated_employees": 0,
        "photos_saved": 0,
        "sources": {},
    }
    changed = False

    with cf.ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        results = list(pool.map(scan_office, jobs))

    for slug, result in results:
        office = offices.get(slug)
        if not office:
            continue
        fresh = result.pop("rows", [])
        report["sources"][slug] = result
        if result["status"] not in ("ok", "no_employee_rows_found"):
            report["offices_with_errors"] += 1
            continue
        if not fresh:
            continue

        current = office.setdefault("employees", [])
        by_name = {}
        for old in current:
            by_name.setdefault(norm(old.get("name")), []).append(old)

        added_here = 0
        for person in fresh:
            key = norm(person["name"])
            matches = by_name.get(key, [])
            old = next((entry for entry in matches
                        if norm(entry.get("designation")) == norm(person.get("designation"))), None)
            if old is None and len(matches) == 1:
                old = matches[0]
            # If the employee's name changed at source, match by a unique
            # designation within this office rather than creating a duplicate.
            if old is None:
                designation_matches = [
                    entry for entry in current
                    if norm(entry.get("designation")) == norm(person.get("designation"))
                ]
                if len(designation_matches) == 1:
                    old = designation_matches[0]

            # Prefer the current source portrait on every successful scan.
            # Content hashing detects changed images even when their URL stays the same.
            photo_url = person.get("_photo_url") or profile_photo(person.get("_profile_url", ""))
            photo = save_photo(photo_url) if photo_url else (old.get("photo", "") if old else "")
            if photo_url and photo:
                report["photos_saved"] += 1

            clean_person = {k: v for k, v in person.items() if not k.startswith("_")}
            if photo:
                clean_person["photo"] = photo

            if old is None:
                current.append(clean_person)
                by_name.setdefault(key, []).append(clean_person)
                report["new_employees"] += 1
                added_here += 1
                changed = True
            else:
                for field in ("name", "designation", "email", "mobile", "phone", "photo"):
                    value = clean_person.get(field)
                    if value and old.get(field) != value:
                        old[field] = value
                        report["updated_employees"] += 1
                        changed = True

        if current:
            report["offices_with_employees"] += 1
        report["rows_found"] += len(fresh)

    if changed:
        DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "sources"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

# Manual verification trigger: refresh both officers and employee source pages.
