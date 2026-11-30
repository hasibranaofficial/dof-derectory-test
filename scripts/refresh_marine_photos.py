#!/usr/bin/env python3
"""Repair missing locally mirrored portraits for the two marine fisheries offices."""
# Trigger the targeted workflow after every intentional repair-code change.
from __future__ import annotations
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import daily_refresh
import refresh_employees
DATA = ROOT / "data" / "seed.json"
REPORT = ROOT / "data" / "marine-photo-refresh.json"
TARGETS = {"marine", "mfsmu"}
def norm(value):
    return daily_refresh.norm(value)
def local_file_exists(value):
    return bool(value and value.startswith("/photos/") and (ROOT / "public" / value.lstrip("/")).is_file())
def match_record(records, fresh):
    key = norm(fresh.get("name"))
    matches = [p for p in records if norm(p.get("name")) == key]
    exact = [p for p in matches if norm(p.get("designation")) == norm(fresh.get("designation"))]
    if len(exact) == 1:
        return exact[0]
    return matches[0] if len(matches) == 1 else None
def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    report = {"offices": {}, "officers_updated": 0, "employees_updated": 0, "photos_saved": 0}
    changed = False
    for office in data:
        slug = office.get("slug")
        if slug not in TARGETS:
            continue
        item = {"officers_found": 0, "officer_photos_updated": 0, "employees_found": 0,
                "employee_photos_updated": 0, "officer_status": "", "employee_status": ""}
        _, fresh_officers, status, http = daily_refresh.fetch_office(office)
        item["officer_status"], item["officer_http"] = status, http
        item["officers_found"] = len(fresh_officers)
        current_officers = office.setdefault("officers", [])
        for fresh in fresh_officers:
            target = match_record(current_officers, fresh)
            photo = fresh.get("photo", "")
            if target and local_file_exists(photo) and target.get("photo") != photo:
                target["photo"] = photo
                item["officer_photos_updated"] += 1
                report["officers_updated"] += 1
                changed = True
        _, result = refresh_employees.scan_office((slug, refresh_employees.staff_url(office.get("url"))))
        item["employee_status"] = result.get("status", "")
        fresh_employees = result.get("rows", [])
        item["employees_found"] = len(fresh_employees)
        current_employees = office.setdefault("employees", [])
        for fresh in fresh_employees:
            target = match_record(current_employees, fresh)
            if not target or local_file_exists(target.get("photo", "")):
                continue
            photo_url = fresh.get("_photo_url") or refresh_employees.profile_photo(fresh.get("_profile_url", ""))
            photo = refresh_employees.save_photo(photo_url)
            if photo and local_file_exists(photo):
                target["photo"] = photo
                item["employee_photos_updated"] += 1
                report["employees_updated"] += 1
                report["photos_saved"] += 1
                changed = True
        report["offices"][slug] = item
    if changed:
        DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
if __name__ == "__main__":
    main()
