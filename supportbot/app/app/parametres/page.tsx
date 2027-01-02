import { Download } from "lucide-react";
import { deleteAccount, saveProfile } from "@/app/actions/account";
import { updatePassword } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/client";
import { Field, PageHeader } from "@/components/ui";
import { LEGAL } from "@/lib/legal";
import { requireAccount } from "@/lib/session";

export const metadata = { title: "Paramètres" };

export default async function Page() {
  const { profile, plan, subscription } = await requireAccount();
  return (
    <>
      <PageHeader title="Paramètres" />
      <div className="grid max-w-3xl gap-5">
        <section className="card p-6">
          <h2 className="mb-5 text-lg font-bold">Compte et données</h2>
          <ActionForm action={saveProfile}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Nom"><input className="input" name="full_name" required maxLength={120} defaultValue={profile.full_name} /></Field>
              <Field label="Entreprise"><input className="input" name="company_name" maxLength={120} defaultValue={profile.company_name} /></Field>
            </div>
            <Field label="E-mail"><input className="input opacity-70" value={profile.email} readOnly /></Field>
            <Field label="Conservation des conversations" hint="Passé ce délai sans nouveau message, une conversation est effacée automatiquement.">
              <select className="input sm:max-w-60" name="retention_days" defaultValue={profile.retention_days}>
                {![30, 90, 180, 365, 1095].includes(profile.retention_days) && <option value={profile.retention_days}>{profile.retention_days} jours</option>}
                <option value={30}>30 jours</option><option value={90}>3 mois</option><option value={180}>6 mois</option><option value={365}>1 an</option><option value={1095}>3 ans</option>
              </select>
            </Field>
            <Submit className="btn btn-primary justify-self-start" pendingLabel="Enregistrement…">Enregistrer</Submit>
          </ActionForm>
        </section>
        <section className="card p-6">
          <h2 className="mb-5 text-lg font-bold">Mot de passe</h2>
          <ActionForm action={updatePassword} resetOnOk>
            <Field label="Nouveau mot de passe" hint="8 caractères minimum."><input className="input" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></Field>
            <Submit className="btn btn-primary justify-self-start" pendingLabel="Modification…">Modifier le mot de passe</Submit>
          </ActionForm>
        </section>
        {plan.id === "business" && LEGAL.email && (
          <section className="card flex flex-wrap items-center justify-between gap-4 p-6"><div><h2 className="text-lg font-bold">Support prioritaire</h2><p className="text-[15px] text-muted">Vos demandes passent en premier.</p></div><a className="btn btn-ghost" href={`mailto:${LEGAL.email}?subject=${encodeURIComponent("[Prioritaire] Support SupportBot")}`}>Contacter le support</a></section>
        )}
        <section className="card flex flex-wrap items-center justify-between gap-4 p-6">
          <div><h2 className="text-lg font-bold">Exporter mes données</h2><p className="text-[15px] text-muted">Un fichier JSON avec votre compte, vos chatbots et toutes vos conversations.</p></div>
          {/* Lien simple : il s'agit d'un téléchargement, pas d'une page. */}
          <a className="btn btn-ghost" href="/api/export" download><Download className="size-4" aria-hidden />Télécharger</a>
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-bold text-bad">Supprimer mon compte</h2>
          <p className="mt-1 mb-4 text-[15px] text-muted">{subscription ? "Votre abonnement s'arrête tout de suite, sans remboursement du mois en cours. " : ""}Vos chatbots, documents et conversations sont effacés définitivement.</p>
          <ActionForm action={deleteAccount} className="grid gap-4">
            <Field label="Écrivez SUPPRIMER pour confirmer"><input className="input sm:max-w-60" name="confirm" required autoComplete="off" /></Field>
            <Submit className="btn btn-danger justify-self-start" pendingLabel="Suppression…">Supprimer définitivement</Submit>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
