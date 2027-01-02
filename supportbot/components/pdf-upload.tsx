"use client";
import { FileUp } from "lucide-react";
import { useState } from "react";
import { finishPdf, startPdf } from "@/app/actions/chatbots";

type Item = { name: string; state: string; bad?: boolean };

export function PdfUpload({ chatbotId }: { chatbotId: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  async function send(files: File[]) {
    if (!files.length || busy) return;
    setBusy(true);
    setItems(files.map((f) => ({ name: f.name, state: "En attente" })));
    const set = (i: number, state: string, bad = false) => setItems((l) => l.map((it, k) => (k === i ? { ...it, state, bad } : it)));
    for (const [i, file] of files.entries()) {
      try {
        set(i, "Envoi…");
        const start = await startPdf(chatbotId, file.name, file.size);
        if ("error" in start) { set(i, start.error, true); continue; }
        const res = await fetch(start.url, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: file });
        set(i, "Lecture…");
        const end = await finishPdf(start.id);
        set(i, end.error ?? (res.ok ? "Prêt" : "Envoi refusé"), Boolean(end.error) || !res.ok);
      } catch {
        set(i, "Connexion perdue. Réessayez.", true);
      }
    }
    setBusy(false);
  }

  return (
    <div>
      <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void send([...e.dataTransfer.files]); }}
        className={`grid cursor-pointer justify-items-center gap-1.5 rounded-2xl border-2 border-dashed px-5 py-9 text-center transition-colors focus-within:border-accent-ink ${over ? "border-accent bg-soft" : "border-line hover:bg-sunken"} ${busy ? "pointer-events-none opacity-60" : ""}`}>
        <FileUp className="size-8 text-accent-ink" aria-hidden />
        <span className="font-semibold">Déposez vos PDF ou cliquez pour choisir</span>
        <span className="text-sm text-muted">10 Mo maximum par fichier, texte sélectionnable</span>
        <input type="file" accept="application/pdf,.pdf" multiple disabled={busy} className="sr-only" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; void send(f); }} />
      </label>
      {items.length > 0 && <ul className="mt-3 grid gap-1.5 text-[15px]" aria-live="polite">{items.map((it, i) => <li key={i} className="flex justify-between gap-4"><span className="truncate">{it.name}</span><span className={it.bad ? "text-right text-bad" : "text-muted"}>{it.state}</span></li>)}</ul>}
    </div>
  );
}
