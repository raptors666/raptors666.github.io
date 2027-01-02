import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/client";
import { Field, Notice } from "@/components/ui";

export const metadata = { title: "Connexion" };

export default async function Page({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const { message } = await searchParams;
  return (
    <>
      <h1 className="mb-7 text-3xl font-extrabold">Connexion</h1>
      {message === "lien" && <div className="mb-5"><Notice>Ce lien a expiré ou a déjà servi. Si vous venez de confirmer votre adresse, connectez-vous.</Notice></div>}
      <ActionForm action={signIn}>
        <Field label="E-mail"><input className="input" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Mot de passe"><input className="input" name="password" type="password" autoComplete="current-password" required /></Field>
        <Submit pendingLabel="Connexion…">Se connecter</Submit>
      </ActionForm>
      <div className="mt-6 flex flex-wrap justify-between gap-3 text-[15px]">
        <Link className="text-accent-ink underline underline-offset-2" href="/inscription">Créer un compte gratuit</Link>
        <Link className="text-muted underline underline-offset-2" href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
      </div>
    </>
  );
}
