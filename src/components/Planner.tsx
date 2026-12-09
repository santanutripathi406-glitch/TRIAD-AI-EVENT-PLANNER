"use client";
import { useEffect, useState } from "react";
import type { EventInput, EventType, Plan } from "@/types";
import { TYPE_NAME } from "@/data/event-categories";
import { validateInput } from "@/lib/validation";
import { clearSaved, loadSaved, save } from "@/lib/storage";
import { exportPdf } from "@/lib/pdf-export";

const R = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const tm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const TABS = ["Overview", "Schedule", "Budget", "Checklist", "Risk Analysis", "Agent Activity"];
const AGENTS = [["MASTERmind", "Breaks the event into tasks, priorities and dependencies.", "var(--em)"], ["WORKHORSE", "Builds the timeline, budget split and checklist.", "var(--vi)"], ["DEVIL’S ADVOCATE", "Audits the math, conflicts and risks; sends fixes back.", "var(--am)"]];

export default function Planner() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [ck, setCk] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ type: "fest" as EventType, date: "", budget: "", guests: "", loc: "", start: "10:00", dur: "6", outdoor: false });

  useEffect(() => { const s = loadSaved(); if (s) { setPlan(s.plan); setCk(s.ck || {}); } }, []);

  async function generate() {
    const [h, m] = f.start.split(":").map(Number);
    const inp: EventInput = { type: f.type, date: f.date, budget: Number(f.budget), guests: Number(f.guests), loc: f.loc, dur: Number(f.dur), startMin: h * 60 + m, outdoor: f.outdoor };
    const e = validateInput(inp); setErr(e); if (e) return;
    setBusy(true);
    try {
      const res = await fetch("/api/generate-plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(inp) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setPlan(data); setCk({}); setTab(0); save(data, {});
    } catch (x) { setErr("Planning failed: " + (x as Error).message); } finally { setBusy(false); }
  }
  function toggle(id: string) { const n = { ...ck, [id]: !ck[id] }; setCk(n); if (plan) save(plan, n); }
  function reset() { clearSaved(); setPlan(null); setCk({}); }

  return (
    <div className="w">
      <div className="nav"><span className="logo">TRIAD</span>{plan && <span><button className="noprint" onClick={exportPdf}>Export PDF</button> <button onClick={reset}>New plan</button></span>}</div>
      {!plan ? (
        <section>
          <p className="mu">Three Agents. One Plan. Zero Overlooked Details.</p>
          <h1>Plan smarter.<br />Execute flawlessly.</h1>
          <p className="mu" style={{ maxWidth: 560 }}>Enter your event basics. Mastermind decomposes, Workhorse builds the schedule, budget and checklist, and Devil’s Advocate audits and sends fixes back before you see an “approved” plan.</p>
          <div className="g3" style={{ margin: "20px 0" }}>{AGENTS.map(([n, d, c]) => <div className="card" key={n}><b style={{ color: c }}>{n}</b><p className="mu">{d}</p></div>)}</div>
          <div className="flow">{["MASTERmind", "WORKHORSE", "DEVIL’S ADVOCATE", "REVISION", "APPROVED PLAN"].map((s, i) => <span key={s}>{i ? "→ " : ""}{s}</span>)}</div>
          <div className="card"><h2>Create your event plan</h2>
            <div className="f">
              <div><label>Event type *</label><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as EventType })}>{(Object.keys(TYPE_NAME) as EventType[]).map((k) => <option key={k} value={k}>{TYPE_NAME[k]}</option>)}</select></div>
              <div><label>Event date *</label><input type="date" min={new Date().toISOString().slice(0, 10)} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></div>
              <div><label>Total budget (₹) *</label><input type="number" placeholder="150000" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} /></div>
              <div><label>Number of guests *</label><input type="number" placeholder="200" value={f.guests} onChange={(e) => setF({ ...f, guests: e.target.value })} /></div>
              <div><label>Location (optional)</label><input value={f.loc} onChange={(e) => setF({ ...f, loc: e.target.value })} /></div>
              <div><label>Start time</label><input type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></div>
              <div><label>Duration (hours)</label><input type="number" value={f.dur} onChange={(e) => setF({ ...f, dur: e.target.value })} /></div>
              <div><label>Venue</label><select value={f.outdoor ? "out" : "in"} onChange={(e) => setF({ ...f, outdoor: e.target.value === "out" })}><option value="in">Indoor</option><option value="out">Outdoor</option></select></div>
            </div>
            <div className="er" role="alert">{err}</div>
            <button className="p" disabled={busy} onClick={generate}>{busy ? "Agents working…" : "Create My Event Plan"}</button>
          </div>
        </section>
      ) : <Results plan={plan} ck={ck} toggle={toggle} tab={tab} setTab={setTab} />}
      <footer className="mu" style={{ marginTop: 40, fontSize: 12 }}>TRIAD · {plan?.mode ?? "Local Planning Mode"} · estimates only, not vendor quotes</footer>
    </div>
  );
}

