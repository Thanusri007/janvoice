import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JanVoice for Android — Government services in your language",
  description:
    "Download the JanVoice Android APK. Speak in eight languages and get help with supported government forms.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
