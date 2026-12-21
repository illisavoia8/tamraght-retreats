import type { MetadataRoute } from "next";
import { indexingEnabled } from "@/lib/mvp";
import { siteConfig } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  if (!indexingEnabled()) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
      host: siteConfig.url,
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/account", "/host", "/admin", "/preview-access", "/api"],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
