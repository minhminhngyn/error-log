import { useState, useEffect, useRef } from "react";

// ── Q-type catalog ────────────────────────────────────────────────────────────
const Q_TYPES = [
  "01 · Short Answer","02 · Sentence Completion","03 · List Selection",
  "04 · Classification","05 · Table Completion","06 · Flow Chart",
  "07 · Diagram Completion","08 · Multiple Choice","09 · Summary Completion",
  "10 · Matching Endings","11 · Choosing a Title","12 · T/F/Not Given",
  "13 · Matching Headings","14 · Paragraph Info",
];

const ERROR_CATS = [
  { id: "word_limit",  label: "Word Limit Violated",  color: "#FF5F4B", icon: "📏" },
  { id: "tfng",        label: "False vs Not Given",    color: "#FF9F1C", icon: "🔄" },
  { id: "paraphrase",  label: "Missed Paraphrase",     color: "#C77DFF", icon: "🔍" },
  { id: "spelling",    label: "Spelling Error",         color: "#4CC9F0", icon: "✏️" },
  { id: "wrong_type",  label: "Wrong Answer Type",     color: "#F72585", icon: "❌" },
  { id: "time",        label: "Time Mismanagement",    color: "#06D6A0", icon: "⏱" },
  { id: "heading",     label: "Heading = Detail Trap", color: "#FFD166", icon: "🪤" },
  { id: "other",       label: "Other",                 color: "#8B8FA8", icon: "📌" },
];

const MASTERY = [
  { id: "new",      label: "New Error",      color: "#f87171", dot: "#f87171" },
  { id: "learning", label: "Still Learning", color: "#FFD166", dot: "#FFD166" },
  { id: "mastered", label: "Mastered",       color: "#4ade80", dot: "#4ade80" },
];

const EMPTY_FORM = {
  date: new Date().toISOString().slice(0, 10),
  qtype: "",
  errorCat: "",
  myAnswer: "",
  correctAnswer: "",
  passage: "",
  whyWrong: "",
  rule: "",
  mastery: "new",
};

// ── storage helpers ───────────────────────────────────────────────────────────
async function loadLogs() {
  try {
    const r = await window.storage.get("ielts_error_logs");
    return r ? JSON.parse(r.value) : [];
  } catch { return []; }
}
async function saveLogs(logs) {
  try { await window.storage.set("ielts_error_logs", JSON.stringify(logs)); } catch {}
}

// ── tiny helpers ──────────────────────────────────────────────────────────────
const fmt = (d) => new Date(d).toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" });
const getCat  = (id) => ERROR_CATS.find(c => c.id === id) || ERROR_CATS[7];
const getMastery = (id) => MASTERY.find(m => m.id === id) || MASTERY[0];

// ── styles ────────────────────────────────────────────────────────────────────
const F = "'DM Mono', 'Fira Code', monospace";
const S = "'Playfair Display', Georgia, serif";

const css = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Playfair+Display:ital,wght@0,700;0,900;1,700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #080A0F; }
  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: #2A2D3E; border-radius: 2px; }
  textarea, input, select { font-family: inherit; }
