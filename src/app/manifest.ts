import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CampX — Campus Student Marketplace",
    short_name: "CampX",
    description: "Private campus-only student marketplace for RCPIT.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#101116",
    theme_color: "#ff7a3d",
    icons: [
      {
        src: "/spots/01_college_campus_building_3_4.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
