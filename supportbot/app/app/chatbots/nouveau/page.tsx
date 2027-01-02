import Link from "next/link";
import { createChatbot } from "@/app/actions/chatbots";
import { ActionForm, Submit } from "@/components/client";
import { Field, Notice, PageHeader } from "@/components/ui";
import { requireAccount } from "@/lib/session";

export const metadata = { title: "Nouveau chatbot" };

export default async function Page() {
  const { db, plan } = await requireAccount();
  const { count } = await db.from("chatbots").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= plan.maxChatbots)
    return (
      <>
        <PageHeader title="Nouveau chatbot" />
        <Notice>La formule {plan.name} comprend {plan.maxChatbots} chatbot{plan.maxChatbots > 1 ? "s" : ""}. <Link href="/app/facturation" className="font-semibold underline underline-offset-2">Changer de formule</Link></Notice>
      </>
    );
  return (
    <>
      <PageHeader title="Nouveau chatbot" text="Deux réponses suffisent pour commencer. Vous réglerez le reste ensuite." />
      <div className="card max-w-2xl p-6">
        <ActionForm action={createChatbot}>
          <Field label="Nom du chatbot" hint="Pour vous y retrouver. Vos visiteurs ne le voient pas."><input className="input" name="name" required maxLength={80} placeholder="Support boutique en ligne" /></Field>
          <Field label="Votre entreprise en quelques lignes" hint="Activité, horaires, livraison, retours : tout ce que vos clients demandent souvent.">
            <textarea className="input min-h-44" name="company_info" maxLength={8000} placeholder={"Nous vendons du café torréfié à Lyon.\nLivraison en France sous 3 jours, offerte dès 40 €.\nRetours acceptés pendant 14 jours."} />
          </Field>
          <Submit pendingLabel="Création…" className="btn btn-primary justify-self-start">Créer le chatbot</Submit>
        </ActionForm>
      </div>
    </>
  );
}
