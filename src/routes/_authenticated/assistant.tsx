import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Bot, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Inp, PageHeader, Panel, Tag } from "@/components/kit";
import { useHR } from "@/lib/hr-store";
import { answer, POLICIES, type Reply } from "@/lib/assistant";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "AI HR Assistant — WORKVUE" }, { name: "description", content: "Rule-based HR assistant simulation for policies and workforce questions." }, { property: "og:title", content: "AI HR Assistant — WORKVUE" }, { property: "og:description", content: "AI workflow simulation for HR." }] }),
  component: Assistant,
});
const SAMPLES = ["What is the leave policy?", "How do I apply for leave?", "Who is available for EV AC charger install in Pune tomorrow?", "Show scheduling conflicts", "Suggest actions for HR managers"];
type Msg = { from: "user" | "bot"; text: string; reply?: Reply };

function Assistant() {
  const st = useHR();
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "bot", text: "Hello! I'm the WORKVUE HR assistant (simulation). Ask about policies, leave, field availability or conflicts." }]);
  const [q, setQ] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);
  const ask = (text: string) => { if (!text.trim()) return; const r = answer(text, st, st.role); setMsgs((m) => [...m, { from: "user", text }, { from: "bot", text: r.text, reply: r }]); setQ(""); };
  return (
    <div className="space-y-5">
      <PageHeader title="AI HR Assistant" desc="Answers come from fictional policies and shared demo records"><Tag>Simulated</Tag></PageHeader>
      <div className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-2.5 text-sm"><b>AI Workflow Simulation</b> — deterministic, rule-based responses. No live AI model is connected and no messages are sent.</div>
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <Panel className="flex h-[60vh] flex-col p-0 md:p-0">
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {msgs.map((m, i) => m.from === "user" ? (
              <div key={i} className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-sm text-primary-foreground">{m.text}</div>
            ) : (
              <div key={i} className="flex gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent"><Bot className="size-4" /></div>
                <div className="min-w-0 text-sm">
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  {!!m.reply?.refs?.length && <p className="mt-2 text-xs text-muted-foreground">Policy references: {m.reply.refs.join(", ")}</p>}
                  {m.reply?.actions && <div className="mt-2 flex flex-wrap gap-2">{m.reply.actions.map((a) => <Button key={a.to} asChild size="sm" variant="outline"><Link to={a.to}>{a.label}</Link></Button>)}</div>}
                </div>
              </div>
            ))}
            <div ref={end} />
          </div>
          <form className="flex gap-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
            <Inp aria-label="Ask the HR assistant" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about leave, shifts, field availability…" />
            <Button type="submit" size="icon" aria-label="Send"><Send /></Button>
          </form>
        </Panel>
        <div className="space-y-4">
          <Panel title="Try asking"><div className="flex flex-col gap-2">{SAMPLES.map((s) => <Button key={s} variant="outline" size="sm" className="h-auto justify-start whitespace-normal py-1.5 text-left" onClick={() => ask(s)}>{s}</Button>)}</div></Panel>
          <Panel title="Approved policy references"><ul className="space-y-1 text-sm">{Object.entries(POLICIES).map(([id, p]) => <li key={id}><span className="font-mono text-xs text-muted-foreground">{id}</span> {p.title}</li>)}</ul></Panel>
        </div>
      </div>
    </div>
  );
}
