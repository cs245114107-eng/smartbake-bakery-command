/** Shared head() metadata for a SmartBake page. */
export function pageHead(title: string, description: string) {
  const full = `${title} | SmartBake`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