`;

// ── main ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [logs, setLogs]       = useState([]);
  const [view, setView]       = useState("dashboard"); // dashboard | log | entry | detail
  const [form, setForm]       = useState(EMPTY_FORM);
  const [editId, setEditId]   = useState(null);
  const [detail, setDetail]   = useState(null);
  const [filter, setFilter]   = useState({ qtype: "", cat: "", mastery: "" });
  const [search, setSearch]   = useState("");
  const [loaded, setLoaded]   = useState(false);
  const formRef = useRef(null);

  // load
  useEffect(() => { loadLogs().then(l => { setLogs(l); setLoaded(true); }); }, []);

  const save = async (updated) => { setLogs(updated); await saveLogs(updated); };

  const submitEntry = async () => {
    if (!form.qtype || !form.errorCat || !form.myAnswer || !form.correctAnswer || !form.whyWrong) return;
    let updated;
    if (editId) {
      updated = logs.map(l => l.id === editId ? { ...form, id: editId } : l);
      setEditId(null);
    } else {
      const entry = { ...form, id: Date.now().toString() };
      updated = [entry, ...logs];
    }
    await save(updated);
    setForm(EMPTY_FORM);
    setView("log");
  };

  const deleteEntry = async (id) => {
    await save(logs.filter(l => l.id !== id));
    setDetail(null); setView("log");
  };

  const startEdit = (entry) => {
    setForm({ ...entry }); setEditId(entry.id); setView("entry");
  };

  const updateMastery = async (id, mastery) => {
    const updated = logs.map(l => l.id === id ? { ...l, mastery } : l);
    await save(updated);
    setDetail(updated.find(l => l.id === id));
  };

  // stats
  const totalErrors   = logs.length;
  const masteredCount = logs.filter(l => l.mastery === "mastered").length;
  const newCount      = logs.filter(l => l.mastery === "new").length;
  const pctMastered   = totalErrors ? Math.round(masteredCount / totalErrors * 100) : 0;
  const topCat = (() => {
    const counts = {};
    logs.forEach(l => { counts[l.errorCat] = (counts[l.errorCat] || 0) + 1; });
    const sorted = Object.entries(counts).sort((a,b) => b[1]-a[1]);
    return sorted[0] ? getCat(sorted[0][0]) : null;
  })();
  const topQtype = (() => {
    const counts = {};
    logs.forEach(l => { counts[l.qtype] = (counts[l.qtype] || 0) + 1; });
    const sorted = Object.entries(counts).sort((a,b) => b[1]-a[1]);
    return sorted[0] ? sorted[0][0] : null;
  })();

  // filtered list
  const filtered = logs.filter(l => {
    if (filter.qtype && l.qtype !== filter.qtype) return false;
    if (filter.cat   && l.errorCat !== filter.cat) return false;
    if (filter.mastery && l.mastery !== filter.mastery) return false;
    if (search) {
      const q = search.toLowerCase();
      return l.myAnswer?.toLowerCase().includes(q)
        || l.correctAnswer?.toLowerCase().includes(q)
        || l.whyWrong?.toLowerCase().includes(q)
        || l.rule?.toLowerCase().includes(q)
        || l.passage?.toLowerCase().includes(q);
    }
    return true;
  });

  if (!loaded) return (
    <div style={{ background:"#080A0F", minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", color:"#3A3D50", fontFamily: F, fontSize:13 }}>
      Loading your error log…
    </div>
  );

  return (
    <div style={{ background:"#080A0F", minHeight:"100vh", fontFamily: F, color:"#E0E0EC" }}>
      <style>{css}</style>

      {/* ── HEADER ── */}
      <div style={{ background:"#0C0E16", borderBottom:"1px solid #1C1F2E", padding:"0 24px", display:"flex", alignItems:"center", justifyContent:"space-between", height:56 }}>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <div style={{ width:32, height:32, background:"#FF5F4B22", border:"1.5px solid #FF5F4B", borderRadius:6, display:"flex", alignItems:"center", justifyContent:"center", fontSize:14 }}>🔬</div>
          <div>
            <div style={{ fontFamily: S, fontWeight:700, fontSize:16, color:"#E8E8F4", letterSpacing:-0.3 }}>IELTS Error Lab</div>
            <div style={{ fontSize:9, color:"#3A3D50", letterSpacing:2, textTransform:"uppercase" }}>Reading · Error Analysis</div>
          </div>
        </div>
        <nav style={{ display:"flex", gap:2 }}>
          {[["dashboard","📊 Overview"],["log","📋 Error Log"],["entry","+ Log Error"]].map(([v,l]) => (
            <button key={v} onClick={() => { if(v==="entry"){setForm(EMPTY_FORM);setEditId(null);} setView(v); }}
              style={{ padding:"6px 14px", background: view===v ? "#1C1F2E" : "transparent", border:"none", borderRadius:6, color: view===v ? "#E0E0EC" : "#5A5D70", fontFamily: F, fontSize:11, fontWeight:500, cursor:"pointer", letterSpacing:0.5,
                ...(v==="entry" ? { background:"#FF5F4B", color:"#fff", fontWeight:700 } : {}),
                ...(view===v && v==="entry" ? { background:"#FF5F4B", color:"#fff" } : {}),
              }}>
              {l}
            </button>
          ))}
        </nav>
      </div>

      {/* ════════════════ DASHBOARD ════════════════ */}
      {view === "dashboard" && (
        <div style={{ maxWidth:860, margin:"0 auto", padding:"28px 24px" }}>

          {/* Big headline */}
          <div style={{ marginBottom:28 }}>
            <div style={{ fontFamily: S, fontSize:32, fontWeight:900, color:"#E8E8F4", lineHeight:1.1 }}>
              {totalErrors === 0 ? "Start tracking your errors." : `${totalErrors} error${totalErrors>1?"s":""} on record.`}
            </div>
            <div style={{ color:"#4A4D60", fontSize:12, marginTop:6, letterSpacing:1 }}>
              {totalErrors === 0 ? "Every mistake is a lesson. Log your first one." : `${masteredCount} mastered · ${newCount} need attention · ${pctMastered}% resolved`}
            </div>
          </div>

          {/* Stat cards */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12, marginBottom:24 }}>
            {[
              { label:"Total Logged",  value: totalErrors,    color:"#6C63FF", icon:"🗂" },
              { label:"New Errors",    value: newCount,        color:"#f87171", icon:"🆕" },
              { label:"In Progress",   value: logs.filter(l=>l.mastery==="learning").length, color:"#FFD166", icon:"📖" },
              { label:"Mastered",      value: masteredCount,   color:"#4ade80", icon:"✅" },
            ].map(s => (
              <div key={s.label} style={{ background:"#0C0E16", border:`1px solid ${s.color}22`, borderTop:`2px solid ${s.color}`, borderRadius:8, padding:"16px 14px" }}>
                <div style={{ fontSize:20, marginBottom:6 }}>{s.icon}</div>
                <div style={{ fontFamily: S, fontSize:28, fontWeight:900, color: s.color, lineHeight:1 }}>{s.value}</div>
                <div style={{ fontSize:10, color:"#4A4D60", letterSpacing:1.5, marginTop:4, textTransform:"uppercase" }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Mastery progress bar */}
          {totalErrors > 0 && (
            <div style={{ background:"#0C0E16", border:"1px solid #1C1F2E", borderRadius:8, padding:"18px 20px", marginBottom:24 }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}>
                <span style={{ fontSize:11, color:"#6A6D80", letterSpacing:1, textTransform:"uppercase" }}>Mastery Progress</span>
                <span style={{ fontSize:11, color:"#4ade80", fontWeight:700 }}>{pctMastered}% resolved</span>
              </div>
              <div style={{ height:6, background:"#1C1F2E", borderRadius:3, overflow:"hidden", display:"flex" }}>
                {[
                  { mastery:"mastered", color:"#4ade80" },
                  { mastery:"learning", color:"#FFD166" },
                  { mastery:"new",      color:"#f87171" },
                ].map(({ mastery, color }) => {
                  const cnt = logs.filter(l => l.mastery === mastery).length;
                  const pct = totalErrors ? cnt/totalErrors*100 : 0;
                  return pct > 0 ? <div key={mastery} style={{ height:"100%", width:`${pct}%`, background: color, transition:"width .5s" }} /> : null;
                })}
              </div>
              <div style={{ display:"flex", gap:16, marginTop:10 }}>
                {MASTERY.map(m => (
                  <div key={m.id} style={{ display:"flex", alignItems:"center", gap:5, fontSize:10, color:"#6A6D80" }}>
                    <div style={{ width:8, height:8, borderRadius:"50%", background: m.dot }} />
                    {m.label} ({logs.filter(l=>l.mastery===m.id).length})
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Error breakdown by category */}
          {totalErrors > 0 && (
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:24 }}>
              <div style={{ background:"#0C0E16", border:"1px solid #1C1F2E", borderRadius:8, padding:"18px 20px" }}>
                <div style={{ fontSize:10, color:"#4A4D60", letterSpacing:2, textTransform:"uppercase", marginBottom:14 }}>Errors by Category</div>
                {ERROR_CATS.map(cat => {
                  const cnt = logs.filter(l => l.errorCat === cat.id).length;
                  if (!cnt) return null;
                  return (
                    <div key={cat.id} style={{ marginBottom:10 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, marginBottom:3 }}>
                        <span style={{ color: cat.color }}>{cat.icon} {cat.label}</span>
                        <span style={{ color:"#6A6D80" }}>{cnt}</span>
                      </div>
                      <div style={{ height:3, background:"#1C1F2E", borderRadius:2 }}>
                        <div style={{ height:"100%", width:`${cnt/totalErrors*100}%`, background: cat.color, borderRadius:2 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ background:"#0C0E16", border:"1px solid #1C1F2E", borderRadius:8, padding:"18px 20px" }}>
                <div style={{ fontSize:10, color:"#4A4D60", letterSpacing:2, textTransform:"uppercase", marginBottom:14 }}>Errors by Question Type</div>
                {Q_TYPES.map(qt => {
                  const cnt = logs.filter(l => l.qtype === qt).length;
                  if (!cnt) return null;
                  return (
                    <div key={qt} style={{ marginBottom:10 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, marginBottom:3 }}>
                        <span style={{ color:"#8B8FC8" }}>{qt}</span>
                        <span style={{ color:"#6A6D80" }}>{cnt}</span>
                      </div>
                      <div style={{ height:3, background:"#1C1F2E", borderRadius:2 }}>
                        <div style={{ height:"100%", width:`${cnt/totalErrors*100}%`, background:"#6C63FF", borderRadius:2 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Weak spots callout */}
          {totalErrors > 0 && (topCat || topQtype) && (
            <div style={{ background:"#0C0E16", border:"1px solid #FF5F4B44", borderLeft:"3px solid #FF5F4B", borderRadius:8, padding:"16px 20px", display:"flex", gap:24 }}>
              <div style={{ fontSize:24 }}>⚠️</div>
              <div>
                <div style={{ fontSize:10, color:"#FF5F4B", letterSpacing:2, textTransform:"uppercase", marginBottom:6 }}>Watch These Weak Spots</div>
                {topCat && <div style={{ fontSize:13, color:"#E0E0EC", marginBottom:4 }}>Most common error: <span style={{ color: topCat.color, fontWeight:700 }}>{topCat.icon} {topCat.label}</span></div>}
                {topQtype && <div style={{ fontSize:13, color:"#E0E0EC" }}>Hardest question type: <span style={{ color:"#6C63FF", fontWeight:700 }}>{topQtype}</span></div>}
              </div>
            </div>
          )}

          {totalErrors === 0 && (
            <div style={{ textAlign:"center", padding:"48px 0" }}>
              <div style={{ fontSize:48, marginBottom:16 }}>🔬</div>
              <div style={{ fontFamily: S, fontSize:22, color:"#2A2D3E", marginBottom:8 }}>No errors logged yet.</div>
              <div style={{ fontSize:12, color:"#3A3D50", marginBottom:20 }}>Every mistake is a stepping stone to Band 8.5.</div>
              <button onClick={() => setView("entry")} style={{ background:"#FF5F4B", border:"none", borderRadius:8, padding:"12px 28px", color:"#fff", fontFamily: F, fontWeight:700, fontSize:13, cursor:"pointer", letterSpacing:1 }}>
                LOG YOUR FIRST ERROR →
              </button>
            </div>
          )}
        </div>
      )}

      {/* ════════════════ ERROR LOG LIST ════════════════ */}
      {view === "log" && (
        <div style={{ maxWidth:860, margin:"0 auto", padding:"28px 24px" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
            <div style={{ fontFamily: S, fontSize:22, fontWeight:700, color:"#E8E8F4" }}>Error Log</div>
            <button onClick={() => { setForm(EMPTY_FORM); setEditId(null); setView("entry"); }}
              style={{ background:"#FF5F4B", border:"none", borderRadius:6, padding:"8px 18px", color:"#fff", fontFamily: F, fontWeight:700, fontSize:11, cursor:"pointer", letterSpacing:1 }}>
              + LOG ERROR
            </button>
          </div>

          {/* Filters */}
          <div style={{ display:"flex", gap:8, marginBottom:16, flexWrap:"wrap" }}>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search…"
              style={{ flex:1, minWidth:120, background:"#0C0E16", border:"1px solid #1C1F2E", borderRadius:6, padding:"7px 12px", color:"#E0E0EC", fontSize:11, outline:"none" }} />
            <select value={filter.qtype} onChange={e=>setFilter({...filter,qtype:e.target.value})}
              style={{ background:"#0C0E16", border:"1px solid #1C1F2E", borderRadius:6, padding:"7px 10px", color: filter.qtype?"#8B8FC8":"#4A4D60", fontSize:11, outline:"none", cursor:"pointer" }}>
              <option value="">All Types</option>
              {Q_TYPES.map(q => <option key={q}>{q}</option>)}
            </select>
            <select value={filter.cat} onChange={e=>setFilter({...filter,cat:e.target.value})}
              style={{ background:"#0C0E16", border:"1px solid #1C1F2E", borderRadius:6, padding:"7px 10px", color: filter.cat?"#8B8FC8":"#4A4D60", fontSize:11, outline:"none", cursor:"pointer" }}>
              <option value="">All Categories</option>
              {ERROR_CATS.map(c => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
            </select>
            <select value={filter.mastery} onChange={e=>setFilter({...filter,mastery:e.target.value})}
              style={{ background:"#0C0E16", border:"1px solid #1C1F2E", borderRadius:6, padding:"7px 10px", color: filter.mastery?"#8B8FC8":"#4A4D60", fontSize:11, outline:"none", cursor:"pointer" }}>
              <option value="">All Mastery</option>
              {MASTERY.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            {(filter.qtype||filter.cat||filter.mastery||search) && (
              <button onClick={() => { setFilter({qtype:"",cat:"",mastery:""}); setSearch(""); }}
                style={{ background:"transparent", border:"1px solid #2A2D3E", borderRadius:6, padding:"7px 12px", color:"#5A5D70", fontSize:11, cursor:"pointer" }}>
                ✕ Clear
              </button>
            )}
          </div>

          {filtered.length === 0 && (
            <div style={{ textAlign:"center", padding:"60px 0", color:"#2A2D3E", fontSize:12 }}>
              {logs.length === 0 ? "No errors logged yet. Start building your log." : "No entries match your filters."}
            </div>
          )}

          {/* Entry cards */}
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {filtered.map(entry => {
              const cat = getCat(entry.errorCat);
              const mas = getMastery(entry.mastery);
              return (
                <div key={entry.id} onClick={() => { setDetail(entry); setView("detail"); }}
                  style={{ background:"#0C0E16", border:`1px solid #1C1F2E`, borderLeft:`3px solid ${cat.color}`, borderRadius:8, padding:"14px 18px", cursor:"pointer", transition:"border-color .15s", display:"flex", gap:14, alignItems:"flex-start" }}
                  onMouseEnter={e => e.currentTarget.style.borderLeftColor = cat.color}
                  onMouseLeave={e => e.currentTarget.style.borderLeftColor = cat.color}>
                  {/* Mastery dot */}
                  <div style={{ width:10, height:10, borderRadius:"50%", background: mas.dot, flexShrink:0, marginTop:4 }} />
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:6 }}>
                      <span style={{ fontSize:10, background: cat.color+"22", color: cat.color, padding:"2px 8px", borderRadius:20, letterSpacing:0.5 }}>{cat.icon} {cat.label}</span>
                      <span style={{ fontSize:10, background:"#1C1F2E", color:"#6C63FF", padding:"2px 8px", borderRadius:20 }}>{entry.qtype}</span>
                      <span style={{ fontSize:10, color:"#3A3D50", marginLeft:"auto" }}>{fmt(entry.date)}</span>
                    </div>
                    <div style={{ display:"flex", gap:12, fontSize:12, marginBottom:4 }}>
                      <span style={{ color:"#f87171" }}>✗ {entry.myAnswer}</span>
                      <span style={{ color:"#4A4D60" }}>→</span>
                      <span style={{ color:"#4ade80" }}>✓ {entry.correctAnswer}</span>
                    </div>
                    <div style={{ fontSize:11, color:"#4A4D60", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{entry.whyWrong}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ════════════════ LOG ENTRY FORM ════════════════ */}
      {view === "entry" && (
        <div style={{ maxWidth:680, margin:"0 auto", padding:"28px 24px" }} ref={formRef}>
          <div style={{ fontFamily: S, fontSize:22, fontWeight:700, color:"#E8E8F4", marginBottom:4 }}>
            {editId ? "Edit Error Entry" : "Log a New Error"}
          </div>
          <div style={{ fontSize:11, color:"#3A3D50", marginBottom:24, letterSpacing:0.5 }}>
            Be specific. The more detail you add, the faster you'll fix it.
          </div>

          <div style={{ display:"flex", flexDirection:"column", gap:16 }}>

            {/* Row: date + q-type */}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
              <Field label="Date">
                <input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}
                  style={inputStyle} />
              </Field>
              <Field label="Question Type *">
                <select value={form.qtype} onChange={e=>setForm({...form,qtype:e.target.value})} style={inputStyle}>
                  <option value="">Select type…</option>
                  {Q_TYPES.map(q => <option key={q}>{q}</option>)}
                </select>
              </Field>
            </div>

            {/* Error category */}
            <Field label="Error Category *">
              <div style={{ display:"flex", flexWrap:"wrap", gap:7 }}>
                {ERROR_CATS.map(cat => (
                  <button key={cat.id} type="button" onClick={() => setForm({...form, errorCat: cat.id})}
                    style={{ padding:"6px 12px", borderRadius:20, border:`1.5px solid ${form.errorCat===cat.id ? cat.color : "#1C1F2E"}`,
                      background: form.errorCat===cat.id ? cat.color+"22" : "transparent",
                      color: form.errorCat===cat.id ? cat.color : "#4A4D60", fontSize:11, cursor:"pointer", fontFamily: F, transition:"all .15s" }}>
                    {cat.icon} {cat.label}
                  </button>
                ))}
              </div>
            </Field>

            {/* My answer vs correct */}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
              <Field label="My Wrong Answer *">
                <input value={form.myAnswer} onChange={e=>setForm({...form,myAnswer:e.target.value})}
                  placeholder="What I wrote…" style={inputStyle} />
              </Field>
              <Field label="Correct Answer *">
                <input value={form.correctAnswer} onChange={e=>setForm({...form,correctAnswer:e.target.value})}
                  placeholder="What it should be…" style={inputStyle} />
              </Field>
            </div>

            {/* Passage context */}
            <Field label="Passage Sentence / Context (optional)">
              <textarea value={form.passage} onChange={e=>setForm({...form,passage:e.target.value})}
                placeholder="Paste the relevant sentence from the passage…"
                rows={2} style={{ ...inputStyle, resize:"vertical" }} />
            </Field>

            {/* Why wrong */}
            <Field label="Why Was I Wrong? *">
              <textarea value={form.whyWrong} onChange={e=>setForm({...form,whyWrong:e.target.value})}
                placeholder="e.g. I thought the passage implied X, but it only states Y. I confused False with Not Given."
                rows={3} style={{ ...inputStyle, resize:"vertical" }} />
            </Field>

            {/* Rule to remember */}
            <Field label="Rule / Strategy to Remember">
              <textarea value={form.rule} onChange={e=>setForm({...form,rule:e.target.value})}
                placeholder="e.g. NOT GIVEN = absent from passage. Can't say YES or NO."
                rows={2} style={{ ...inputStyle, resize:"vertical" }} />
            </Field>

            {/* Mastery */}
            <Field label="Mastery Level">
              <div style={{ display:"flex", gap:8 }}>
                {MASTERY.map(m => (
                  <button key={m.id} type="button" onClick={() => setForm({...form,mastery:m.id})}
                    style={{ flex:1, padding:"8px 0", borderRadius:6, border:`1.5px solid ${form.mastery===m.id ? m.color : "#1C1F2E"}`,
                      background: form.mastery===m.id ? m.color+"22" : "transparent",
                      color: form.mastery===m.id ? m.color : "#4A4D60", fontSize:11, cursor:"pointer", fontFamily: F, fontWeight:600, transition:"all .15s" }}>
                    {m.label}
                  </button>
                ))}
              </div>
            </Field>

            {/* Validation note */}
            {(!form.qtype || !form.errorCat || !form.myAnswer || !form.correctAnswer || !form.whyWrong) && (
              <div style={{ fontSize:11, color:"#4A4D60", letterSpacing:0.5 }}>* Required fields must be filled to save.</div>
            )}

            <div style={{ display:"flex", gap:10 }}>
              <button onClick={submitEntry}
                disabled={!form.qtype || !form.errorCat || !form.myAnswer || !form.correctAnswer || !form.whyWrong}
                style={{ flex:1, background: (!form.qtype||!form.errorCat||!form.myAnswer||!form.correctAnswer||!form.whyWrong) ? "#1C1F2E" : "#FF5F4B",
                  border:"none", borderRadius:8, padding:13, color: (!form.qtype||!form.errorCat||!form.myAnswer||!form.correctAnswer||!form.whyWrong) ? "#3A3D50" : "#fff",
                  fontFamily: F, fontWeight:700, fontSize:12, cursor: (!form.qtype||!form.errorCat||!form.myAnswer||!form.correctAnswer||!form.whyWrong) ? "not-allowed" : "pointer", letterSpacing:1, transition:"all .2s" }}>
                {editId ? "SAVE CHANGES" : "SAVE ERROR ENTRY"}
              </button>
              <button onClick={() => { setForm(EMPTY_FORM); setEditId(null); setView(logs.length ? "log" : "dashboard"); }}
                style={{ padding:"13px 20px", background:"transparent", border:"1px solid #1C1F2E", borderRadius:8, color:"#4A4D60", fontFamily: F, fontSize:12, cursor:"pointer" }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════ DETAIL VIEW ════════════════ */}
      {view === "detail" && detail && (() => {
        const cat = getCat(detail.errorCat);
        const mas = getMastery(detail.mastery);
        return (
          <div style={{ maxWidth:680, margin:"0 auto", padding:"28px 24px" }}>
            <button onClick={() => setView("log")} style={{ background:"transparent", border:"none", color:"#4A4D60", fontFamily: F, fontSize:11, cursor:"pointer", marginBottom:20, letterSpacing:0.5 }}>
              ← Back to log
            </button>

            {/* Card header */}
            <div style={{ background:"#0C0E16", borderRadius:10, border:`1px solid ${cat.color}33`, borderTop:`2px solid ${cat.color}`, padding:"20px 22px", marginBottom:16 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:14 }}>
                <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                  <span style={{ fontSize:10, background: cat.color+"22", color: cat.color, padding:"3px 10px", borderRadius:20, letterSpacing:0.5 }}>{cat.icon} {cat.label}</span>
                  <span style={{ fontSize:10, background:"#1C1F2E", color:"#6C63FF", padding:"3px 10px", borderRadius:20 }}>{detail.qtype}</span>
                  <span style={{ fontSize:10, color:"#3A3D50" }}>{fmt(detail.date)}</span>
                </div>
                <div style={{ display:"flex", gap:6 }}>
                  <button onClick={() => startEdit(detail)} style={{ background:"transparent", border:"1px solid #1C1F2E", borderRadius:5, padding:"4px 10px", color:"#5A5D70", fontFamily: F, fontSize:10, cursor:"pointer" }}>✏️ Edit</button>
                  <button onClick={() => deleteEntry(detail.id)} style={{ background:"transparent", border:"1px solid #f8717122", borderRadius:5, padding:"4px 10px", color:"#f87171", fontFamily: F, fontSize:10, cursor:"pointer" }}>🗑 Delete</button>
                </div>
              </div>

              {/* Answer comparison */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr auto 1fr", gap:10, alignItems:"center", marginBottom:16 }}>
                <div style={{ background:"#f8717111", border:"1px solid #f8717133", borderRadius:8, padding:"12px 14px" }}>
                  <div style={{ fontSize:9, color:"#f87171", letterSpacing:2, marginBottom:4, textTransform:"uppercase" }}>My Answer</div>
                  <div style={{ fontSize:14, color:"#f87171", fontWeight:500 }}>{detail.myAnswer}</div>
                </div>
                <div style={{ fontSize:18, color:"#2A2D3E" }}>→</div>
                <div style={{ background:"#4ade8011", border:"1px solid #4ade8033", borderRadius:8, padding:"12px 14px" }}>
                  <div style={{ fontSize:9, color:"#4ade80", letterSpacing:2, marginBottom:4, textTransform:"uppercase" }}>Correct Answer</div>
                  <div style={{ fontSize:14, color:"#4ade80", fontWeight:500 }}>{detail.correctAnswer}</div>
                </div>
              </div>

              {detail.passage && (
                <div style={{ background:"#080A0F", border:"1px solid #1C1F2E", borderLeft:"2px solid #3A3D50", borderRadius:6, padding:"10px 14px", marginBottom:14, fontSize:12, color:"#5A5D70", lineHeight:1.7, fontStyle:"italic" }}>
                  "{detail.passage}"
                </div>
              )}

              <DetailRow label="Why I Was Wrong" value={detail.whyWrong} color={cat.color} />
              {detail.rule && <DetailRow label="Rule to Remember" value={detail.rule} color="#4ade80" />}
            </div>

            {/* Mastery updater */}
            <div style={{ background:"#0C0E16", border:"1px solid #1C1F2E", borderRadius:10, padding:"18px 20px" }}>
              <div style={{ fontSize:10, color:"#4A4D60", letterSpacing:2, textTransform:"uppercase", marginBottom:12 }}>Update Mastery Level</div>
              <div style={{ display:"flex", gap:8 }}>
                {MASTERY.map(m => (
                  <button key={m.id} onClick={() => updateMastery(detail.id, m.id)}
                    style={{ flex:1, padding:"10px 0", borderRadius:8, border:`1.5px solid ${detail.mastery===m.id ? m.color : "#1C1F2E"}`,
                      background: detail.mastery===m.id ? m.color+"22" : "transparent",
                      color: detail.mastery===m.id ? m.color : "#4A4D60", fontSize:11, cursor:"pointer", fontFamily: F, fontWeight:700, transition:"all .2s",
                      boxShadow: detail.mastery===m.id ? `0 0 12px ${m.color}22` : "none" }}>
                    {detail.mastery === m.id ? "✓ " : ""}{m.label}
                  </button>
                ))}
              </div>
              <div style={{ marginTop:12, fontSize:11, color:"#3A3D50", lineHeight:1.6 }}>
                Come back to this error after your next practice session and update your mastery.
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

// ── micro-components ──────────────────────────────────────────────────────────
const inputStyle = {
  width:"100%", background:"#080A0F", border:"1px solid #1C1F2E", borderRadius:6,
  padding:"9px 12px", color:"#E0E0EC", fontSize:12, outline:"none",
  fontFamily: F, transition:"border-color .2s",
};

function Field({ label, children }) {
  return (
    <div>
      <label style={{ display:"block", fontSize:10, color:"#4A4D60", letterSpacing:1.5, textTransform:"uppercase", marginBottom:7 }}>{label}</label>
      {children}
    </div>
  );
}

function DetailRow({ label, value, color }) {
  return (
    <div style={{ marginBottom:12 }}>
      <div style={{ fontSize:9, color, letterSpacing:2, textTransform:"uppercase", marginBottom:5 }}>{label}</div>
      <div style={{ fontSize:13, color:"#C0C0D0", lineHeight:1.7 }}>{value}</div>
    </div>
  );
}