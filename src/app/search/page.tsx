"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import DirectoryOfficer from "@/components/DirectoryOfficer";
import { getAllOffices, getAllOfficers } from "@/lib/data";
import { officerSearchRank } from "@/lib/search-utils";

const offices = getAllOffices();
const officeById = new Map(offices.map(office => [office.id, office]));
const allOfficers = getAllOfficers();

function SearchContent() {
  const params = useSearchParams();
  const query = params.get("q") || "";

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return allOfficers.map(person => {
      const office = officeById.get(person.officeId);
      if (!office) return null;
      const rank = officerSearchRank(query, person, office);
      return rank < 0 ? null : { person, office, rank };
    }).filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.rank - b.rank || a.person.name.localeCompare(b.person.name, "bn"));
  }, [query]);

  return (
    <main className="search-page search-results-page mx-auto max-w-7xl px-4 py-6">
      <div className="search-results-heading">
        <h1>সার্চের ফলাফল</h1>
        {query && <p>“{query}” — মোট {results.length.toLocaleString("bn-BD")} জন কর্মকর্তা পাওয়া গেছে</p>}
      </div>
      {!query.trim() ? <p className="search-empty">অনুসন্ধানের জন্য উপরের সার্চ ঘরে নাম, পদবী বা দপ্তরের নাম লিখুন।</p> :
        results.length ? <section className="search-results-list" aria-label="সকল কর্মকর্তা">
          {results.map(({ person, office }) => <DirectoryOfficer
            key={person.id}
            p={person}
            officeName={office.name}
            officeHref={"/office/" + office.slug}
            showMobilePreview
          />)}
        </section> : <p className="search-empty">কোনো কর্মকর্তা পাওয়া যায়নি। নামের আরও নির্দিষ্ট অংশ বা বাংলা/ইংরেজি বানান দিয়ে চেষ্টা করুন।</p>}
    </main>
  );
}

export default function SearchPage() {
  return <Suspense fallback={<main className="search-page mx-auto max-w-7xl px-4 py-6"><p>সার্চের ফলাফল লোড হচ্ছে…</p></main>}><SearchContent /></Suspense>;
}
