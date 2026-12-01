"use client";

import { useState } from "react";
import Link from "next/link";
import type { Officer } from "@/lib/data";
import { normDigits } from "@/lib/translit";
import { parsePhoneEntries, phoneLinks } from "@/lib/search-utils";

function WhatsAppIcon() {
  return <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16.02 3.2A12.7 12.7 0 0 0 5.1 22.38L3.4 28.6l6.37-1.67A12.7 12.7 0 1 0 16.02 3.2Zm0 23.1c-2 0-3.96-.54-5.67-1.57l-.4-.24-3.78.99 1.01-3.68-.26-.42a10.5 10.5 0 1 1 9.1 4.92Zm5.76-7.86c-.31-.16-1.83-.9-2.12-1-.28-.1-.49-.16-.7.16-.2.31-.8 1-1 1.2-.18.2-.36.23-.67.08-.31-.16-1.3-.48-2.47-1.5-.91-.81-1.52-1.82-1.7-2.13-.18-.31-.02-.48.14-.64.14-.14.31-.36.47-.54.16-.18.2-.31.31-.52.1-.2.05-.39-.03-.55-.08-.15-.7-1.68-.96-2.3-.25-.6-.5-.52-.7-.53h-.6c-.2 0-.54.08-.82.39-.28.31-1.08 1.05-1.08 2.57s1.1 2.98 1.26 3.19c.15.2 2.16 3.3 5.23 4.63.73.31 1.3.5 1.74.64.73.23 1.4.2 1.93.12.59-.09 1.83-.75 2.09-1.48.26-.72.26-1.34.18-1.47-.08-.13-.28-.2-.59-.36Z"/></svg>;
}

export default function DirectoryOfficer({ p, officeName, officeHref, showMobilePreview = false }: {
  p: Officer; officeName?: string; officeHref?: string; showMobilePreview?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageSrc, setImageSrc] = useState(p.photo);
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const handleImageError = () => {
    if (!fallbackUsed && p.fallbackPhoto && p.fallbackPhoto !== imageSrc) {
      setFallbackUsed(true); setImageSrc(p.fallbackPhoto);
    } else setImageFailed(true);
  };
  const mobileEntries = parsePhoneEntries(p.mobile);
  const tel = (s: string) => "tel:" + normDigits(s).replace(/[^\d+]/g, "");
  // Show these fields only when an actual database value exists.
  // Do not infer a BCS batch from designation text.
  const validDirectoryValue = (value?: string | null) => {
    const cleaned = (value || "").trim();
    return cleaned && !["-", "—", "০", "0", "নেই", "প্রযোজ্য নয়"].includes(cleaned) ? cleaned : "";
  };
  const cadreIdValue = validDirectoryValue(p.cadreId);
  const bcsValue = validDirectoryValue(p.bcs);
  const mobileValue = mobileEntries.length ? mobileEntries.map(entry => entry.display).join(", ") : (p.mobile || "");
  const allRows: [string, string, (string | undefined)?][] = [
    ...(cadreIdValue ? [["পরিচিতি নং", cadreIdValue] as [string, string]] : []),
    ["মোবাইল", mobileValue, undefined],
    ["ফোন", p.phone || "", p.phone ? tel(p.phone) : undefined],
    ["ইমেইল", p.email || "", p.email ? "mailto:" + p.email : undefined],
    ["কক্ষ", p.room && p.room !== "-" ? p.room : ""],
    ["ফ্যাক্স", p.fax || ""],
    ["বিসিএস ব্যাচ", bcsValue ? "বিসিএস " + bcsValue : ""]
  ];
  const rows = allRows.filter(row => Boolean(row[1]));
  const listDesignation = (p.designation || "").replace(/\s*[（(]\s*বিসিএস\s*[-–—:]?\s*[^）)]*[）)]/gi, "").replace(/\s+/g, " ").trim();
  const initial = (p.name || p.designation || "?").trim().charAt(0);
  const mobilePreview = showMobilePreview && (mobileEntries.length > 0 || p.mobile);
  return (
    <article className={"directory-person" + (open ? " open" : "")}>
      <div className="directory-person-row">
        <button className="directory-person-main" onClick={() => setOpen(!open)} aria-expanded={open}>
          {imageSrc && !imageFailed ? <img className="directory-avatar" src={imageSrc} alt="" loading="lazy" decoding="async" onError={handleImageError} /> : <span className="directory-avatar directory-avatar-fallback">{initial}</span>}
          <span className="directory-person-text">
            <span className="directory-person-name">{p.name || "নাম প্রদর্শিত নয়"}</span>
            <span className="directory-person-designation">{listDesignation || p.designation}</span>
          </span>
          <svg className="directory-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
        </button>
      </div>
      {officeName && <div className="directory-person-office">{officeHref ? <Link href={officeHref}>{officeName}</Link> : officeName}</div>}
      {mobilePreview && <div className="directory-search-mobile">
        {mobileEntries.length ? mobileEntries.map((entry, index) => {
          const links = phoneLinks(entry.number);
          return <span className="directory-search-phone-entry" key={index}>
            <a href={links.tel}>{entry.display}</a>
            {entry.label && <span className="directory-phone-label">{entry.label}</span>}
            {links.whatsapp && <a className="directory-whatsapp" href={links.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={p.name + " কে WhatsApp করুন"} title="WhatsApp-এ মেসেজ করুন"><WhatsAppIcon /></a>}
          </span>;
        }) : <span>{p.mobile}</span>}
      </div>}
      {open && <div className="directory-person-details">
        {rows.length ? rows.map(([label, value, href]) => <div className="directory-detail" key={label}>
          <b>{label}</b>
          <span className={label === "মোবাইল" ? "directory-mobile-value" : undefined}>
            {label === "মোবাইল" ? mobileEntries.length ? mobileEntries.map((entry, index) => {
              const links = phoneLinks(entry.number);
              return <span className="directory-detail-phone-entry" key={index}>
                <a href={links.tel}>{entry.display}</a>
                {entry.label && <span className="directory-phone-label">{entry.label}</span>}
                {links.whatsapp && <a className="directory-whatsapp" href={links.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={entry.display + " নম্বরে WhatsApp মেসেজ করুন"} title="WhatsApp-এ মেসেজ করুন"><WhatsAppIcon /></a>}
              </span>;
            }) : value : href ? <a href={href}>{value}</a> : value}
          </span>
        </div>) : <p>অতিরিক্ত তথ্য নেই</p>}
      </div>}
    </article>
  );
}
