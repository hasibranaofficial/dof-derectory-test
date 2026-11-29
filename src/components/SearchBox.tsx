"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAllOffices, getAllOfficers } from "@/lib/data";
import { officerSearchRank } from "@/lib/search-utils";

const offices = getAllOffices();
const officeById = new Map(offices.map(office => [office.id, office] as const));
const allOfficers = getAllOfficers();

export function SearchBox() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(false);
  const [suggestionQuery, setSuggestionQuery] = useState("");

  // Keep keystrokes responsive; run the full-directory matcher only after typing pauses.
  useEffect(() => {
    const timer = window.setTimeout(() => setSuggestionQuery(query), 180);
    return () => window.clearTimeout(timer);
  }, [suggestionQuery]);

  const suggestions = useMemo(() => {
    if (Array.from(suggestionQuery.trim()).length < 2) return [];
    return allOfficers.flatMap(person => {
      const office = officeById.get(person.officeId);
      if (!office) return [];
      const rank = officerSearchRank(suggestionQuery, person, office);
      return rank < 0 ? [] : [{ person, office, rank }];
    }).sort((a, b) => a.rank - b.rank || a.person.name.localeCompare(b.person.name, "bn"))
      .slice(0, 12);
  }, [query]);

  function submitSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = query.trim();
    if (!value) return;
    setActive(false);
    router.push("/search?q=" + encodeURIComponent(value));
  }

  return (
    <div className="relative" role="search">
      <form className="search-form" onSubmit={submitSearch}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input name="q" value={query} onChange={e => { setQuery(e.target.value); setActive(true); }}
          onFocus={() => setActive(true)} onKeyDown={e => { if (e.key === "Escape") setActive(false); }}
          placeholder="নাম, পদবি বা ক্যাডার আইডি দিয়ে খুঁজুন" aria-label="খুঁজুন" autoComplete="off"
          aria-expanded={active && query.trim().length >= 2} />
        {query && <button type="button" className="search-clear" aria-label="মুছুন" onClick={() => { setQuery(""); setActive(false); }}>×</button>}
        <button type="submit" className="search-submit" aria-label="সার্চ করুন" title="সার্চ করুন">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </button>
      </form>
      {active && Array.from(query.trim()).length >= 2 && (
        <div className="search-results absolute left-0 right-0 top-full z-50 mt-1 max-h-96 overflow-y-auto rounded-xl border shadow-xl">
          {suggestions.length ? suggestions.map(({ person, office }) => (
            <Link key={person.id} href={"/office/" + office.slug} onClick={() => setActive(false)}
              className="search-suggestion flex items-center gap-3 border-b px-4 py-3 last:border-0">
              {person.photo ? <img className="search-suggestion-avatar" src={person.photo} alt="" loading="lazy" /> :
                <span className="search-suggestion-avatar search-suggestion-avatar-fallback">{(person.name || "?").charAt(0)}</span>}
              <span className="min-w-0">
                <span className="search-suggestion-name block font-semibold">{person.name || "নাম প্রদর্শিত নয়"}</span>
                {person.designation && <span className="search-suggestion-designation block text-sm">{person.designation}</span>}
                <span className="search-suggestion-office block text-xs">{office.name}</span>
              </span>
            </Link>
          )) : <p className="px-4 py-3 text-sm">কোনো মিল পাওয়া যায়নি।</p>}
        </div>
      )}
    </div>
  );
}
