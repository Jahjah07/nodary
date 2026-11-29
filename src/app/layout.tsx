import type { Metadata } from "next";
import { appearanceScript } from "./appearance";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nodary",
  description: "Local-first diagram workspace",
  applicationName: "Nodary",
  icons: { apple: "/02-icons/apple-touch-icon.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: appearanceScript }} /></head>
      <body className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
