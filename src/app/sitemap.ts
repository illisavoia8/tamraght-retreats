import type { MetadataRoute } from "next";
import { indexingEnabled } from "@/lib/mvp";
import { listedWhere } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { siteConfig } from "@/lib/seo";

export default async function sitemap(): MetadataRoute.Sitemap {
  if (!indexingEnabled()) return [];

  const retreats = await prisma.retreat.findMany({
    where: listedWhere(),
    select: { slug: true, updatedAt: true },
  });

  const staticRoutes = ["", "/retreats"].map((path) => ({
    url: `${siteConfig.url}${path || "/"}`,
    lastModified: new Date(),
  }));

  return [
    ...staticRoutes,
    ...retreats.map((retreat) => ({
      url: `${siteConfig.url}/retreats/${retreat.slug}`,
      lastModified: retreat.updatedAt,
    })),
  ];
}
