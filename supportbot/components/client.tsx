"use client";
import { Check, Copy, Moon, Sun } from "lucide-react";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Notice } from "./ui";

export type FormState = { error?: string; ok?: string } | null;
export type FormAction = (prev: FormState, data: FormData) => Promise<FormState>;

export function ThemeToggle() {
  return (
    <button type="button" aria-label="Changer de thème" className="grid size-10 place-items-center rounded-full bg-sunken transition-colors hover:bg-soft"
      onClick={() => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem("theme", next); } catch {}
        for (const f of document.querySelectorAll("iframe")) f.contentWindow?.postMessage(`theme:${next}`, location.origin);
      }}>
      <Moon className="size-5 dark:hidden" aria-hidden /><Sun className="hidden size-5 dark:block" aria-hidden />
    </button>
  );
}

const Pending = createContext(false);

export function Submit({ children, className = "btn btn-primary", pendingLabel = "Un instant…" }: { children: ReactNode; className?: string; pendingLabel?: string }) {
  const own = useFormStatus().pending;
  const pending = useContext(Pending) || own;
  return <button type="submit" disabled={pending} className={className}>{pending ? pendingLabel : children}</button>;
}

/**
 * Formulaire relié à une action serveur, avec son message de résultat. L'envoi passe par
 * onSubmit : avec `action` seul, React viderait les champs même en cas d'erreur.
 */
export function ActionForm({ action, children, className = "grid gap-5", resetOnOk }: { action: FormAction; children: ReactNode; className?: string; resetOnOk?: boolean }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, run, pending] = useActionState(action, null);
  useEffect(() => { if (resetOnOk && state?.ok) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    <form ref={ref} action={run} className={className}
      onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); }}>
      <Pending value={pending}>{children}</Pending>
      {!pending && state?.error && <Notice tone="bad">{state.error}</Notice>}
      {!pending && state?.ok && <Notice tone="good">{state.ok}</Notice>}
    </form>
  );
}

/** Bouton qui demande confirmation avant une suppression. */
export function ConfirmForm({ action, question, children, className = "btn btn-danger" }: { action: FormAction; question: string; children: ReactNode; className?: string }) {
  const [state, run] = useActionState(action, null);
  return (
    <form action={run} onSubmit={(e) => { if (!confirm(question)) e.preventDefault(); }}>
      <Submit className={className}>{children}</Submit>
      {state?.error && <p role="alert" className="mt-2 text-sm text-bad">{state.error}</p>}
    </form>
  );
}

export function CopyButton({ text, label = "Copier" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-primary" onClick={async () => {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    }}>
      {done ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{done ? "Copié" : label}
    </button>
  );
}
