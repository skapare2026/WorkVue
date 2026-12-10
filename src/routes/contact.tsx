import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { MarketingShell, SectionTitle } from "@/components/marketing";
import { LeadForm } from "@/components/lead-form";
import { QuoteForm } from "@/components/quote-form";
import { submitEnquiry } from "@/lib/demo.functions";

type Intent = "sales" | "book_demo" | "quote" | "addon";
export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>): { intent?: Intent; addon?: string } => ({
    ...(["book_demo", "quote", "addon"].includes(String(search["intent"])) ? { intent: search["intent"] as Intent } : {}),
    ...(typeof search["addon"] === "string" && search["addon"].length <= 150 ? { addon: search["addon"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Contact sales, request a quote or book a demo — WORKVUE" },
      { name: "description", content: "Talk to Skapare about WORKVUE pricing, enterprise customization, rollout or a personalized demonstration." },
      { property: "og:title", content: "Contact WORKVUE sales" },
      { property: "og:description", content: "Request a custom WORKVUE quote or personalized demo." },
      { property: "og:type", content: "website" }, { property: "og:url", content: "https://www.skapare.app/contact" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://www.skapare.app/contact" }],
  }),
  component: Contact,
});

function Contact() {
  const { intent, addon } = Route.useSearch();
  const [kind, setKind] = useState<Intent>(intent ?? "sales");
  const [done, setDone] = useState(false);
  const send = useServerFn(submitEnquiry);
  const quoting = kind === "quote" || kind === "addon";
  return <MarketingShell>
    <section className="mx-auto max-w-4xl px-4 py-16">
      <SectionTitle eyebrow="Talk to us" title={quoting ? (kind === "addon" ? "Discuss a premium add-on" : "Request a custom quote") : kind === "book_demo" ? "Schedule a personalized demo" : "Contact sales"} desc="Tell us about your organization and requirements. The Skapare team will respond using your business contact details." />
      <div className="mx-auto mt-8 flex w-fit max-w-full flex-wrap rounded-lg border bg-card p-1 text-sm">
        {([["sales", "Contact sales"], ["book_demo", "Book a demo"], ["quote", "Custom quote"]] as const).map(([value, label]) => <button key={value} type="button" onClick={() => setKind(value)} className={`rounded-md px-4 py-1.5 font-medium ${(quoting ? "quote" : kind) === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{label}</button>)}
      </div>
      <div className="mt-6 rounded-2xl border bg-card p-5 shadow-card sm:p-7">
        {quoting ? <QuoteForm {...(kind === "addon" && addon ? { addon } : {})} /> : done ? <div className="py-10 text-center" role="status"><CheckCircle2 className="mx-auto size-10 text-accent" /><h3 className="mt-3 font-display text-xl font-bold">Thanks — we've received your request</h3><p className="mt-1 text-sm text-muted-foreground">A member of the Skapare team will contact you.</p></div> : <LeadForm withMessage submitLabel={kind === "book_demo" ? "Request demo" : "Send enquiry"} onSubmit={async (values) => { await send({ data: { ...values, kind: kind === "book_demo" ? "book_demo" : "sales" } }); setDone(true); }} />}
      </div>
    </section>
  </MarketingShell>;
}
