import Link from "next/link";
import { forgotPassword } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/client";
import { Field } from "@/components/ui";

export const metadata = { title: "Mot de passe oublié" };

export default function Page() {
  return (
    <>
      <h1 className="text-3xl font-extrabold">Mot de passe oublié</h1>
      <p className="mt-2 mb-7 text-muted">Recevez un lien pour en choisir un nouveau.</p>
      <ActionForm action={forgotPassword}>
        <Field label="E-mail"><input className="input" name="email" type="email" autoComplete="email" required /></Field>
        <Submit pendingLabel="Envoi…">Envoyer le lien</Submit>
      </ActionForm>
      <p className="mt-6 text-[15px]"><Link className="text-accent-ink underline underline-offset-2" href="/connexion">Revenir à la connexion</Link></p>
    </>
  );
}
