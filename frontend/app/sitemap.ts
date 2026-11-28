import type { MetadataRoute } from "next";
import { getApiBaseUrl } from "@/lib/api/base-url";
import type { ApiEvent, ListEventsResult } from "@/lib/api/events";
import { eventPath } from "@/lib/format/event-path";
import { PUBLIC_PATHS } from "@/lib/seo/routes";
import { SITE_URL } from "@/lib/site-url";

// Recalculé à la demande : le catalogue change sans redéployer le site.
export const dynamic = "force-dynamic";

const MAX_PAGES = 20;

async function publishedEvents(): Promise<ApiEvent[]> {
  const events: ApiEvent[] = [];
  const seen = new Set<string>();
  const base = getApiBaseUrl();

  for (let page = 1; page <= MAX_PAGES; page++) {
    let body: ListEventsResult;
    try {
      const response = await fetch(`${base}/events?page=${page}`, { cache: "no-store" });
      if (!response.ok) break;
      body = (await response.json()) as ListEventsResult;
    } catch {
      break;
    }

    const batch = Array.isArray(body.data) ? body.data : [];
    let added = 0;
    for (const event of batch) {
      if (!event?.id || seen.has(event.id)) continue;
      seen.add(event.id);
      events.push(event);
      added++;
    }
    if (added === 0 || (typeof body.total === "number" && events.length >= body.total)) break;
  }

  return events;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = PUBLIC_PATHS.map((path) => ({
    url: new URL(path, SITE_URL).href,
    lastModified: now,
    changeFrequency: path === "/" || path === "/evenements" ? "daily" : "monthly",
    priority: path === "/" ? 1 : path === "/evenements" ? 0.9 : 0.5,
  }));

  const events = await publishedEvents();
  const eventEntries: MetadataRoute.Sitemap = events.map((event) => ({
    url: new URL(eventPath(event), SITE_URL).href,
    lastModified: event.created_at ? new Date(event.created_at) : now,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  return [...staticEntries, ...eventEntries];
}
