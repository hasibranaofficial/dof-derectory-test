import { farmNameBn } from "@/lib/farm-name";
import Link from "next/link";
import { notFound } from "next/navigation";
import { groupBy, OfficeCard } from "@/components/ui";
import DistrictExplorer from "@/components/DistrictExplorer";
import { CATEGORIES, categoryBySlug, getOfficesByCategory } from "@/lib/data";

export const dynamicParams = false;
export function generateStaticParams() {
  return CATEGORIES.filter((category) => category.slug !== "hq").map((category) => ({ cat: category.slug }));
}

const DIV_ORDER = ["ঢাকা", "চট্টগ্রাম", "খুলনা", "রাজশাহী", "রংপুর", "বরিশাল", "ময়মনসিংহ", "সিলেট"];
const divRank = (d: string | null) => {
  const i = DIV_ORDER.indexOf(d ?? "");
  return i < 0 ? 99 : i;
};
const cleanDistrictName = (value: string | null | undefined) =>
  (value ?? "")
    .normalize("NFKC")
    .replace(/^\s*(?:জেলা\s*)?মৎস্য\s*কর্মকর্তা(?:র)?\s*(?:কার্যাল[য়য়]|অফিস)\s*[,ঃ:\-]?\s*/u, "")
    .replace(/জেলা\s*মৎস্য\s*কর্মকর্তার?\s*(?:কার্যাল[য়য়]|অফিস)/gu, "")
    .replace(/মৎস্য\s*কর্মকর্তার?\s*(?:কার্যাল[য়য়]|অফিস)/gu, "")
    .replace(/[।,،;:：-]/g, " ")
    .replace(/\s+/gu, " ")
    .replace(/^জেলা\s*/u, "")
    .trim();

const districtNameForOffice = (office: { district?: string | null; name: string }) => {
  const fromDistrict = cleanDistrictName(office.district);
  if (fromDistrict && !/(মৎস্য|কর্মকর্তা|কার্যাল|অফিস)/u.test(fromDistrict)) return fromDistrict;
  const parts = office.name.split(/[,،]/u).map((part) => part.trim()).filter(Boolean);
  return cleanDistrictName(parts.at(-1) || office.name);
};

const districtKey = (value: string | null | undefined) =>
  cleanDistrictName(value)
    .replace(/জেলা/gu, "")
    .replace(/\s+/gu, "")
    .replace(/[।,،;:：.\-]/g, "")
    .replace(/[ণন]/g, "ন")
    .replace(/[ড়ড়]/g, "র")
    .replace(/[য়য়]/g, "য়")
    .toLowerCase();

export default async function CategoryPage({ params }: { params: Promise<{ cat: string }> }) {
  const { cat: slug } = await params;
  const cat = categoryBySlug(slug);
  if (!cat) notFound();
  const rows = await getOfficesByCategory(slug);

  let body;
  if (slug === "districts") {
    const districts = rows.filter((r) => r.office.kind === "district");
    const upazilas = rows.filter((r) => r.office.kind === "upazila");
    const upByDist = new Map<string, typeof upazilas>();
    for (const item of upazilas) {
      const key = districtKey(districtNameForOffice(item.office));
      if (!upByDist.has(key)) upByDist.set(key, []);
      upByDist.get(key)!.push(item);
    }
    const divisions = groupBy(districts, (r) => r.office.division ?? "অন্যান্য")
      .map(([name, list]) => ({
        name,
        districts: list.map(({ office }) => ({
          slug: office.slug,
          name: districtNameForOffice(office),
          upazilas: (upByDist.get(districtKey(districtNameForOffice(office))) ?? []).map(({ office: upazila }) => ({
            slug: upazila.slug,
            name: upazila.upazila || cleanDistrictName(upazila.name),
          })),
        })),
      }))
      .sort((a, b) => divRank(a.name === "অন্যান্য" ? null : a.name) - divRank(b.name === "অন্যান্য" ? null : b.name));
    body = <DistrictExplorer divisions={divisions} />;
  } else if (slug === "farms") {
    const byDiv = groupBy(rows, (r) => r.office.division ?? "অন্যান্য").sort((a, b) => divRank(a[0]) - divRank(b[0]));
    body = byDiv.map(([div, list]) => (
      <section key={div} className="district-division">
        {div !== "অন্যান্য" && (
          <h2 className="district-division-heading">
            <span>{div} বিভাগ</span>
            <span className="district-division-count">{list.length}টি খামার</span>
          </h2>
        )}
        <div className="district-grid">
          {list.map(({ office, staffCount }) => (
            <article key={office.id} className="district-card">
              <div className="district-card-top">
                <Link href={`/office/${office.slug}`} className="district-card-title">
                  {farmNameBn(office.name)}
                </Link>
                <span className="district-staff-count inline-flex items-center gap-1.5" title="মোট কর্মকর্তা ও কর্মচারী">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  {staffCount.toLocaleString("bn-BD")} জন
                </span>
              </div>
              <p className="district-card-caption">
                মৎস্য খামার{office.district ? ` · জেলা: ${office.district}` : ""}
              </p>
            </article>
          ))}
        </div>
      </section>
    ));
  } else {
    body = (
      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.map(({ office, staffCount }) => (
          <OfficeCard key={office.id} office={office} count={staffCount} />
        ))}
      </div>
    );
  }

  return (
    <>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <h1 className="text-2xl font-bold text-emerald-950">{cat.label}</h1>
        <p className="text-sm text-slate-600">
          {cat.desc} · মোট {rows.length}টি দপ্তর
        </p>
        {body}
      </main>
    </>
  );
}
