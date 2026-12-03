import Link from "next/link";
import { ArrowUpRight, CalendarDays, Megaphone, Target } from "lucide-react";

const crmSections = [
  {
    title: "Activities",
    description: "Create, review, and follow up on customer activities.",
    href: "/dashboard/CRM/Activity",
    icon: CalendarDays,
  },
  {
    title: "Campaigns",
    description: "Plan campaigns and manage their target business partners.",
    href: "/dashboard/CRM/Campaign",
    icon: Megaphone,
  },
  {
    title: "Opportunities",
    description: "Track sales opportunities, stages, and potential revenue.",
    href: "/dashboard/CRM/Opportunity",
    icon: Target,
  },
];

export default function CRMHomePage() {
  return (
    <main className="space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold text-slate-900">CRM</h1>
        <p className="text-sm text-muted-foreground">
          Manage activities, campaigns, and sales opportunities.
        </p>
      </header>

      <section aria-label="CRM sections" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {crmSections.map(({ title, description, href, icon: Icon }) => (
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
