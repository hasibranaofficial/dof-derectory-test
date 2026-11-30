# One-time targeted QAM portrait repair trigger [refresh-qam-photos]
#!/usr/bin/env python3
"""Mirror official QAM officer portraits locally; additive and non-destructive."""
from __future__ import annotations
import hashlib, json, re, mimetypes
from pathlib import Path
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "seed.json"
MAP = ROOT / "data" / "photo-local-map.json"
PHOTO_DIR = ROOT / "public" / "photos"
SOURCES = {
    "qam-dhaka": "https://qamdhaka.fisheries.gov.bd/pages/officers",
    "qam-khulna": "https://qamkhulna.fisheries.gov.bd/pages/officers",
    "qam-chattogram": "https://qamchattogram.fisheries.gov.bd/pages/officers",
}
UA = "DFD-QAM-Photo-Repair/1.0 (+https://github.com/hasibranaofficial/dof-derectory-test)"

def clean(v):
    return re.sub(r"\s+", " ", str(v or "")).strip()

def norm(v):
    return re.sub(r"[^\w\u0980-\u09ff]+", "", clean(v).lower())

def get_image_url(img, base):
    for attr in ("src", "data-src", "data-original", "data-lazy-src", "data-original-src", "data-echo", "data-url"):
        value = clean(img.get(attr))
        if value and not value.startswith("data:"):
            return urljoin(base, value)
    srcset = clean(img.get("srcset") or img.get("data-srcset"))
    if srcset:
        return urljoin(base, srcset.split(",")[0].strip().split()[0])
    anchor = img.find_parent("a", href=True)
    return urljoin(base, anchor["href"]) if anchor else ""

def extract_labels(node):
    labels = {}
    for tr in node.find_all("tr"):
        cells = [clean(x.get_text(" ", strip=True)) for x in tr.find_all(["th", "td"], recursive=False)]
        if len(cells) >= 2:
            labels[re.sub(r"[:：| ]", "", cells[0]).lower()] = cells[1]
    name = next((v for k, v in labels.items() if k.startswith("নাম") or k == "name"), "")
    designation = next((v for k, v in labels.items() if k.startswith(("পদবি", "পদবী", "পদ")) or k == "designation"), "")
    if name and designation:
        return name, designation
    text = clean(node.get_text(" ", strip=True))
    match = re.search(r"নাম\s*[:：|]?\s*(.*?)\s*পদব[ীি]\s*[:：|]?\s*(.*?)(?=\s*(?:অফিস|ইমেইল|ই-মেইল|ফোন|মোবাইল)\s*[:：|]|$)", text, re.I)
    if match:
        return clean(match.group(1)), clean(match.group(2))
    return "", ""

def save_image(url, slug, identity):
    try:
        response = requests.get(url, headers={"User-Agent": UA, "Accept": "image/*,*/*;q=0.8"}, timeout=25)
        response.raise_for_status()
        body = response.content
        if not body or len(body) > 4 * 1024 * 1024:
            return ""
        mime = response.headers.get("content-type", "").split(";")[0].lower()
        ext = mimetypes.guess_extension(mime) or ""
        if body.startswith(b"\xff\xd8\xff"):
            ext = ".jpg"
        elif body.startswith(b"\x89PNG\r\n\x1a\n"):
            ext = ".png"
        elif body[:4] == b"RIFF" and body[8:12] == b"WEBP":
            ext = ".webp"
        if ext not in (".jpg", ".jpeg", ".png", ".webp"):
            return ""
        PHOTO_DIR.mkdir(parents=True, exist_ok=True)
        token = hashlib.sha256((slug + "|||" + identity + "|||" + url).encode()).hexdigest()[:24]
        filename = f"qam-{slug}-{token}{ext}"
        (PHOTO_DIR / filename).write_bytes(body)
        return "/photos/" + filename
    except Exception as exc:
        print(f"IMAGE_FAIL {slug}: {type(exc).__name__}")
        return ""

def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    photo_map = json.loads(MAP.read_text(encoding="utf-8")) if MAP.exists() else {}
    offices = {office.get("slug"): office for office in data}
    report = {"offices": {}, "updated": 0, "unmatched_images": 0}
    for slug, page in SOURCES.items():
        office = offices.get(slug)
        if not office:
            report["offices"][slug] = {"status": "slug_not_found"}
            continue
        try:
            response = requests.get(page, headers={"User-Agent": UA, "Accept": "text/html"}, timeout=25)
            response.raise_for_status()
            soup = BeautifulSoup(response.text, "html.parser")
        except Exception as exc:
            report["offices"][slug] = {"status": type(exc).__name__}
            continue
        people = office.get("officers") or []
        by_name = {}
        for person in people:
            by_name.setdefault(norm(person.get("name")), []).append(person)
        local = photo_map.setdefault(slug, {})
        seen = set()
        matched = failures = 0
        for img in soup.find_all("img"):
            src = get_image_url(img, response.url)
            if not src or not re.search(r"\.(?:jpe?g|png|webp)(?:[?#]|$)", src, re.I):
                continue
            node = img
            name = designation = ""
            for _ in range(10):
                if node is None:
                    break
                name, designation = extract_labels(node)
                if name and designation:
                    break
                node = node.parent
            if not name:
                report["unmatched_images"] += 1
                continue
            candidates = by_name.get(norm(name), [])
            if len(candidates) != 1:
                report["unmatched_images"] += 1
                continue
            person = candidates[0]
            identity = f"{person.get('name','')}|||{person.get('designation','')}"
            if identity in seen:
                continue
            seen.add(identity)
            path = save_image(src, slug, identity)
            if not path:
                failures += 1
                continue
            person["photo"] = path
            local[identity] = path
            matched += 1
            report["updated"] += 1
        report["offices"][slug] = {
            "status": "ok", "images_on_source": len(soup.find_all("img")),
            "matched_and_saved": matched, "download_failures": failures,
            "officers_in_seed": len(people)
        }
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    MAP.write_text(json.dumps(photo_map, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (ROOT / "data" / "qam-photo-repair.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
