"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import seed from "../../data/seed.json";
import { normalizeText, normDigits, skeleton, tokenize, EN_BN } from "@/lib/translit";

type Raw = typeof seed[number];
type Suggestion = { name: string; designation: string; office: string; slug: string; key: string };

function matches(query: string, fields: Array<string | null | undefined>) {
  const q = normalizeText(normDigits(query)).trim();
  if (Array.from(q).length < 3) return false;
  const tokens = tokenize(q);
  if (!tokens.length) return false;
  const candidates = fields.filter((v): v is string => typeof v === "string" && !!v.trim())
    .map(v => normalizeText(normDigits(v)));
  // Numeric searches require three consecutive matching digits; no fuzzy numeric matches.
  return tokens.every(token => {
    if (/^\d+$/.test(token)) {
      return token.length >= 3 && candidates.some(value => value.includes(token));
    }
    const alternatives = [token, ...(EN_BN[token] ?? [])];
    return alternatives.some(alt => {
      const a = normalizeText(alt);
      if (Array.from(a).length < 3) return false;
      const sk = skeleton(a);
      return candidates.some(value => {
        if (value.includes(a)) return true;
        const words = tokenize(value);
        return !!sk && words.some(word => {
          const candidate = skeleton(word);
          if (!candidate) return false;
          // For short consonant skeletons (e.g. "baki" ↔ "বাকী"),
          // require an exact whole-word match to avoid noisy false positives.
          if (sk.length <= 2) return candidate === sk;
          return candidate.length >= 3 && (candidate.includes(sk) || sk.includes(candidate));
        });
      });
    });
  });
}

export function SearchBox() {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(false);
  const suggestions = useMemo(() => {
    if (Array.from(normalizeText(query).trim()).length < 3) return [];
    const rows = seed as Raw[];
    const found: Suggestion[] = [];
    for (const office of rows) {
      for (const person of office.officers ?? []) {
        if (!matches(query, [person.name, person.designation, person.branch, person.email,
          person.phone, person.mobile, person.bcs, office.name, office.name_en,
          office.district, office.upazila, office.division])) continue;
        found.push({
          name: person.name || "নাম প্রদর্শিত নয়",
          designation: person.designation || "",
          office: office.name,
          slug: office.slug,
          key: office.slug + "|" + (person.name || "") + "|" + (person.designation || ""),
        });
        if (found.length >= 12) return found;
      }
    }
    return found;
  }, [query]);

  return (
    <div className="relative" role="search">
      <form className="search-form" onSubmit={e => e.preventDefault()}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input value={query} onChange={e => { setQuery(e.target.value); setActive(true); }}
          onFocus={() => setActive(true)} onKeyDown={e => { if (e.key === "Escape") setActive(false); }}
          placeholder="নাম, পদবি বা ক্যাডার আইডি দিয়ে খুঁজুন" aria-label="খুঁজুন" autoComplete="off"
          aria-expanded={active && query.trim().length >= 3} />
        {query && <button type="button" aria-label="মুছুন" onClick={() => { setQuery(""); setActive(false); }}>×</button>}
      </form>
      {active && Array.from(normalizeText(query).trim()).length >= 3 && (
        <div className="search-results absolute left-0 right-0 top-full z-50 mt-1 max-h-96 overflow-y-auto rounded-xl border border-slate-200 shadow-xl">
          {suggestions.length ? suggestions.map(item => (
            <Link key={item.key} href={"/office/" + item.slug}
              onClick={() => setActive(false)}
              className="block border-b border-slate-100 px-4 py-3 last:border-0 hover:bg-emerald-50">
              <span className="block font-semibold text-slate-900">{item.name}</span>
              {item.designation && <span className="block text-sm text-emerald-800">{item.designation}</span>}
              <span className="block text-xs text-slate-500">{item.office}</span>
            </Link>
          )) : <p className="px-4 py-3 text-sm text-slate-500">কোনো মিল পাওয়া যায়নি।</p>}
        </div>
      )}
    </div>
  );
}
