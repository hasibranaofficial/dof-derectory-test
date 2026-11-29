import { normalizeText, normDigits, skeleton, tokenize, EN_BN } from "@/lib/translit";

type SearchableOfficer = {
  name?: string | null; designation?: string | null; branch?: string | null;
  mobile?: string | null; phone?: string | null;
};
type SearchableOffice = {
  name?: string | null; nameEn?: string | null; district?: string | null;
  upazila?: string | null; division?: string | null;
};

function tokenMatches(queryToken: string, candidateToken: string): boolean {
  const q = normalizeText(queryToken);
  const c = normalizeText(candidateToken);
  if (!q || !c) return false;
  if (c === q || (Array.from(q).length >= 2 && c.startsWith(q))) return true;
  const qKey = skeleton(q);
  const cKey = skeleton(c);
  return qKey.length >= 3 && cKey.length >= qKey.length && cKey.startsWith(qKey);
}

function fieldMatches(query: string, field?: string | null): boolean {
  if (!field) return false;
  const queryTokens = tokenize(query);
  const candidateTokens = tokenize(field);
  if (!queryTokens.length || !candidateTokens.length) return false;
  return queryTokens.every(token => {
    const variants = [token, ...(EN_BN[token] ?? [])];
    return variants.some(variant => candidateTokens.some(candidate => tokenMatches(variant, candidate)));
  });
}

export function officerSearchRank(query: string, person: SearchableOfficer, office: SearchableOffice): number {
  const q = normalizeText(normDigits(query)).trim();
  if (!q) return -1;
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 4) {
    const phoneDigits = normDigits([person.mobile, person.phone].filter(Boolean).join(" ")).replace(/\D/g, "");
    if (phoneDigits.includes(digits)) return 0;
  }
  if (fieldMatches(q, person.name)) return 0;
  if (fieldMatches(q, person.designation)) return 1;
  if (fieldMatches(q, office.name) || fieldMatches(q, office.nameEn) ||
      fieldMatches(q, office.district) || fieldMatches(q, office.upazila) ||
      fieldMatches(q, office.division)) return 2;
  if (fieldMatches(q, person.branch)) return 3;
  return -1;
}

export function parsePhoneLabel(value?: string | null) {
  const original = (value || "").trim();
  if (!original) return { display: "", number: "", label: "" };
  const normalized = normDigits(original);
  const pattern = /(?:\+?880[\s-]*1[3-9](?:[\s-]*\d){8}|01[3-9](?:[\s-]*\d){8}|1[3-9](?:[\s-]*\d){8})/;
  const match = pattern.exec(normalized);
  if (!match || match.index === undefined) return { display: original, number: "", label: original };
  const display = original.slice(match.index, match.index + match[0].length).trim();
  const number = match[0].replace(/\D/g, "");
  const label = (original.slice(0, match.index) + " " + original.slice(match.index + match[0].length))
    .replace(/[|,;]+/g, " ").replace(/\s+/g, " ").trim();
  return { display, number, label };
}

export function phoneLinks(number: string) {
  let digits = normDigits(number).replace(/\D/g, "");
  const tel = digits ? "tel:+" + digits : "";
  if (/^01[3-9]\d{8}$/.test(digits)) digits = "88" + digits;
  else if (/^1[3-9]\d{8}$/.test(digits)) digits = "880" + digits;
  return { tel, whatsapp: digits ? "https://wa.me/" + digits : "" };
}
