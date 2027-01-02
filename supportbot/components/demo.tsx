"use client";
import { useEffect, useState } from "react";

/** Le vrai chatbot de la page d'accueil, dans la même fenêtre que celle installée chez les clients. */
export function Demo() {
  const [theme, setTheme] = useState<string | null>(null);
  // Le thème n'est connu que dans le navigateur.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setTheme(document.documentElement.dataset.theme ?? "light"), []);
  return (
    <div className="h-[500px] overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_24px_70px_rgb(60_30_160/0.16)]">
      {theme && <iframe title="Démonstration : discutez avec SupportBot" src={`/embed/demo?theme=${theme}`} className="size-full" />}
    </div>
  );
}
