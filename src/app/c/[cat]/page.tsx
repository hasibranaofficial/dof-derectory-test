import Link from "next/link";
import { notFound } from "next/navigation";
import { groupBy, OfficeCard } from "@/components/ui";
import { CATEGORIES, categoryBySlug, getOfficesByCategory } from "@/lib/data";

export const dynamicParams = false;
export function generateStaticParams() {
  return CATEGORIES.filter((category) => category.slug !== "hq").map((category) => ({ cat: category.slug }));
}

const DIV_ORDER = ["ঢাকা", "চট্টগ্রাম", "খুলনা", "রাজশাহী", "রংপুর", "বরিশাল", "ময়মনসিংহ", "সিলেট"];

const FARM_PLACE_BN: Record<string,string> = {
"Rajbari Sadar":"রাজবাড়ী সদর","Pangsha":"পাংশা","Baliakandi":"বালিয়াকান্দি","Madaripur Sadar":"মাদারীপুর সদর","Manikganj Sadar":"মানিকগঞ্জ সদর","Kishoreganj Sadar":"কিশোরগঞ্জ সদর","Katiadi":"কটিয়াদী","Gopalganj Sadar":"গোপালগঞ্জ সদর","Baghata":"বাঘাটা","Faridpur Sadar":"ফরিদপুর সদর","Tangail Sadar":"টাঙ্গাইল সদর","Munshiganj Sadar":"মুন্সীগঞ্জ সদর","Gosairhat":"গোসাইরহাট","Sreepur":"শ্রীপুর","Tongi":"টঙ্গী","Shamvuganj":"শম্ভুগঞ্জ","Phulpur":"ফুলপুর","Ishwarganj":"ঈশ্বরগঞ্জ","Nandail":"নান্দাইল","Trishal":"ত্রিশাল","Gauripur":"গৌরীপুর","Maskanda":"মাসকান্দা","Durgapur":"দুর্গাপুর","Netrokona Sadar":"নেত্রকোণা সদর","Jamalpur Sadar":"জামালপুর সদর","Melandoho":"মেলান্দহ","Rajshahi sadar":"রাজশাহী সদর","Puthia":"পুঠিয়া","Amnura":"আমনুরা","Nachole":"নাচোল","Natore Sadar":"নাটোর সদর","Karbala":"করবালা","Boraigram":"বড়াইগ্রাম","Malatinagar":"মালতীনগর","Sherpur":"শেরপুর","Naogaon Sadar":"নওগাঁ সদর","Panchbibi":"পাঁচবিবি","Khetlal":"ক্ষেতলাল","Pabna sadar":"পাবনা সদর","Chatmohar":"চাটমোহর","Ishwardi":"ঈশ্বরদী","Ullahpara":"উল্লাপাড়া","Nimgachhi":"নিমগাছি","Khulna Sadar":"খুলনা সদর","Dumuria":"ডুমুরিয়া","Chuadanga Sadar":"চুয়াডাঙ্গা সদর","Jibannagar":"জীবননগর","Meherpur Sadar":"মেহেরপুর সদর","Jhenaidah Sadar":"ঝিনাইদহ সদর","Kotchandpur":"কোটচাঁদপুর","Satkhira Sadar":"সাতক্ষীরা সদর","Debhata":"দেবহাটা","Ellarchar":"এল্লারচর","Kaliganj":"কালীগঞ্জ","Bagherhat sadar":"বাগেরহাট সদর","Jashore Sadar":"যশোর সদর","Jikargachha":"ঝিকরগাছা","Jhikargacha":"ঝিকরগাছা","Bagachra":"বাগআঁচড়া","Sharsha":"শার্শা","Magura Sadar":"মাগুরা সদর","Kushtia sadar":"কুষ্টিয়া সদর","Poradah":"পোড়াদহ","Veramara":"ভেড়ামারা","Kumarkhali":"কুমারখালী","Narial Sadar":"নড়াইল সদর","Tajhat":"তাজহাট","Shathibari":"শঠিবাড়ী","Mithapukur":"মিঠাপুকুর","Lalmonirhat Sadar":"লালমনিরহাট সদর","Kurigram Sadar":"কুড়িগ্রাম সদর","Nilphamari Sadar":"নীলফামারী সদর","Saidpur":"সৈয়দপুর","Thakurgaon Sadar":"ঠাকুরগাঁও সদর","Kaharole":"কাহারোল","Setabganj":"সেতাবগঞ্জ","Pulhat":"পুলহাট","Charkai":"চারকাই","Birampur":"বিরামপুর","Birganj":"বীরগঞ্জ","Parbatipur":"পার্বতীপুর","Gaibandha Sadar":"গাইবান্ধা সদর","Gobindaganj":"গোবিন্দগঞ্জ","Golapganj":"গোলাপগঞ্জ","Khadimnagar":"খাদিমনগর","Shayestaganj":"শায়েস্তাগঞ্জ","Kurshi":"কুর্শি","Moulvibazar Sadar":"মৌলভীবাজার সদর","Shantiganj":"শান্তিগঞ্জ","Jangalia":"জাঙ্গালিয়া","Laksam":"লাকসাম","Debidwar":"দেবিদ্বার","Burichang":"বুড়িচং","Choddogram":"চৌদ্দগ্রাম","Chandina":"চান্দিনা","Mandari":"মান্দারী","Feni Sadar":"ফেনী সদর","Sonagazi":"সোনাগাজী","Chhagalnaiya":"ছাগলনাইয়া","Chowmuhani":"চৌমুহনী","Begumganj":"বেগমগঞ্জ","Mirsharai":"মীরসরাই","Patiya":"পটিয়া","Kachua":"কচুয়া","Raipur":"রায়পুর","Teknaf":"টেকনাফ","Ramrail":"রামরাইল","Kasba":"কসবা","Kawkhali":"কাউখালী","Kashipur":"কাশীপুর","Mehendiganj":"মেহেন্দিগঞ্জ","Wazirpur":"উজিরপুর","Gaurnadi":"গৌরনদী","Pirojpur Sadar":"পিরোজপুর সদর","Jhalokati Sadar":"ঝালকাঠি সদর","Barguna Sadar":"বরগুনা সদর","Patuakhali Sadar":"পটুয়াখালী সদর","Bhola Sadar":"ভোলা সদর","Charkachhopia":"চরকচ্ছপিয়া","Charfesson":"চরফ্যাশন"
};
const FARM_DISTRICT_EN: Record<string,string> = {"Rajbari":"রাজবাড়ী","Madaripur":"মাদারীপুর","Manikganj":"মানিকগঞ্জ","Kishoreganj":"কিশোরগঞ্জ","Gopalganj":"গোপালগঞ্জ","Narsingdi":"নরসিংদী","Faridpur":"ফরিদপুর","Tangail":"টাঙ্গাইল","Munshiganj":"মুন্সীগঞ্জ","Shariatpur":"শরীয়তপুর","Gazipur":"গাজীপুর","Mymensingh":"ময়মনসিংহ","Netrokona":"নেত্রকোণা","Jamalpur":"জামালপুর","Rajshahi":"রাজশাহী","Chapainawabganj":"চাঁপাইনবাবগঞ্জ","Natore":"নাটোর","Bogura":"বগুড়া","Naogaon":"নওগাঁ","Joypurhat":"জয়পুরহাট","Pabna":"পাবনা","Sirajganj":"সিরাজগঞ্জ","Khulna":"খুলনা","Chuadanga":"চুয়াডাঙ্গা","Meherpur":"মেহেরপুর","Jhenaidah":"ঝিনাইদহ","Satkhira":"সাতক্ষীরা","Bagherhat":"বাগেরহাট","Jashore":"যশোর","Jessore":"যশোর","Magura":"মাগুরা","Kushtia":"কুষ্টিয়া","Narail":"নড়াইল","Rangpur":"রংপুর","Lalmonirhat":"লালমনিরহাট","Kurigram":"কুড়িগ্রাম","Nilphamari":"নীলফামারী","Thakurgaon":"ঠাকুরগাঁও","Dinajpur":"দিনাজপুর","Gaibandha":"গাইবান্ধা","Sylhet":"সিলেট","Habiganj":"হবিগঞ্জ","Moulvibazar":"মৌলভীবাজার","Sunamganj":"সুনামগঞ্জ","Cumilla":"কুমিল্লা","Comilla":"কুমিল্লা","Lakshmipur":"লক্ষ্মীপুর","Feni":"ফেনী","Noakhali":"নোয়াখালী","Chattogram":"চট্টগ্রাম","Chittagong":"চট্টগ্রাম","Chandpur":"চাঁদপুর","Cox'sBazar":"কক্সবাজার","Brahmanbaria":"ব্রাহ্মণবাড়িয়া","Rangamati":"রাঙ্গামাটি","Khagrachhari":"খাগড়াছড়ি","Bandarban":"বান্দরবান","Barishal":"বরিশাল","Pirojpur":"পিরোজপুর","Jhalokati":"ঝালকাঠি","Barguna":"বরগুনা","Patuakhali":"পটুয়াখালী","Bhola":"ভোলা"};
function farmNameBn(name: string) {
  if (/^[\u0980-\u09ff]/.test(name)) return name;
  let value = name.replace(/F\\.?S\\.?M\\.?F|FSMF|F\\.S\\,F/gi,"মৎস্য বীজ উৎপাদন খামার")
    .replace(/Mini hatchery officer's office/gi,"ক্ষুদ্র হ্যাচারি কর্মকর্তার কার্যালয়")
    .replace(/Fish Hatchery Complex/gi,"মৎস্য হ্যাচারি কমপ্লেক্স")
    .replace(/Fisheries Training & Extention Center|Fisheries Training & Extension Center/gi,"মৎস্য প্রশিক্ষণ ও সম্প্রসারণ কেন্দ্র")
    .replace(/Regional Fish Breeding & Training Centre/gi,"আঞ্চলিক মৎস্য প্রজনন ও প্রশিক্ষণ কেন্দ্র")
    .replace(/Nimgachhi Fish Culture Unit/gi,"নিমগাছি মৎস্য চাষ ইউনিট")
    .replace(/Central Hatchery/gi,"কেন্দ্রীয় হ্যাচারি")
    .replace(/Demonestration Firm|Demonstration Firm/gi,"প্রদর্শনী খামার")
    .replace(/Shrimp/gi,"চিংড়ি").replace(/Hatchery Unit/gi,"হ্যাচারি ইউনিট")
    .replace(/District Nursery/gi,"জেলা নার্সারি");
  for (const [en,bn] of Object.entries(FARM_PLACE_BN).sort((a,b)=>b[0].length-a[0].length)) value=value.replace(new RegExp(en.replace(/[.*+?^${}()|[\]\\]/g,"\\const divRank = (d: string | null) => {"),"gi"),bn);
  for (const [en,bn] of Object.entries(FARM_DISTRICT_EN)) value=value.replace(new RegExp(en.replace(/[.*+?^${}()|[\]\\]/g,"\\const divRank = (d: string | null) => {"),"gi"),bn);
  return value.replace(/,\s*,/g,", ").replace(/\s*,\s*/g," · ").replace(/\s+/g," ").trim();
}

const divRank = (d: string | null) => {
  const i = DIV_ORDER.indexOf(d ?? "");
  return i < 0 ? 99 : i;
};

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
    for (const u of upazilas) {
      const k = u.office.district ?? "";
      if (!upByDist.has(k)) upByDist.set(k, []);
      upByDist.get(k)!.push(u);
    }
    const byDiv = groupBy(districts, (r) => r.office.division ?? "অন্যান্য").sort((a, b) => divRank(a[0]) - divRank(b[0]));
    body = byDiv.map(([div, list]) => (
      <section key={div} className="district-division">
        {div !== "অন্যান্য" && (
          <h2 className="district-division-heading">
            <span>{div} বিভাগ</span>
            <span className="district-division-count">{list.length} জেলা</span>
          </h2>
        )}
        <div className="district-grid">
          {list.map(({ office, officerCount }) => {
            const ups = upByDist.get(office.district ?? "") ?? [];
            return (
              <article key={office.id} className="district-card">
                <div className="district-card-top">
                  <Link href={`/office/${office.slug}`} className="district-card-title">
                    {office.name}
                  </Link>
                  <span className="district-staff-count">{officerCount} জন</span>
                </div>
                <p className="district-card-caption">জেলা মৎস্য দপ্তর · কর্মকর্তা</p>
                {ups.length > 0 && (
                  <details className="district-upazila-details">
                    <summary>
                      <span>উপজেলা মৎস্য কার্যালয়</span>
                      <span className="district-upazila-count">{ups.length}টি</span>
                      <span className="district-summary-chevron">›</span>
                    </summary>
                    <ul className="district-upazila-list">
                      {ups.map(({ office: u }) => (
                        <li key={u.id}>
                          <Link href={`/office/${u.slug}`}>{u.upazila || u.name}</Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      </section>
    ));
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
          {list.map(({ office, officerCount }) => (
            <article key={office.id} className="district-card">
              <div className="district-card-top">
                <Link href={`/office/${office.slug}`} className="district-card-title">
                  {farmNameBn(office.name)}
                </Link>
                <span className="district-staff-count">{officerCount} জন</span>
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
        {rows.map(({ office, officerCount }) => (
          <OfficeCard key={office.id} office={office} count={officerCount} />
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
