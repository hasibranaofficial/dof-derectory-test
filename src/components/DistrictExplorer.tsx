"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Upazila = { slug: string; name: string };
type District = { slug: string; name: string; upazilas: Upazila[] };
type Division = { name: string; districts: District[] };

export default function DistrictExplorer({ divisions }: { divisions: Division[] }) {
  const router = useRouter();
  const [divisionName, setDivisionName] = useState("");
  const [districtSlug, setDistrictSlug] = useState("");
  const [upazilaSlug, setUpazilaSlug] = useState("");

  const selectedDivision = useMemo(
    () => divisions.find((item) => item.name === divisionName),
    [divisions, divisionName],
  );
  const selectedDistrict = useMemo(
    () => selectedDivision?.districts.find((item) => item.slug === districtSlug),
    [selectedDivision, districtSlug],
  );

  function changeDivision(value: string) {
    setDivisionName(value);
    setDistrictSlug("");
    setUpazilaSlug("");
  }

  function changeDistrict(value: string) {
    setDistrictSlug(value);
    setUpazilaSlug("");
  }

  function changeUpazila(value: string) {
    setUpazilaSlug(value);
    if (value) router.push(`/office/${value}`);
  }

  return (
    <section className="district-explorer" aria-label="বিভাগ, জেলা ও উপজেলা নির্বাচন">
      <div className="district-explorer-intro">
        <h2>বিভাগ, জেলা ও উপজেলা নির্বাচন</h2>
        <p>প্রথমে বিভাগ, এরপর জেলা নির্বাচন করুন। সংশ্লিষ্ট উপজেলার তালিকা থেকে উপজেলা বেছে নিলে সেই কার্যালয়ের তথ্য খুলবে।</p>
      </div>

      <label className="district-select-field">
        <span>১. বিভাগ নির্বাচন করুন</span>
        <select value={divisionName} onChange={(event) => changeDivision(event.target.value)}>
          <option value="">বিভাগ বেছে নিন</option>
          {divisions.map((division) => (
            <option key={division.name} value={division.name}>
              {division.name} বিভাগ ({division.districts.length} জেলা)
            </option>
          ))}
        </select>
      </label>

      <label className="district-select-field">
        <span>২. জেলা নির্বাচন করুন</span>
        <select value={districtSlug} onChange={(event) => changeDistrict(event.target.value)} disabled={!selectedDivision}>
          <option value="">{selectedDivision ? "জেলা বেছে নিন" : "আগে বিভাগ নির্বাচন করুন"}</option>
          {selectedDivision?.districts.map((district) => (
            <option key={district.slug} value={district.slug}>
              {district.name} ({district.upazilas.length} উপজেলা)
            </option>
          ))}
        </select>
      </label>

      {selectedDistrict && (
        <div className="district-selected-office">
          <div>
            <strong>{selectedDistrict.name} জেলা মৎস্য কার্যালয়</strong>
            <span>{selectedDistrict.upazilas.length}টি উপজেলা কার্যালয়</span>
          </div>
          <Link href={`/office/${selectedDistrict.slug}`}>জেলা অফিসের তথ্য দেখুন ›</Link>
        </div>
      )}

      <label className="district-select-field">
        <span>৩. উপজেলা নির্বাচন করুন</span>
        <select value={upazilaSlug} onChange={(event) => changeUpazila(event.target.value)} disabled={!selectedDistrict || selectedDistrict.upazilas.length === 0}>
          <option value="">{selectedDistrict ? (selectedDistrict.upazilas.length ? "উপজেলা বেছে নিন" : "এই জেলায় উপজেলা তালিকা নেই") : "আগে জেলা নির্বাচন করুন"}</option>
          {selectedDistrict?.upazilas.map((upazila) => (
            <option key={upazila.slug} value={upazila.slug}>{upazila.name}</option>
          ))}
        </select>
      </label>
    </section>
  );
}