function Results({ plan, ck, toggle, tab, setTab }: { plan: Plan; ck: Record<string, boolean>; toggle: (id: string) => void; tab: number; setTab: (n: number) => void }) {
  const { inp, out, final, fixed, status } = plan;
  const hi = final.filter((x) => x.sev === "High").length;
  const cont = out.budget.find((b) => b.cat === "Contingency");
  const done = out.check.filter((c) => ck[c.id]).length;
  const phases = [...new Set(out.check.map((c) => c.ph))];
  const rows = [...final.map((x) => ({ ...x, st: x.to === "User" ? "Open — needs you" : "Open" })), ...fixed.filter((x) => !final.some((y) => y.key === x.key && y.title === x.title)).map((x) => ({ ...x, st: "Resolved in revision" }))];
  const panes = [
    <div key="o"><div className="g3">
      <div className="card"><div className="mu">Event</div><h2>{TYPE_NAME[inp.type]}</h2><div className="mu">{inp.date}{inp.loc ? " · " + inp.loc : ""}</div></div>
      <div className="card"><div className="mu">Guests · Budget</div><h2>{inp.guests} · {R(inp.budget)}</h2><div className="mu">{R(out.perGuest)} per guest</div></div>
      <div className="card"><div className="mu">Budget utilisation</div><h2>{((out.allocated / inp.budget) * 100).toFixed(1)}%</h2><div className="bar"><i style={{ width: Math.min(100, (out.allocated / inp.budget) * 100) + "%" }} /></div><div className="mu">Contingency {cont ? R(cont.amt) : "none"} · Remaining (unallocated) {R(out.unallocated)}</div></div></div>
      <div className="g3" style={{ marginTop: 14 }}>
      <div className="card" style={{ borderTop: "3px solid var(--em)" }}><b style={{ color: "var(--em)" }}>MASTERmind</b><div className="mu">Status: done</div><p>{plan.tasks.length} tasks{plan.log.some((l) => l.a === "Mastermind" && l.rev.startsWith("Revision")) ? ", revised after audit" : ""}</p></div>
      <div className="card" style={{ borderTop: "3px solid var(--vi)" }}><b style={{ color: "var(--vi)" }}>WORKHORSE</b><div className="mu">Status: done</div><p>{out.schedule.length} activities · {R(out.allocated)} allocated · {R(out.unallocated)} unallocated</p></div>
      <div className="card" style={{ borderTop: "3px solid var(--am)" }}><b style={{ color: "var(--am)" }}>DEVIL’S ADVOCATE</b><div className="mu">Status: final verdict given</div><p>{plan.audits.length} audit(s): {plan.audits.map((a) => a.findings.length).join(" → ")} findings</p></div></div>
    <div className="card" style={{ marginTop: 14, borderColor: hi ? "var(--rd)" : "var(--em)" }}>{out.limitations.length > 0 && <div className="mu" style={{ marginBottom: 8 }}>⚠ {out.limitations.length} schedule limitation(s) — see Schedule tab.</div>}<div className="mu">Validation status</div><h2 style={{ color: hi ? "var(--rd)" : "var(--em)" }}>{status}</h2><div className="mu">{plan.rounds} revision round(s). {fixed.length} fixable issue(s) caught in the first audit; {hi} High unresolved. {final.filter((x) => x.to === "User").length} item(s) need your attention.</div></div></div>,
    <div key="s" className="card wrap">{out.limitations.length > 0 && <div style={{ borderLeft: "3px solid var(--am)", paddingLeft: 12, marginBottom: 12 }}><b>Schedule limitations</b>{out.limitations.map((l, i) => <div key={i} className="mu">{l}</div>)}</div>}<p className="mu">Event window {tm(plan.window.start)}–{tm(plan.window.end)} ({inp.dur} h) — setup and cleanup are included inside it.</p>{out.schedule.length === 0 ? <p>No schedule could be built for this duration.</p> : <table><thead><tr><th>Time</th><th>Activity</th><th>Dur</th><th>Task</th><th>Priority</th><th>After</th></tr></thead><tbody>{out.schedule.map((s) => <tr key={s.id}><td>{tm(s.start)}–{tm(s.end)}</td><td><b>{s.name}</b><div className="mu">{s.desc}</div></td><td>{s.end - s.start} min</td><td>{s.taskId} · {plan.tasks.find((t) => t.id === s.taskId)?.name}</td><td><span className={"tag " + s.pr}>{s.pr}</span></td><td>{s.dep.join(", ") || "—"}</td></tr>)}</tbody></table>}</div>,
    <div key="b" className="card wrap"><table><thead><tr><th>Category</th><th>Estimate</th><th>% of total</th><th /></tr></thead><tbody>{out.budget.map((b) => <tr key={b.cat}><td>{b.cat}</td><td>{R(b.amt)}</td><td>{b.pct.toFixed(1)}%</td><td style={{ width: "35%" }}><div className="bar"><i style={{ width: b.pct * 2.5 + "%" }} /></div></td></tr>)}<tr><th>Total allocated</th><th>{R(out.allocated)}</th><th>{((out.allocated / inp.budget) * 100).toFixed(1)}%</th><th /></tr></tbody></table><p className="mu">Planned: {R(out.allocated)} · Remaining (unallocated): {R(out.unallocated)} · Per guest: {R(out.perGuest)} · Total: {R(inp.budget)}</p></div>,
    <div key="c" className="card"><b>{done}/{out.check.length} done</b><div className="bar"><i style={{ width: (done / out.check.length) * 100 + "%" }} /></div>{phases.map((p) => <div key={p}><h3>{p}</h3>{out.check.filter((c) => c.ph === p).map((c) => <label key={c.id} style={{ color: "var(--tx)", display: "flex", gap: 8, alignItems: "center", margin: "6px 0" }}><input type="checkbox" style={{ width: "auto" }} checked={!!ck[c.id]} onChange={() => toggle(c.id)} /> {c.text} <span className={"tag " + c.pr}>{c.pr}</span></label>)}</div>)}</div>,
    <div key="r" className="card wrap"><p className="mu">Critical = High severity (blocks approval). Warnings = Medium/Low.</p>{(["Critical", "Warnings"] as const).map((g) => { const L = rows.filter((x) => (x.sev === "High") === (g === "Critical")); return <div key={g}><h3>{g} ({L.length})</h3>{L.length === 0 ? <p className="mu">None.</p> : <table><thead><tr><th>Severity</th><th>Finding</th><th>Why it matters</th><th>Mitigation</th><th>Status</th></tr></thead><tbody>{L.map((x, i) => <tr key={i}><td><span className={"tag " + x.sev}>{x.sev}</span></td><td>{x.title}</td><td>{x.why}</td><td>{x.fix}</td><td className={x.st.startsWith("Resolved") ? "ok" : ""}>{x.st}</td></tr>)}</tbody></table>}</div>; })}</div>,
    <div key="a" className="card log">{plan.log.map((l, i) => <div key={i}><b>{l.a}</b> · {l.act} → {l.res} {l.issue && <span className="tag Medium">{l.issue}</span>} <span className="mu">[{l.rev}]</span></div>)}<h3>Audit history (all findings, per round)</h3>{plan.audits.map((a) => <div key={a.round}><b>Audit {a.round + 1}</b> — {a.findings.length} findings{a.findings.map((x, i) => <div key={i} className="mu"><span className={"tag " + x.sev}>{x.sev}</span> {x.title} → {x.to}</div>)}</div>)}<p><b>Final verification:</b> {status}.</p></div>,
  ];
  return (<section>
    <h1 className="print-title" style={{ fontSize: 24 }}>TRIAD event plan — {TYPE_NAME[inp.type]}, {inp.date} ({status})</h1>
    <div className="tabs">{TABS.map((t, i) => <button key={t} className={i === tab ? "on" : ""} onClick={() => setTab(i)}>{t}</button>)}</div>
    {panes.map((p, i) => <div key={i} className="pane" style={{ display: i === tab ? "block" : "none" }}>{p}</div>)}
  </section>);
}
