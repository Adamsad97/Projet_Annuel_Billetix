import type { MetadataRoute } from "next";
import { PRIVATE_PREFIXES } from "@/lib/seo/routes";
import { SITE_URL } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...PRIVATE_PREFIXES],
    },
    sitemap: new URL("/sitemap.xml", SITE_URL).href,
  };
}
