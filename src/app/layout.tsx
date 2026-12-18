import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import { I18nProvider } from "@/i18n/provider";
import { LANG_COOKIE, type Lang } from "@/i18n/dictionaries";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  variable: "--font-noto-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CRM MAYUR — Mortgage Management",
  description: "Manage customer profiles, gold/silver collateral loans, and payments.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const store = await cookies();
  const lang = (store.get(LANG_COOKIE)?.value as Lang) || "en";

  return (
    <html lang={lang} className={`${inter.variable} ${devanagari.variable}`}>
      <body>
        <I18nProvider initialLang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
