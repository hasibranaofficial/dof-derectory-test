"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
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
  if (qs.length >= 2 && cs.length >= 2 && (qs.startsWith(cs) || cs.startsWith(qs))) return true;
  return qs.length >= 4 && cs.length >= 4 && (qs.includes(cs) || cs.includes(qs));
}

function fuzzyMatch(query: string, fields: Array<string | null | undefined>): boolean {
  const queryTokens = tokenize(query);
  if (!queryTokens.length) return false;
  const candidateTokens = fields.filter((value): value is string => typeof value === "string" && Boolean(value))
    .flatMap(value => tokenize(value));
  return queryTokens.every(token => {
    const alternatives = [token, ...(EN_BN[token] ?? [])];
    return alternatives.some(alt => candidateTokens.some(candidate => fuzzyWordMatch(alt, candidate)));
  });
}

function whatsappUrl(value: string) {
  let number = normDigits(value).replace(/\\D/g, "");
  if (/^01\\d{9}$/.test(number)) number = "88" + number;
  else if (/^1\\d{9}$/.test(number)) number = "880" + number;
  return number ? "https://wa.me/" + number : "";
}

function SearchContent() {
  const params = useSearchParams();
  const query = params.get("q") || "";
  const q = normalizeText(normDigits(query)).trim();

  const officers = useMemo(() => {
    if (!q) return [];
    const rows = seed as Raw[];
    return rows.flatMap(o => (o.officers ?? [])
      .filter(p => fuzzyMatch(q, [
        p.name, p.designation, p.branch, p.email, p.phone, p.mobile, p.bcs,
        o.name, o.name_en, o.district, o.upazila, o.division,
      ]))
      .map((p, i) => ({ p, o, key: o.slug + "|" + i + "|" + (p.name || "") })));
  }, [q]);

  return (
    <main className="search-page search-results-page mx-auto max-w-7xl px-4 py-6">
      <div className="search-results-heading">
        <h1>সার্চের ফলাফল</h1>
        {query && <p>“{query}” — মোট {officers.length.toLocaleString("bn-BD")} জন কর্মকর্তা পাওয়া গেছে</p>}
      </div>

      {!q ? <p className="search-empty">অনুসন্ধানের জন্য উপরের সার্চ ঘরে নাম, পদবী বা দপ্তরের নাম লিখুন।</p> : officers.length ? (
        <section className="search-results-list" aria-label="সকল কর্মকর্তা">
          {officers.map(({ p, o, key }) => {
            const mobile = p.mobile ? normDigits(p.mobile) : "";
            const wa = mobile ? whatsappUrl(mobile) : "";
            return (
              <article className="search-result-row" key={key}>
                <div className="search-result-main">
                  <div className="search-result-name">{p.name || "নাম প্রদর্শিত নয়"}</div>
                  <div className="search-result-designation">{p.designation || "পদবী উল্লেখ নেই"}</div>
                  <Link className="search-result-office" href={"/office/" + o.slug}>{o.name}</Link>
                </div>
                <div className="search-result-contact">
                  {mobile ? <a className="search-result-mobile" href={"tel:" + mobile.replace(/[^\\d+]/g, "")}>{mobile}</a> : <span className="search-result-no-mobile">মোবাইল নম্বর নেই</span>}
                  {wa && <a className="search-result-whatsapp" href={wa} target="_blank" rel="noopener noreferrer" aria-label={p.name + " কে WhatsApp করুন"} title="WhatsApp-এ মেসেজ করুন">
                    <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16.02 3.2A12.7 12.7 0 0 0 5.1 22.38L3.4 28.6l6.37-1.67A12.7 12.7 0 1 0 16.02 3.2Zm0 23.1c-2 0-3.96-.54-5.67-1.57l-.4-.24-3.78.99 1.01-3.68-.26-.42a10.5 10.5 0 1 1 9.1 4.92Zm5.76-7.86c-.31-.16-1.83-.9-2.12-1-.28-.1-.49-.16-.7.16-.2.31-.8 1-1 1.2-.18.2-.36.23-.67.08-.31-.16-1.3-.48-2.47-1.5-.91-.81-1.52-1.82-1.7-2.13-.18-.31-.02-.48.14-.64.14-.14.31-.36.47-.54.16-.18.2-.31.31-.52.1-.2.05-.39-.03-.55-.08-.15-.7-1.68-.96-2.3-.25-.6-.5-.52-.7-.53h-.6c-.2 0-.54.08-.82.39-.28.31-1.08 1.05-1.08 2.57s1.1 2.98 1.26 3.19c.15.2 2.16 3.3 5.23 4.63.73.31 1.3.5 1.74.64.73.23 1.4.2 1.93.12.59-.09 1.83-.75 2.09-1.48.26-.72.26-1.34.18-1.47-.08-.13-.28-.2-.59-.36Z"/></svg>
                  </a>}
                </div>
              </article>
            );
          })}
        </section>
      ) : <p className="search-empty">কোনো কর্মকর্তা পাওয়া যায়নি। নামের অন্য বানান বা ছোট অংশ লিখে আবার চেষ্টা করুন।</p>}
    </main>
  );
}

export default function SearchPage() {
  return <Suspense fallback={<main className="search-page mx-auto max-w-7xl px-4 py-6"><p>সার্চের ফলাফল লোড হচ্ছে…</p></main>}><SearchContent /></Suspense>;
}
