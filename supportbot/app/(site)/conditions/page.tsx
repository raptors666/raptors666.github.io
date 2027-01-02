import { contactEmail, LEGAL } from "@/lib/legal";
export const metadata = { title: "Conditions de vente et d'utilisation" };
export default function Page() {
  return (
    <article className="prose-legal mx-auto px-5 py-16">
      <h1 className="text-4xl font-extrabold">Conditions de vente et d&apos;utilisation</h1>
      <h2>1. Objet</h2><p>SupportBot, édité par {LEGAL.company}, permet à des professionnels de créer des chatbots et de les installer sur leurs sites.</p>
      <h2>2. Formules et limites</h2><p>Chaque formule comprend un nombre de chatbots et de messages par mois civil, indiqué sur la page Tarifs. Un message est une question de visiteur à laquelle le chatbot répond. Une fois la limite atteinte, les réponses sont suspendues jusqu&apos;au mois suivant ou jusqu&apos;au changement de formule. Aucun dépassement n&apos;est facturé.</p>
      <h2>3. Prix et paiement</h2><p>Les abonnements sont mensuels, payables d&apos;avance par carte avec Stripe et renouvelés automatiquement chaque mois. Les factures sont disponibles dans le tableau de bord.</p>
      <h2>4. Changement et résiliation</h2><p>Vous pouvez changer de formule ou résilier à tout moment depuis le tableau de bord. La résiliation prend effet à la fin du mois payé. La suppression du compte met fin à l&apos;abonnement immédiatement, sans remboursement de la période en cours.</p>
      <h2>5. Réponses de l&apos;intelligence artificielle</h2><p>Les réponses sont produites automatiquement à partir de vos contenus. Malgré les précautions prises, une réponse peut être inexacte ou incomplète. Vous restez responsable des contenus fournis et de l&apos;information donnée à vos clients. Le service ne doit pas servir à fournir un avis médical, juridique ou financier personnalisé.</p>
      <h2>6. Usages interdits</h2><p>Il est interdit d&apos;utiliser le service pour un contenu illicite ou trompeur, de contourner les limites techniques ou d&apos;y déposer des données de santé, des données bancaires ou des mots de passe.</p>
      <h2>7. Disponibilité et responsabilité</h2><p>Le service est fourni avec une obligation de moyens. Notre responsabilité est limitée aux sommes versées au cours des douze derniers mois, sauf faute lourde ou disposition légale contraire.</p>
      <h2>8. Données personnelles</h2><p>Pour les conversations de vos visiteurs, vous êtes responsable du traitement et SupportBot agit comme sous-traitant, uniquement sur vos instructions et avec les prestataires listés dans la politique de confidentialité.</p>
      <h2>9. Droit applicable</h2><p>Ces conditions sont soumises au droit français. Contact : {contactEmail}.</p>
    </article>
  );
}
