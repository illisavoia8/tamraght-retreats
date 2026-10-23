import { env } from "@/lib/env";

export const siteConfig = {
  name: env.siteName,
  url: env.siteUrl,
  description:
    "A specialised marketplace for retreats in Tamraght. Discover surf, yoga, wellness and more — or list your own retreat.",
};

export function absoluteUrl(path = "/") {
  return new URL(path, siteConfig.url).toString();
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    url: siteConfig.url,
    description: siteConfig.description,
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.name,
    url: siteConfig.url,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteConfig.url}/retreats?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}
