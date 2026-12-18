import type { MetadataRoute } from "next";

/** Lets staff install Mayur from the browser ("Add to Home Screen") as a full-screen app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mayur Jewellers CRM",
    short_name: "Mayur",
    description: "Mayur Jewellers: mortgage, stock and customer accounts.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0a2f3d",
    theme_color: "#0a2f3d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
