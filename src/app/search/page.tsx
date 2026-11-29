"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import seed from "../../../data/seed.json";
import { normalizeText, normDigits, skeleton, tokenize, EN_BN } from "@/lib/translit";

type Raw = typeof seed[number];

function fuzzyWordMatch(query: string, candidate: string): boolean {
  const q = normalizeText(query).trim();
  const c = normalizeText(candidate).trim();
  if (!q || !c) return false;
  if (c.includes(q) || q.includes(c)) return true;

  const qs = skeleton(q);
  const cs = skeleton(c);
  if (!qs || !cs) return false;

  // Prefix in either direction supports both short partial names and
  // longer place names containing a shorter officer name (e.g. ফরিদ/ফরিদপুর).
  if (qs.length >= 2 && cs.length >= 2 && (qs.startsWith(cs) || cs.startsWith(qs))) return true;
  // Internal partial match for longer inputs, avoiding noisy 1-character matches.
  return qs.length >= 4 && cs.length >= 4 && (qs.includes(cs) || cs.includes(qs));
}

function fuzzyMatch(query: string, fields: Array<string | null | undefined>): boolean {
  const queryTokens = tokenize(query);
  if (!queryTokens.length) return false;
  const candidateTokens = fields.filter((value): value is string => typeof value === "string" && Boolean(value)).flatMap(value => tokenize(value));
  return queryTokens.every(token => {
    const alternatives = [token, ...(EN_BN[token] ?? [])];
    return alternatives.some(alt => candidateTokens.some(candidate => fuzzyWordMatch(alt, candidate)));
  });
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const q = normalizeText(normDigits(query)).trim();

  const results = useMemo(() => {
    if (!q) return { offices: [], officers: [], totalOffices: 0, totalOfficers: 0 };
    const rows = seed as Raw[];
    const offices = rows.filter(o => fuzzyMatch(q, [
      o.name, o.name_en, o.district, o.upazila, o.division, o.category,
    ]));
    const officers = rows.flatMap(o => (o.officers ?? [])
      .filter(p => fuzzyMatch(q, [
        p.name, p.designation, p.branch, p.email, p.phone, p.mobile, p.bcs,
        o.name, o.name_en, o.district, o.upazila, o.division,
      ]))
      .map((p, i) => ({ p, o, i })));
    return {
      offices: offices.slice(0, 80),
      officers: officers.slice(0, 160),
      totalOffices: offices.length,
      totalOfficers: officers.length,
    };
  }, [q]);

  return <>
    <main className="search-page mx-auto max-w-7xl px-4 py-6">
      <div className="mb-5 rounded-2xl bg-emerald-800 p-4">
        <form onSubmit={e => { e.preventDefault(); }} className="flex gap-2">
          <input value={query} onChange={e => setQuery(e.target.value)} autoFocus
            placeholder="বাংলা/ইংরেজিতে নাম, দপ্তর, জেলা বা উপজেলা লিখুন"
            className="min-w-0 flex-1 rounded-lg px-4 py-3 text-slate-900" />
          <button className="rounded-lg bg-amber-400 px-5 font-semibold text-emerald-950">খুঁজুন</button>
        </form>
        <p className="mt-2 text-xs text-emerald-100">
          আংশিক বা পূর্ণ নাম লিখুন। বাংলা-ইংরেজি বানান ও কাছাকাছি উচ্চারণের মিলও খোঁজা হবে।
        </p>
      </div>

      {!q ? <p className="text-slate-500">অনুসন্ধানের জন্য লিখুন।</p> : <>
        <p className="mb-4 text-sm text-slate-600">
          “{query}” — {results.totalOffices.toLocaleString("bn-BD")}টি দপ্তর এবং {results.totalOfficers.toLocaleString("bn-BD")} জন কর্মকর্তা পাওয়া গেছে।
        </p>

        {results.offices.length > 0 && <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold text-sky-900">দপ্তরসমূহ ({results.totalOffices.toLocaleString("bn-BD")})</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {results.offices.map(o => <div key={o.slug} className="search-office-card rounded-xl border bg-white p-3">
              <Link href={`/office/${o.slug}`} className="font-semibold hover:text-emerald-700">{o.name}</Link>
              {(o.district || o.upazila) && <p className="mt-1 text-xs text-slate-500">{[o.upazila,o.district].filter(Boolean).join(" · ")}</p>}
            </div>)}
          </div>
        </section>}

        {results.officers.length > 0 && <section>
          <h2 className="mb-3 text-lg font-bold text-emerald-900">কর্মকর্তা-কর্মচারী ({results.totalOfficers.toLocaleString("bn-BD")})</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {results.officers.map(({p,o,i}) => <article key={o.slug+"-"+i} className="search-officer-card flex gap-3 rounded-xl border bg-white p-3">
              <div className="min-w-0">
                <div className="search-officer-name font-semibold">{p.name || "নাম প্রদর্শিত নয়"}</div>
                <div className="search-officer-designation text-sm">{p.designation}</div>
                <Link className="search-officer-office text-xs hover:underline" href={`/office/${o.slug}`}>{o.name}</Link>
                {p.mobile && <div className="text-sm">{p.mobile}</div>}
                {p.email && <div className="text-sm">{p.email}</div>}
              </div>
            </article>)}
          </div>
        </section>}

        {!results.offices.length && !results.officers.length && <p className="rounded-xl border bg-white p-5 text-slate-600">কোনো মিল পাওয়া যায়নি। নামের অন্য বানান বা ছোট অংশ লিখে চেষ্টা করুন।</p>}
      </>}
    </main>
  </>;
}
