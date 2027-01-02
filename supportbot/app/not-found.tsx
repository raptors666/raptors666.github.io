import Link from "next/link";
import { Mascot } from "@/components/brand";

export default function NotFound() {
  return <main className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6 text-center"><Mascot className="h-44 w-auto" /><h1 className="text-3xl font-extrabold">Cette page n&apos;existe pas</h1><p className="text-muted">Le lien est incorrect, ou la page a été supprimée.</p><Link href="/" className="btn btn-primary">Revenir à l&apos;accueil</Link></main>;
}
