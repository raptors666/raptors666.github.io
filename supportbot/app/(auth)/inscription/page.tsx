import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/client";
import { Field } from "@/components/ui";

export const metadata = { title: "Créer un compte" };

export default function Page() {
  return (
    <>
      <h1 className="text-3xl font-extrabold">Créer votre compte</h1>
      <p className="mt-2 mb-7 text-muted">Gratuit, sans carte bancaire. Vous choisirez une formule payante plus tard si vous en avez besoin.</p>
      <ActionForm action={signUp}>
        <Field label="Nom"><input className="input" name="full_name" autoComplete="name" required maxLength={120} /></Field>
        <Field label="Entreprise (facultatif)"><input className="input" name="company_name" autoComplete="organization" maxLength={120} /></Field>
        <Field label="E-mail professionnel"><input className="input" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Mot de passe" hint="8 caractères minimum."><input className="input" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></Field>
        <label className="flex items-start gap-3 text-[15px]">
          <input type="checkbox" name="terms" required className="mt-1 size-4 accent-[var(--accent)]" />
          <span>J&apos;accepte les <Link href="/conditions" target="_blank" className="underline underline-offset-2">conditions de vente</Link> et la <Link href="/confidentialite" target="_blank" className="underline underline-offset-2">politique de confidentialité</Link>.</span>
        </label>
        <Submit pendingLabel="Création…">Créer mon compte</Submit>
      </ActionForm>
      <p className="mt-6 text-[15px] text-muted">Déjà inscrit ? <Link className="text-accent-ink underline underline-offset-2" href="/connexion">Se connecter</Link></p>
    </>
  );
}
