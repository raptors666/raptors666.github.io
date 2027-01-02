import { contactEmail, LEGAL } from "@/lib/legal";
export const metadata = { title: "Politique de confidentialité" };
export default function Page() {
  return (
    <article className="prose-legal mx-auto px-5 py-16">
      <h1 className="text-4xl font-extrabold">Politique de confidentialité</h1>
      <h2>Qui est responsable ?</h2><p>{LEGAL.company} est responsable des données des comptes clients. Pour les conversations avec un chatbot installé sur un site, le responsable est l&apos;entreprise qui exploite ce site ; SupportBot intervient comme sous-traitant.</p>
      <h2>Données traitées</h2>
      <ul>
        <li>Compte : nom, entreprise, e-mail, mot de passe chiffré, date d&apos;acceptation des conditions. Base légale : le contrat.</li>
        <li>Abonnement : formule, état et identifiants Stripe. Nous ne voyons jamais votre numéro de carte.</li>
        <li>Visiteurs : messages, nom et e-mail s&apos;ils les donnent, page d&apos;origine, date du consentement. Base légale : le consentement, demandé avant le premier message.</li>
        <li>Sécurité : une empreinte de l&apos;adresse IP, gardée deux jours au plus pour limiter les abus. L&apos;adresse elle-même n&apos;est pas enregistrée.</li>
      </ul>
      <h2>Démonstration de la page d&apos;accueil</h2><p>Vos messages sont transmis à l&apos;IA pour obtenir une réponse. Nous ne les enregistrons pas.</p>
      <h2>Prestataires</h2>
      <ul>
        <li>Supabase : base de données, fichiers et connexion.</li><li>Vercel : hébergement de l&apos;application.</li>
        <li>Anthropic : production des réponses. Reçoit les messages et les contenus utiles à la réponse.</li><li>Stripe : paiements et factures.</li>
      </ul>
      <p>Certains de ces prestataires sont situés aux États-Unis. Ces transferts sont encadrés par leurs clauses contractuelles types ou par le cadre de protection des données UE-États-Unis.</p>
      <h2>Durées de conservation</h2>
      <ul><li>Conversations : durée choisie par l&apos;entreprise, de 30 jours à 3 ans, un an par défaut.</li><li>Compte : jusqu&apos;à sa suppression.</li><li>Journaux techniques : 90 jours.</li><li>Factures : durée légale, chez Stripe.</li></ul>
      <h2>Vos droits</h2><p>Vous disposez d&apos;un droit d&apos;accès, de rectification, d&apos;effacement, de limitation, d&apos;opposition et de portabilité. L&apos;export et la suppression du compte sont dans les Paramètres. Un visiteur peut effacer sa conversation depuis la fenêtre de discussion. Pour toute demande : {contactEmail}. Vous pouvez aussi saisir la CNIL, cnil.fr.</p>
      <h2>Cookies</h2><p>SupportBot n&apos;utilise que le cookie nécessaire à la connexion et mémorise votre choix de thème dans le navigateur. Le chatbot garde l&apos;identifiant de la conversation après votre accord, pour la reprendre d&apos;une page à l&apos;autre. Aucun cookie publicitaire ni de mesure d&apos;audience.</p>
    </article>
  );
}
