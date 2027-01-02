import { contactEmail, LEGAL } from "@/lib/legal";
export const metadata = { title: "Mentions légales" };
export default function Page() {
  return (
    <article className="prose-legal mx-auto px-5 py-16">
      <h1 className="text-4xl font-extrabold">Mentions légales</h1>
      <h2>Éditeur</h2>
      <ul><li>{LEGAL.company}</li><li>{LEGAL.form}</li><li>{LEGAL.registration}</li><li>{LEGAL.vat}</li><li>{LEGAL.address}</li></ul>
      <p>Directeur de la publication : {LEGAL.director}</p>
      <h2>Contact</h2>
      <ul><li>{contactEmail}</li><li>{LEGAL.phone}</li></ul>
      <h2>Hébergement</h2>
      <p>Application : Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis, vercel.com.</p>
      <p>Base de données et fichiers : Supabase, supabase.com.</p>
      <h2>Propriété intellectuelle</h2>
      <p>La marque, le logo, les illustrations et l&apos;interface de SupportBot appartiennent à l&apos;éditeur. Les contenus ajoutés par les clients restent leur propriété.</p>
    </article>
  );
}
