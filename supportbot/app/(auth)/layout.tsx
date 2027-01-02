import { Logo, Mascot } from "@/components/brand";
import { ThemeToggle } from "@/components/client";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <div className="flex items-center justify-between"><Logo /><ThemeToggle /></div>
        <main className="rise m-auto w-full max-w-[400px] py-10">{children}</main>
      </div>
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-soft p-14 lg:flex">
        <p className="max-w-[16ch] text-4xl leading-tight font-extrabold tracking-tight">Il est 3 h du matin. Votre support répond.</p>
        <Mascot className="float w-[min(460px,80%)] self-center" />
      </aside>
    </div>
  );
}
