import Link from "next/link";
import { redirect } from "next/navigation";
import { updatePassword } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/client";
import { Field } from "@/components/ui";
import { getUser } from "@/lib/session";

export const metadata = { title: "Nouveau mot de passe" };

export default async function Page() {
  if (!(await getUser())) redirect("/mot-de-passe-oublie");
  return (
    <>
      <h1 className="mb-7 text-3xl font-extrabold">Nouveau mot de passe</h1>
      <ActionForm action={updatePassword}>
        <Field label="Mot de passe" hint="8 caractères minimum."><input className="input" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></Field>
        <Submit pendingLabel="Enregistrement…">Enregistrer</Submit>
      </ActionForm>
      <p className="mt-6 text-[15px]"><Link className="text-accent-ink underline underline-offset-2" href="/app">Aller au tableau de bord</Link></p>
    </>
  );
}
