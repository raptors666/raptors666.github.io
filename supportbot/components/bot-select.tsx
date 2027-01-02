import Link from "next/link";
import { Empty } from "./ui";

/** Choix du chatbot quand il y en a plusieurs. */
export function BotTabs({ bots, current, base }: { bots: { id: string; name: string }[]; current: string; base: string }) {
  if (bots.length < 2) return null;
  return (
    <nav aria-label="Chatbot" className="mb-5 flex flex-wrap gap-2">
      {bots.map((b) => <Link key={b.id} href={`${base}?bot=${b.id}`} aria-current={b.id === current ? "page" : undefined} className={`rounded-full border px-4 py-1.5 text-[15px] font-semibold ${b.id === current ? "border-accent bg-accent text-white" : "border-line bg-surface hover:bg-sunken"}`}>{b.name}</Link>)}
    </nav>
  );
}

export const NoBot = () => (
  <div className="card"><Empty title="Créez d'abord un chatbot"><Link href="/app/chatbots/nouveau" className="btn btn-primary mt-3">Créer un chatbot</Link></Empty></div>
);
