"use client";
import { Lock } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useState } from "react";
import { saveChatbot } from "@/app/actions/chatbots";
import type { PlanId } from "@/lib/plans";
import type { Database } from "@/lib/supabase/types";
import { Field, Notice } from "./ui";

type Bot = Database["public"]["Tables"]["chatbots"]["Row"];
const COLORS = ["#5b34f0", "#14111f", "#0f7a55", "#b3261e"];

const Locked = ({ plan }: { plan: string }) => (
  <Link href="/app/facturation" className="inline-flex items-center gap-1 text-sm font-semibold text-accent-ink hover:underline"><Lock className="size-3.5" aria-hidden />Formule {plan}</Link>
);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="card grid gap-5 p-6"><h2 className="text-lg font-bold">{title}</h2>{children}</section>;
}

export function BotEditor({ bot, plan, logo }: { bot: Bot; plan: PlanId; logo: string | null }) {
  const [state, action, pending] = useActionState(saveChatbot.bind(null, bot.id), null);
  const [color, setColor] = useState(bot.color);
  const [version, setVersion] = useState(0);
  const [wasPending, setWasPending] = useState(false);
  // Recharge l'aperçu après chaque enregistrement réussi.
  if (pending !== wasPending) {
    setWasPending(pending);
    if (!pending && state?.ok) setVersion((v) => v + 1);
  }
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_390px]">
      {/* onSubmit : avec `action` seul, React viderait les champs même en cas d'erreur. */}
      <form className="grid gap-5" action={action} onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
        <Section title="Identité">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Nom du chatbot" hint="Visible par vous seul."><input className="input" name="name" required maxLength={80} defaultValue={bot.name} /></Field>
            <Field label="Nom affiché" hint="Ce que voient vos visiteurs."><input className="input" name="assistant_name" required maxLength={60} defaultValue={bot.assistant_name} /></Field>
          </div>
          <fieldset>
            <legend className="mb-2 flex w-full items-center justify-between text-[15px] font-semibold">Couleur {plan === "free" && <Locked plan="Pro : couleur libre" />}</legend>
            <div className="flex flex-wrap items-center gap-3">
              {COLORS.map((c) => <button key={c} type="button" aria-label={`Couleur ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} className={`size-10 rounded-full ring-offset-2 ring-offset-surface transition-shadow ${color === c ? "ring-2 ring-accent-ink" : ""}`} style={{ background: c }} />)}
              {plan !== "free" && <label className="flex items-center gap-2 text-[15px]"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-surface p-1" />Couleur libre</label>}
              <input type="hidden" name="color" value={color} />
            </div>
          </fieldset>
          <div>
            <div className="mb-2 flex items-center justify-between text-[15px] font-semibold"><span id="logo-label">Logo</span>{plan === "free" && <Locked plan="Pro" />}</div>
            <div className="flex flex-wrap items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logo && <img src={logo} alt="Logo actuel" className="size-14 rounded-xl border border-line object-cover" />}
              <input key={version} type="file" name="logo" accept="image/png,image/jpeg,image/webp" aria-labelledby="logo-label" disabled={plan === "free"} className="min-w-0 flex-1 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-soft file:px-3 file:py-2 file:font-semibold file:text-accent-ink disabled:opacity-50" />
              {logo && <label className="flex items-center gap-2 text-sm"><input key={version} type="checkbox" name="remove_logo" className="accent-[var(--accent)]" />Retirer</label>}
            </div>
            <p className="mt-1.5 text-[13.5px] text-muted">Image carrée PNG, JPEG ou WebP, 1 Mo maximum.</p>
          </div>
        </Section>

        <Section title="Comportement">
          <Field label="Personnalité">
            <select className="input" name="personality" defaultValue={bot.personality}>
              <option value="professionnel">Professionnel : clair et courtois</option><option value="chaleureux">Chaleureux : bienveillant et simple</option>
              <option value="concis">Concis : va droit au but</option><option value="enthousiaste">Enthousiaste : dynamique</option>
            </select>
          </Field>
          <Field label="Informations sur l'entreprise" hint="La source principale des réponses. Ajoutez vos documents dans la base de connaissances."><textarea className="input min-h-40" name="company_info" maxLength={8000} defaultValue={bot.company_info} /></Field>
          <Field label="Instructions de réponse" hint="Exemple : proposer la prise de rendez-vous, ne jamais parler des concurrents."><textarea className="input min-h-28" name="instructions" maxLength={8000} defaultValue={bot.instructions} /></Field>
          <p className="rounded-xl bg-sunken px-4 py-3 text-[14.5px]">Quand une réponse ne figure pas dans vos contenus, le chatbot le dit et propose un formulaire de contact. Ce comportement est toujours actif.</p>
        </Section>

        <Section title="Accueil et contact">
          <Field label="Message d'accueil"><textarea className="input min-h-20" name="welcome_message" required maxLength={400} defaultValue={bot.welcome_message} /></Field>
          <Field label="Questions suggérées" hint="Une par ligne, quatre au maximum."><textarea className="input min-h-28" name="suggested_questions" defaultValue={bot.suggested_questions.join("\n")} /></Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="E-mail de contact humain" hint="Affiché sous le formulaire."><input className="input" type="email" name="contact_email" defaultValue={bot.contact_email} /></Field>
            <Field label="Votre politique de confidentialité" hint="Lien affiché au moment du consentement."><input className="input" type="url" name="privacy_url" placeholder="https://" defaultValue={bot.privacy_url} /></Field>
          </div>
        </Section>

        <Section title="Diffusion">
          <label className="flex items-start gap-3"><input type="checkbox" name="is_active" defaultChecked={bot.is_active} className="mt-1 size-4 accent-[var(--accent)]" /><span><span className="font-semibold">Chatbot en ligne</span><span className="block text-[14.5px] text-muted">Décochez pour faire disparaître la bulle de votre site.</span></span></label>
          <Field label="Sites autorisés" hint="Un domaine par ligne. Laissez vide pour autoriser tous les sites."><textarea className="input min-h-20" name="allowed_domains" placeholder="exemple.fr" defaultValue={bot.allowed_domains.join("\n")} /></Field>
          <div className="grid gap-4 border-t border-line pt-5">
            {plan !== "business" && <Locked plan="Business : personnalisation avancée" />}
            <div className={plan === "business" ? "grid gap-4" : "grid gap-4 opacity-50"}>
              <Field label="Position de la bulle"><select className="input sm:max-w-56" name={plan === "business" ? "position" : undefined} disabled={plan !== "business"} defaultValue={bot.position}><option value="right">En bas à droite</option><option value="left">En bas à gauche</option></select></Field>
              <label className="flex items-center gap-3"><input type="checkbox" name={plan === "business" ? "hide_branding" : undefined} disabled={plan !== "business"} defaultChecked={bot.hide_branding} className="size-4 accent-[var(--accent)]" /><span className="font-semibold">Masquer « Propulsé par SupportBot »</span></label>
            </div>
            {/* Les réglages hors formule sont conservés tels quels. */}
            {plan !== "business" && <><input type="hidden" name="position" value={bot.position} />{bot.hide_branding && <input type="hidden" name="hide_branding" value="on" />}</>}
          </div>
        </Section>

        <div className="sticky bottom-4 z-10 grid gap-3">
          {state?.error && <Notice tone="bad">{state.error}</Notice>}
          {state?.ok && !pending && <Notice tone="good">{state.ok}</Notice>}
          <div className="justify-self-start rounded-2xl bg-surface/80 p-1.5 shadow-lg backdrop-blur"><button className="btn btn-primary" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer les modifications"}</button></div>
        </div>
      </form>
      <Preview publicKey={bot.public_key} version={version} />
    </div>
  );
}

function Preview({ publicKey, version }: { publicKey: string; version: number }) {
  const [theme, setTheme] = useState<string | null>(null);
  // Le thème n'est connu que dans le navigateur.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setTheme(document.documentElement.dataset.theme ?? "light"), []);
  return (
    <aside className="xl:sticky xl:top-[92px]">
      <h2 className="mb-2.5 font-bold">Essayer le chatbot</h2>
      <div className="h-[600px] max-h-[calc(100dvh-190px)] min-h-[440px] overflow-hidden rounded-2xl border border-line">
        {theme && <iframe key={version} title="Aperçu du chatbot" src={`/embed/${publicKey}?apercu=1&theme=${theme}`} className="size-full" />}
      </div>
      <p className="mt-2.5 text-sm text-muted">C&apos;est le vrai chatbot : chaque réponse compte dans vos messages du mois.</p>
    </aside>
  );
}
