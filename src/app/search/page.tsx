"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DirectoryOfficer from "@/components/DirectoryOfficer";
import { getAllOffices, getAllOfficers, getAllEmployees } from "@/lib/data";
import { officeSearchRank, officerSearchRank } from "@/lib/search-utils";

const offices = getAllOffices();
const officeById = new Map(offices.map(office => [office.id, office] as const));
const allPeople = [...getAllOfficers(), ...getAllEmployees()];

function SearchContent() {
  const params = useSearchParams();
  const query = params.get("q") || "";

  const results = useMemo(() => {
    if (!query.trim()) return { officeHits: [], peopleHits: [] };
    const officeHits = offices.map(office => ({ office, rank: officeSearchRank(query, office) }))
      .filter(item => item.rank >= 0)
      .sort((a, b) => a.rank - b.rank || a.office.sort - b.office.sort);
    const matchedOfficeIds = new Set(officeHits.map(item => item.office.id));
    const peopleHits = allPeople.flatMap(person => {
      const office = officeById.get(person.officeId);
      if (!office) return [];
      const rank = officerSearchRank(query, person, office);
      if (rank < 0 && !matchedOfficeIds.has(office.id)) return [];
      return [{ person, office, rank: matchedOfficeIds.has(office.id) ? Math.min(rank < 0 ? 2 : rank, 2) : rank }];
    }).sort((a, b) => a.rank - b.rank || a.person.name.localeCompare(b.person.name, "bn"));
    return { officeHits, peopleHits };
  }, [query]);

  const totalPeople = results.peopleHits.length;
  return (
    <main className="search-page search-results-page mx-auto max-w-7xl px-4 py-6">
      <div className="search-results-heading">
        <h1>সার্চের ফলাফল</h1>
        {query && <p>“{query}” — {results.officeHits.length.toLocaleString("bn-BD")}টি দপ্তর · {totalPeople.toLocaleString("bn-BD")} জন কর্মকর্তা ও কর্মচারী</p>}
      </div>
      {!query.trim() ? <p className="search-empty">অনুসন্ধানের জন্য উপরের সার্চ ঘরে নাম, পদবী বা দপ্তরের নাম লিখুন।</p> : <>
        {results.officeHits.length > 0 && <section className="search-office-results" aria-label="দপ্তরসমূহ">
          <h2 className="search-section-title">🏢 দপ্তরসমূহ ({results.officeHits.length.toLocaleString("bn-BD")})</h2>
          {results.officeHits.map(({ office }) => <article key={office.id} className="search-office-card">
            <Link href={"/office/" + office.slug} className="search-office-link"><span aria-hidden="true">🏢 </span>{office.name}</Link>
            <p>{[office.nameEn, office.upazila, office.district, office.division, office.kind].filter(Boolean).join(" · ")}</p>
          </article>)}
        </section>}
        {results.peopleHits.length > 0 ? <section className="search-results-list" aria-label="কর্মকর্তা ও কর্মচারী">
          <h2 className="search-section-title">👥 কর্মকর্তা ও কর্মচারী ({totalPeople.toLocaleString("bn-BD")} জন)</h2>
          {results.peopleHits.map(({ person, office }) => <DirectoryOfficer
            key={person.id}
            p={person}
            officeName={office.name}
            officeHref={"/office/" + office.slug}
            showMobilePreview
          />)}
        </section> : results.officeHits.length === 0 ? <p className="search-empty">কোনো মিল পাওয়া যায়নি। নামের আরও নির্দিষ্ট অংশ বা বাংলা/ইংরেজি বানান দিয়ে চেষ্টা করুন।</p> : null}
      </>}
    </main>
  );
}

export default function SearchPage() {
  return <Suspense fallback={<main className="search-page mx-auto max-w-7xl px-4 py-6"><p>সার্চের ফলাফল লোড হচ্ছে…</p></main>}><SearchContent /></Suspense>;
}
