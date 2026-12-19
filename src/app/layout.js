import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Analytics } from "@vercel/analytics/next";

export const metadata = {
  title: "Muhammad Pramudito's Portfolio",
  description:
    "Portfolio showcasing UAV, GCS, and software development projects.",
  icons: {
    icon: "/images/activities/sand.svg",
    shortcut: "/images/activities/sand.svg",
    apple: "/images/activities/sand.svg",
  },
};

export default function RootLayout({ children }) {
  return (
    // data-night is set before the first paint by the hangar page's own script (night.js)
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-white text-[#0d0d0d] antialiased">
        <Navbar />
        <main className="min-h-screen">{children}</main>
        <Footer />
        <Analytics />
      </body>
    </html>
  );
}
