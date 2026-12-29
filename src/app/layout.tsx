import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "DriftGuard — AWS Cost & IAM Blast-Radius Simulator",
  description:
    "Pre-deploy AWS cost and IAM blast-radius simulation for Amplify, Lambda, DynamoDB, and AppSync.",
  icons: {
    icon: "/driftguard-logo.png",
    shortcut: "/driftguard-logo.png",
    apple: "/driftguard-logo.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
