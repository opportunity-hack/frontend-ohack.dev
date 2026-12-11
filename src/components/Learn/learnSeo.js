// SEO props for the /learn pages (consumed by _app.js like every refined page).
const IMAGE = "https://cdn.ohack.dev/ohack.dev/2024_hackathon_1.webp";

export function learnSeoProps({ title, description, canonical }) {
  return {
    title,
    description,
    canonical,
    openGraphData: [
      { name: "title", property: "title", content: title, key: "title" },
      { name: "og:title", property: "og:title", content: title, key: "ogtitle" },
      { name: "og:description", property: "og:description", content: description, key: "ogdescription" },
      { name: "image", property: "og:image", content: IMAGE, key: "ognameimage" },
      { name: "url", property: "url", content: canonical, key: "url" },
      { name: "og:url", property: "og:url", content: canonical, key: "ogurl" },
      { name: "twitter:card", property: "twitter:card", content: "summary_large_image", key: "twittercard" },
      { name: "twitter:title", property: "twitter:title", content: title, key: "twittertitle" },
      { name: "twitter:description", property: "twitter:description", content: description, key: "twitterdesc" },
      { name: "twitter:image", property: "twitter:image", content: IMAGE, key: "twitterimage" },
    ],
  };
}
