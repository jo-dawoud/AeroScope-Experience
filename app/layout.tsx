import type { Metadata } from "next";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/roboto/400.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "AeroScope — Beyond the Delay",
  description:
    "An immersive journey through 5,819,079 U.S. domestic flights. From complexity to clarity. DEPI Data Analysis Track, Round 5.",
  metadataBase: new URL("https://aeroscope-experience.vercel.app"),
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "AeroScope",
    title: "AeroScope — Beyond the Delay",
    description: "A 3D data storytelling journey through 5,819,079 U.S. domestic flights. DEPI Data Analysis Track, Round 5.",
    images: [
      {
        url: "https://raw.githubusercontent.com/jo-dawoud/Depi_Final_Project/main/Power_BI/Screenshots/Dark/01_Executive_Overview.png",
        width: 1920,
        height: 1080,
        alt: "AeroScope Power BI flight performance executive overview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AeroScope — Beyond the Delay",
    description: "Explore the data story behind 5.8 million flights.",
    images: ["https://raw.githubusercontent.com/jo-dawoud/Depi_Final_Project/main/Power_BI/Screenshots/Dark/01_Executive_Overview.png"],
  },
  robots: { index: true, follow: true },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
