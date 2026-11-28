#!/usr/bin/env python3
"""[refresh-employees] Pilot employee-profile refresh (run retry) for FTI Chandpur and Sylhet Division only.
Employees are stored separately from officers. A failed source never deletes old data.
"""
from __future__ import annotations
import hashlib, json, re
from pathlib import Path
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "seed.json"
PHOTO_DIR = ROOT / "public" / "photos"
UA = "DFD-Directory-Monitor/1.0 (+https://github.com/hasibranaofficial/dof-derectory-test)"
TIMEOUT = 18
SOURCES = {
    "fti-chandpur": "https://fti.chandpur.gov.bd/pages/staff-profiles",
    "div-sylhet": "https://fisheries.sylhetdiv.gov.bd/pages/staff-profiles",
}

def clean(value):
    return re.sub(r"\s+", " ", str(value or "")).strip()

def norm(value):
    return re.sub(r"[^\w\u0980-\u09ff]+", "", clean(value).lower())

def fetch(url):
    response = requests.get(url, headers={"User-Agent": UA, "Accept": "text/html"}, timeout=TIMEOUT)
    response.raise_for_status()
    return response

def save_photo(url):
    if not url:
        return ""
    try:
        response = requests.get(url, headers={"User-Agent": UA}, timeout=TIMEOUT)
        response.raise_for_status()
        content = response.content
        if not content or len(content) > 3 * 1024 * 1024:
            return ""
        mime = response.headers.get("content-type", "").lower()
        ext = ".jpg" if "jpeg" in mime or content[:3] == b"\xff\xd8\xff" else ".png" if "png" in mime or content.startswith(b"\x89PNG") else ".webp" if "webp" in mime or (content[:4] == b"RIFF" and content[8:12] == b"WEBP") else ""
        if not ext:
            return ""
        PHOTO_DIR.mkdir(parents=True, exist_ok=True)
        name = hashlib.sha256(url.encode()).hexdigest()[:24] + ext
        (PHOTO_DIR / name).write_bytes(content)
        return "/photos/" + name
    except Exception:
        return ""

def parse_page(html, page_url):
    soup = BeautifulSoup(html, "html.parser")
    people = []
    for row in soup.select("table tr"):
        cells = [clean(c.get_text(" ", strip=True)) for c in row.find_all(["td", "th"], recursive=False)]
        if len(cells) < 3:
            continue
        # Official staff-profiles table: serial, name, designation, office, email, mobile, photo, action.
        name = cells[1] if len(cells) > 1 else ""
        designation = cells[2] if len(cells) > 2 else ""
        if len(name) < 4 or len(designation) < 3:
            continue
        if not re.search(r"[\u0980-\u09ffA-Za-z]", name) or re.search(r"^(নাম|name)$", name, re.I):
            continue
        if re.search(r"^(পদবি|designation)$", designation, re.I):
            continue
        email_match = re.search(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", " ".join(cells))
        phone_match = re.search(r"(?:\+?৮৮০|\+?880|0|০)[\d০-৯ +()-]{7,}", " ".join(cells))
        detail = ""
        for a in row.find_all("a", href=True):
            href = urljoin(page_url, a["href"])
            if "staff-profiles/" in href or clean(a.get_text(" ", strip=True)) in ("দেখুন", "View"):
                detail = href
                break
        people.append({
            "name": name, "designation": designation,
            "email": email_match.group(0) if email_match else "",
            "mobile": re.sub(r"[^\d০-৯+()-]", "", phone_match.group(0)) if phone_match else "",
            "phone": "", "room": "", "fax": "", "bcs": "", "joined": "",
            "branch": "", "photo": "", "_profile_url": detail
        })
    # Remove duplicate table rows without merging people with officer records.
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
        candidates = []
        for selector in ("main img", "article img", ".content img", ".page-content img", "img"):
            for img in soup.select(selector):
                for attr in ("src", "data-src", "data-original", "data-lazy-src"):
                    src = clean(img.get(attr))
                    if src and not src.startswith("data:"):
                        absolute = urljoin(response.url, src)
                        if "objectstorage" in absolute or "gov.bd" in absolute or "fisheries" in absolute:
                            candidates.append(absolute)
                            break
            if candidates:
                break
        return candidates[0] if candidates else ""
    except Exception:
        return ""

def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    offices = {o.get("slug"): o for o in data}
    report = {"pilot_sources": {}, "new_employees": 0, "updated_employees": 0, "photos_saved": 0}
    changed = False
    for slug, url in SOURCES.items():
        office = offices.get(slug)
        if not office:
            report["pilot_sources"][slug] = {"status": "office_not_found"}
            continue
        try:
            response = fetch(url)
            fresh = parse_page(response.text, response.url)
            if not fresh:
                report["pilot_sources"][slug] = {"status": "no_employee_rows_found", "url": url}
                continue
            current = office.setdefault("employees", [])
            by_key = {}
            for old in current:
                by_key.setdefault(norm(old.get("name")), []).append(old)
            for person in fresh:
                photo_url = profile_photo(person.pop("_profile_url", ""))
                photo = save_photo(photo_url) if photo_url else ""
                if photo:
                    person["photo"] = photo
                    report["photos_saved"] += 1
                key = norm(person["name"])
                matches = by_key.get(key, [])
                if len(matches) == 1:
                    old = matches[0]
                    for field in ("designation", "email", "mobile", "photo"):
                        if person.get(field):
                            if old.get(field) != person[field]:
                                old[field] = person[field]
                                changed = True
                                report["updated_employees"] += 1
                elif not matches:
                    current.append(person)
                    by_key.setdefault(key, []).append(person)
                    changed = True
                    report["new_employees"] += 1
            report["pilot_sources"][slug] = {"status": "ok", "rows_found": len(fresh), "url": response.url}
        except Exception as exc:
            # Keep all previously stored employee records when a source is unavailable.
            report["pilot_sources"][slug] = {"status": type(exc).__name__, "url": url}
    if changed:
        DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    report_path = ROOT / "data" / "employee-refresh.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
