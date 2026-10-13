import { GUIDE_ENTRIES } from "@/components/guides/guides-data";
import { buildGuidesFeedXml } from "@/lib/guides-feed";

// Built once per deploy: the feed changes only when GUIDE_ENTRIES changes.
export const dynamic = "force-static";

export function GET() {
  return new Response(buildGuidesFeedXml(GUIDE_ENTRIES), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=900",
    },
  });
}
