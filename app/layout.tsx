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
