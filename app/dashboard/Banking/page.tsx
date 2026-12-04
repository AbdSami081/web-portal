import Link from "next/link";
import { ArrowUpRight, Landmark, Send, WalletCards } from "lucide-react";

const bankingSections = [
  {
    title: "Incoming Payments",
    description: "Record and review payments received from customers and other accounts.",
    href: "/dashboard/Banking/IncomingPayments",
    icon: WalletCards,
  },
  {
    title: "Outgoing Payments",
    description: "Record and review payments made to vendors and other accounts.",
    href: "/dashboard/Banking/OutgoingPayments",
    icon: Send,
  },
];

export default function BankingHomePage() {
  return (
    <main className="space-y-6 p-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Landmark className="size-5 text-slate-600" />
          <h1 className="text-xl font-semibold text-slate-900">Banking</h1>
        </div>
        <p className="text-sm text-muted-foreground">Manage banking transactions and payments.</p>
      </header>

      <section aria-label="Banking sections" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {bankingSections.map(({ title, description, href, icon: Icon }) => (
          <Link
            key={title}
            href={href}
            className="group rounded-xl border bg-white p-5 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <div className="flex items-start justify-between">
              <span className="flex size-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Icon className="size-5" />
              </span>
              <ArrowUpRight className="size-4 text-slate-400 transition-colors group-hover:text-slate-900" />
            </div>
            <h2 className="mt-5 font-semibold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </Link>
        ))}
      </section>
    </main>
  );
}
