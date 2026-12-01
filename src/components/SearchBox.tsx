"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAllOffices, getAllOfficers, getAllEmployees } from "@/lib/data";
import { officeSearchRank, officerSearchRank } from "@/lib/search-utils";
import { normDigits } from "@/lib/translit";

const offices = getAllOffices();
const officeById = new Map(offices.map(office => [office.id, office] as const));
const allPeople = [...getAllOfficers(), ...getAllEmployees()];

export function SearchBox() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(false);
  const [suggestionQuery, setSuggestionQuery] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setSuggestionQuery(query), 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const normalizedSuggestion = normDigits(suggestionQuery.trim());
  const hasThreeDigits = /[0-9]{3}/.test(normalizedSuggestion);
  const hasThreeLetters = Array.from(normalizedSuggestion).filter(char => /[A-Za-z]/.test(char) || (char >= "\u0980" && char <= "\u09FF")).length >= 3;
  const canSuggestPeople = hasThreeDigits || hasThreeLetters;

  const suggestions = useMemo(() => {
    if (!canSuggestPeople) return { offices: [], people: [] };
    const officeHits = offices.map(office => ({ office, rank: officeSearchRank(suggestionQuery, office) }))
      .filter(item => item.rank >= 0)
      .sort((a, b) => a.rank - b.rank || a.office.sort - b.office.sort)
      .slice(0, 5);
    const people = allPeople.flatMap(person => {
      const office = officeById.get(person.officeId);
      if (!office) return [];
      const rank = officerSearchRank(suggestionQuery, person, office);
      return rank < 0 ? [] : [{ person, office, rank }];
    }).sort((a, b) => a.rank - b.rank || a.person.name.localeCompare(b.person.name, "bn")).slice(0, 7);
    return { offices: officeHits, people };
  }, [suggestionQuery, canSuggestPeople]);

  function submitSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = query.trim();
    if (!value) return;
    setActive(false);
    router.push("/search?q=" + encodeURIComponent(value));
  }

  const hasSuggestions = suggestions.offices.length + suggestions.people.length > 0;
  return (
    <div className="relative" role="search">
      <form className="search-form" onSubmit={submitSearch}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input name="q" value={query} onChange={e => { setQuery(e.target.value); setActive(true); }}
          onFocus={() => setActive(true)} onKeyDown={e => { if (e.key === "Escape") setActive(false); }}
          placeholder="নাম, পদবি বা দপ্তরের নাম দিয়ে খুঁজুন" aria-label="খুঁজুন" autoComplete="off"
          aria-expanded={active && canSuggestPeople} />
        {query && <button type="button" className="search-clear" aria-label="মুছুন" onClick={() => { setQuery(""); setActive(false); }}>×</button>}
        <button type="submit" className="search-submit" aria-label="সার্চ করুন" title="সার্চ করুন">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </button>
      </form>
      {active && canSuggestPeople && (
        <div className="search-results absolute left-0 right-0 top-full z-50 mt-1 max-h-96 overflow-y-auto rounded-xl border shadow-xl">
          {hasSuggestions ? <>
            {suggestions.offices.length > 0 && <div className="search-suggestion-group">
              <p className="search-suggestion-heading">🏢 দপ্তর</p>
              {suggestions.offices.map(({ office }) => <Link key={office.id} href={"/office/" + office.slug} onClick={() => setActive(false)}
                className="search-suggestion search-suggestion-office flex items-center gap-3 border-b px-4 py-3 last:border-0">
                <span className="search-suggestion-office-icon">🏢</span>
                <span className="min-w-0"><span className="search-suggestion-name block">{office.name}</span>
                  <span className="search-suggestion-office block text-xs">{[office.upazila, office.district, office.division, office.kind].filter(Boolean).join(" · ")}</span></span>
              </Link>)}
            </div>}
            {suggestions.people.length > 0 && <div className="search-suggestion-group">
              <p className="search-suggestion-heading">👤 কর্মকর্তা ও কর্মচারী</p>
              {suggestions.people.map(({ person, office }) => <Link key={person.id} href={"/office/" + office.slug} onClick={() => setActive(false)}
                className="search-suggestion flex items-center gap-3 border-b px-4 py-3 last:border-0">
                {person.photo ? <img className="search-suggestion-avatar" src={person.photo} alt="" loading="lazy" /> :
                  <span className="search-suggestion-avatar search-suggestion-avatar-fallback">{(person.name || "?").charAt(0)}</span>}
                <span className="min-w-0"><span className="search-suggestion-name block">{person.name || "নাম প্রদর্শিত নয়"}</span>
                  {person.designation && <span className="search-suggestion-designation block text-sm">{person.designation}</span>}
                  <span className="search-suggestion-office block text-xs">{office.name}</span></span>
              </Link>)}
            </div>}
          </> : <p className="px-4 py-3 text-sm">কোনো মিল পাওয়া যায়নি।</p>}
        </div>
      )}
    </div>
  );
}
