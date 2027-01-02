import type { Metadata, Viewport } from "next";
import "@fontsource-variable/figtree";
import "./globals.css";
import { appUrl } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "SupportBot : le chatbot IA qui répond à vos clients jour et nuit", template: "%s · SupportBot" },
  description: "Créez un chatbot IA à partir de vos documents, installez-le sur votre site avec une ligne de code et répondez à vos clients 24 h/24.",
  openGraph: { type: "website", locale: "fr_FR", siteName: "SupportBot" },
};
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#faf9ff" }, { media: "(prefers-color-scheme: dark)", color: "#0c0a14" }],
};

// Exécuté avant l'affichage pour éviter un flash du mauvais thème.
const themeScript = `try{var t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
