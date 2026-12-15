// biome-ignore-all lint/style/useNamingConvention: the Web App Manifest standard names these keys in snake_case.
import type { MetadataRoute } from "next";
import { SITE_NAME, SITE_TAGLINE, THEME_COLOR } from "./site";

// Makes the site installable as an app (a PWA). Replace the placeholder
// icons in public/icons/ and src/app/apple-icon.png with your own.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_TAGLINE,
    start_url: "/",
    display: "standalone",
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
