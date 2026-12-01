import { normalizeText, normDigits, skeleton, tokenize, EN_BN } from "@/lib/translit";

type SearchableOfficer = { name?: string | null; designation?: string | null; branch?: string | null; mobile?: string | null; phone?: string | null };
type SearchableOffice = { name?: string | null; nameEn?: string | null; district?: string | null; upazila?: string | null; division?: string | null; category?: string | null; kind?: string | null };

function tokenMatches(queryToken: string, candidateToken: string): boolean {
  const q = normalizeText(queryToken), c = normalizeText(candidateToken);
  if (!q || !c) return false;
  if (c === q || (Array.from(q).length >= 2 && c.startsWith(q))) return true;
  const qKey = skeleton(q), cKey = skeleton(c);
  return qKey.length >= 2 && cKey.length >= qKey.length && cKey.startsWith(qKey);
}

function fieldMatches(query: string, field?: string | null): boolean {
  if (!field) return false;
  const queryTokens = tokenize(query), candidateTokens = tokenize(field);
  if (!queryTokens.length || !candidateTokens.length) return false;
  return queryTokens.every(token => [token, ...(EN_BN[token] ?? [])]
    .some(variant => candidateTokens.some(candidate => tokenMatches(variant, candidate))));
}

const OFFICE_GENERIC = new Set(["মৎস্য", "দপ্তর", "কার্যালয়", "কার্যালয়ে", "অফিস", "এর", "the", "of", "office", "fisheries", "fishery", "department"]);

function queryTokensMatchAcross(query: string, fields: (string | null | undefined)[]): boolean {
  const queryTokens = tokenize(query);
  const candidates = fields.flatMap(field => tokenize(field || ""));
  if (!queryTokens.length || !candidates.length) return false;
  return queryTokens.every(token => [token, ...(EN_BN[token] ?? [])]
    .some(variant => candidates.some(candidate => tokenMatches(variant, candidate))));
}

export function officeSearchRank(query: string, office: SearchableOffice): number {
  const q = normalizeText(normDigits(query)).trim();
  if (!q) return -1;
  const tokens = tokenize(q);
  const meaningful = tokens.filter(t => !OFFICE_GENERIC.has(t));
  if (!queryTokensMatchAcross(q, [office.name, office.nameEn, office.district, office.upazila, office.division])) return -1;
  const nameMatch = fieldMatches(q, office.name) || fieldMatches(q, office.nameEn);
  const locationMatch = meaningful.length > 0 && queryTokensMatchAcross(meaningful.join(" "), [office.name, office.nameEn, office.district, office.upazila, office.division]);
  // When a district name is searched, show its district fisheries office first,
  // then upazila offices, then farms/institutes and other offices.
  const locationTier = office.category === "districts"
    ? office.kind === "district" ? 0 : office.kind === "upazila" ? 1 : 2
    : 3;
  return locationTier * 10 + (nameMatch ? 0 : 2) - (locationMatch ? 1 : 0);
}

export function officerSearchRank(query: string, person: SearchableOfficer, office: SearchableOffice): number {
  const q = normalizeText(normDigits(query)).trim();
  if (!q) return -1;
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 4) {
    const phoneDigits = normDigits([person.mobile, person.phone].filter(Boolean).join(" ")).replace(/\D/g, "");
    if (phoneDigits.includes(digits)) return 0;
  }
  if (!queryTokensMatchAcross(q, [person.name, person.designation, person.branch, office.name, office.nameEn, office.district, office.upazila, office.division])) return -1;
  const name = fieldMatches(q, person.name);
  const designation = fieldMatches(q, person.designation);
  const officeMatch = fieldMatches(q, office.name) || fieldMatches(q, office.nameEn) ||
    fieldMatches(q, office.district) || fieldMatches(q, office.upazila) || fieldMatches(q, office.division);
  return name ? 0 : designation ? 1 : officeMatch ? 2 : 3;
}

export type PhoneEntry = { display: string; number: string; label: string };
export function parsePhoneEntries(value?: string | null): PhoneEntry[] {
  const original = (value || "").trim();
  if (!original) return [];
  const normalized = normDigits(original);
  const pattern = /(?:\+?880[\s-]*1[3-9](?:[\s-]*\d){8}|01[3-9](?:[\s-]*\d){8}|1[3-9](?:[\s-]*\d){8})/g;
  const matches = Array.from(normalized.matchAll(pattern));
  if (!matches.length) return [];
  return matches.map((match, index) => {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const nextStart = matches[index + 1]?.index ?? original.length;
    const prefix = index === 0 ? original.slice(0, start).trim() : "";
    const suffix = original.slice(end, nextStart).trim().replace(/^[,;|]+/, "").replace(/[,\s]+$/, "").trim();
    return {
      display: original.slice(start, end).trim(),
      number: match[0].replace(/\D/g, ""),
      label: [prefix, suffix].filter(Boolean).join(" ").trim(),
    };
  });
}

export function phoneLinks(number: string) {
  let digits = normDigits(number).replace(/\D/g, "");
  let telNumber = digits;
  if (/^8801[3-9]\d{8}$/.test(digits)) telNumber = "+" + digits;
  else if (/^1[3-9]\d{8}$/.test(digits)) telNumber = "0" + digits;
  const tel = telNumber ? "tel:" + telNumber : "";
  if (/^01[3-9]\d{8}$/.test(digits)) digits = "88" + digits;
  else if (/^1[3-9]\d{8}$/.test(digits)) digits = "880" + digits;
  return { tel, whatsapp: digits ? "https://wa.me/" + digits : "" };
}
