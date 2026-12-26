import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  if (!siteUrl) return [];

  return [
    {
      url: `${siteUrl.origin}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl.origin}/repos`,
      changeFrequency: "daily",
      priority: 0.8,
    },
  ];
}
