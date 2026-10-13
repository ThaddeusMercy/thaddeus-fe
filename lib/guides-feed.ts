import {
  GUIDE_TOPICS,
  type GuideEntry,
} from "@/components/guides/guides-data";
import { SITE_URL } from "@/lib/site-metadata";

/**
 * RSS 2.0 feed of the free guides, served at /guide/rss.xml.
 *
 * Kit's RSS-to-email automation reads this feed, so a guide reaches
 * subscribers as soon as it is in GUIDE_ENTRIES with a `publishedAt` and the
 * site is deployed. Item identity is the guide URL (guid), so never change a
 * live guide's slug or Kit will treat it as a brand-new guide.
 */
export const GUIDES_FEED_PATH = "/guide/rss.xml";
export const GUIDES_FEED_URL = `${SITE_URL}${GUIDES_FEED_PATH}`;
export const GUIDES_FEED_TITLE = "Free AI Guides by Mercy Thaddeus";

/** `<link rel="alternate" type="application/rss+xml">` for page metadata. */
export const GUIDES_FEED_ALTERNATE_TYPES = {
  "application/rss+xml": [{ url: GUIDES_FEED_PATH, title: GUIDES_FEED_TITLE }],
};

const GUIDE_INDEX_URL = `${SITE_URL}/guide`;
const FEED_DESCRIPTION =
  "Free AI guides from Mercy Thaddeus: setup, prompts, workflows, career and creative playbooks. A new item appears here the day each guide goes live.";
const AUTHOR = "Mercy Thaddeus";

/** Nigeria (WAT) is UTC+1 all year, with no daylight saving. */
const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * `publishedAt` is either a Lagos calendar date ("2026-10-14", read as
 * 00:00 Lagos time) or a full ISO timestamp with an offset
 * ("2026-10-14T18:30:00+01:00") when the exact go-live time matters.
 */
export function guidePublishedDate(entry: GuideEntry): Date {
  const raw = entry.publishedAt.trim();
  const date = new Date(DATE_ONLY.test(raw) ? `${raw}T00:00:00+01:00` : raw);
  if (Number.isNaN(date.getTime())) {
    throw new Error(
      `Guide "${entry.slug}" has an invalid publishedAt "${entry.publishedAt}". Use YYYY-MM-DD or a full ISO timestamp.`,
    );
  }
  return date;
}

/** RFC 822 date in Lagos time, e.g. "Tue, 13 Oct 2026 00:00:00 +0100". */
function toRfc822Lagos(date: Date): string {
  const t = new Date(date.getTime() + LAGOS_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${DAYS[t.getUTCDay()]}, ${pad(t.getUTCDate())} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()} ` +
    `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())} +0100`
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** CDATA cannot contain "]]>", so split it across two sections. */
function cdata(value: string): string {
  return `<![CDATA[${value.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
}

function topicLabel(entry: GuideEntry): string {
  return GUIDE_TOPICS.find((t) => t.id === entry.topic)?.label ?? entry.topic;
}

/** Newest first. Same-day guides keep their GUIDE_ENTRIES order. */
export function sortGuidesNewestFirst(entries: readonly GuideEntry[]) {
  return entries
    .map((entry, index) => ({
      entry,
      index,
      date: guidePublishedDate(entry),
    }))
    .sort((a, b) => b.date.getTime() - a.date.getTime() || a.index - b.index);
}

export function buildGuidesFeedXml(entries: readonly GuideEntry[]): string {
  const sorted = sortGuidesNewestFirst(entries);
  const lastBuildDate = sorted[0]?.date ?? new Date(0);

  const items = sorted
    .map(({ entry, date }) => {
      const url = `${SITE_URL}/guide/${entry.slug}`;
      const emailUrl = `${url}?utm_source=kit&utm_medium=email&utm_campaign=new-guide`;
      const html =
        `<p>${escapeXml(entry.excerpt)}</p>` +
        `<p><a href="${escapeXml(emailUrl)}">Open the free guide</a></p>`;

      return [
        "    <item>",
        `      <title>${escapeXml(entry.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <description>${escapeXml(entry.excerpt)}</description>`,
        `      <content:encoded>${cdata(html)}</content:encoded>`,
        `      <dc:creator>${escapeXml(AUTHOR)}</dc:creator>`,
        `      <category>${escapeXml(topicLabel(entry))}</category>`,
        `      <pubDate>${toRfc822Lagos(date)}</pubDate>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    <title>${escapeXml(GUIDES_FEED_TITLE)}</title>`,
    `    <link>${escapeXml(GUIDE_INDEX_URL)}</link>`,
    `    <description>${escapeXml(FEED_DESCRIPTION)}</description>`,
    "    <language>en</language>",
    `    <lastBuildDate>${toRfc822Lagos(lastBuildDate)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(GUIDES_FEED_URL)}" rel="self" type="application/rss+xml" />`,
    items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
