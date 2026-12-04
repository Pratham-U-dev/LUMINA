"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { AlertCircle, ArrowRight, ArrowUpRight, Check, ChevronDown, Clapperboard, Clock3, Copy, Eye, EyeOff, Film, Image as ImageIcon, KeyRound, LoaderCircle, LockKeyhole, Music2, RefreshCw, Sparkles, WandSparkles, X } from "lucide-react"

type Provider = "openai" | "anthropic" | "google" | "openrouter" | "custom"
type SectionKey = "titles" | "description" | "hashtags" | "thumbnailPrompts"
type Results = { titles: { text: string; rationale: string }[]; description: string; hashtags: { primary: string[]; secondary: string[]; niche: string[] }; thumbnailPrompts: string[]; postingSchedule: { recommendedTime: string; notes: string } }
const providers: { id: Provider; name: string; model: string; keyUrl: string; hint: string }[] = [
  { id: "openai", name: "OpenAI", model: "gpt-4.1-mini", keyUrl: "https://platform.openai.com/api-keys", hint: "API key" },
  { id: "anthropic", name: "Anthropic", model: "claude-sonnet-4-20250514", keyUrl: "https://console.anthropic.com/settings/keys", hint: "API key" },
  { id: "google", name: "Google Gemini", model: "gemini-2.5-flash", keyUrl: "https://aistudio.google.com/app/apikey", hint: "API key" },
  { id: "openrouter", name: "OpenRouter", model: "openai/gpt-4.1-mini", keyUrl: "https://openrouter.ai/keys", hint: "API key" },
  { id: "custom", name: "OpenAI-compatible", model: "", keyUrl: "", hint: "Provider API key" },
]

export default function Page() {
  const [intro, setIntro] = useState(true)
  const [provider, setProvider] = useState<Provider>("openai")
  const [apiKey, setApiKey] = useState("")
  const [showKey, setShowKey] = useState(false)
  const [model, setModel] = useState(providers[0].model)
  const [baseUrl, setBaseUrl] = useState("")
  const [keyPanelOpen, setKeyPanelOpen] = useState(false)
  const [needsKeyAttention, setNeedsKeyAttention] = useState(false)
  const [type, setType] = useState("Song")
  const [title, setTitle] = useState("")
  const [concept, setConcept] = useState("")
  const [advanced, setAdvanced] = useState(false)
  const [tone, setTone] = useState("Engaging")
  const [language, setLanguage] = useState("English (US)")
  const [audience, setAudience] = useState("")
  const [results, setResults] = useState<Results | null>(null)
  const [loading, setLoading] = useState(false)
  const [regeneratingSection, setRegeneratingSection] = useState<SectionKey | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "warn" } | null>(null)
  const keyControlRef = useRef<HTMLDivElement | null>(null)
  const apiKeyInputRef = useRef<HTMLInputElement | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const attentionTimerRef = useRef<number | null>(null)

  const selectedProvider = providers.find((item) => item.id === provider)!
  const hasApiKey = apiKey.trim().length > 0
  const allText = useMemo(() => results ? JSON.stringify(results, null, 2) : "", [results])

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 1250)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!keyPanelOpen) return
    const focusTimer = window.setTimeout(() => apiKeyInputRef.current?.focus(), 40)
    function handlePointerDown(event: MouseEvent) {
      if (keyControlRef.current && !keyControlRef.current.contains(event.target as Node)) {
        setKeyPanelOpen(false)
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setKeyPanelOpen(false)
    }
    document.addEventListener("mousedown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener("mousedown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [keyPanelOpen])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      if (attentionTimerRef.current) window.clearTimeout(attentionTimerRef.current)
    }
  }, [])

  function showToast(text: string, tone: "info" | "warn" = "info", duration = 2600) {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    setNotice({ text, tone })
    toastTimerRef.current = window.setTimeout(() => setNotice(null), duration)
  }

  function triggerKeyAttention() {
    if (attentionTimerRef.current) window.clearTimeout(attentionTimerRef.current)
    setNeedsKeyAttention(true)
    attentionTimerRef.current = window.setTimeout(() => setNeedsKeyAttention(false), 3000)
  }

  function openKeyPanel() {
    setKeyPanelOpen(true)
    setNeedsKeyAttention(false)
  }

  function changeProvider(value: Provider) {
    setProvider(value)
    const next = providers.find((item) => item.id === value)!
    setModel(next.model)
    setApiKey("")
    setError("")
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      showToast(`${label} copied`)
    } catch { showToast("Clipboard unavailable in this browser", "warn") }
  }

  async function generate() {
    if (loading) return
    if (concept.trim().length < 10) {
      const message = "Add a concept of at least 10 characters before generating."
      setError(message)
      showToast(message, "warn", 3500)
      document.getElementById("concept")?.focus()
      return
    }
    if (!hasApiKey) {
      const message = `API key required — add your ${selectedProvider.name} key in "Your Key, Your Model" (top right) to generate.`
      setError(message)
      showToast(message, "warn", 4500)
      triggerKeyAttention()
      return
    }
    if (!model.trim()) {
      const message = "Enter a model ID in \"Your Key, Your Model\" (top right) before generating."
      setError(message)
      showToast(message, "warn", 4000)
      triggerKeyAttention()
      return
    }
    if (provider === "custom" && !baseUrl.trim()) {
      const message = "Enter your OpenAI-compatible API URL in \"Your Key, Your Model\" (top right)."
      setError(message)
      showToast(message, "warn", 4000)
      triggerKeyAttention()
      return
    }

    setLoading(true); setError(""); setNotice(null)
    try {
      const response = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, apiKey, model: model.trim(), baseUrl: baseUrl.trim(), projectType: type, title: title.trim(), concept: concept.trim(), tone, language, audience: audience.trim() }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "The provider could not complete this request.")
      setResults(data.result)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Generation failed. Check your provider settings and try again.")
    } finally { setLoading(false) }
  }

  async function regenerateSection(section: SectionKey, label: string) {
    if (loading || regeneratingSection || !results) return
    if (concept.trim().length < 10) {
      const message = "Add a concept of at least 10 characters before regenerating."
      setError(message)
      showToast(message, "warn", 3500)
      document.getElementById("concept")?.focus()
      return
    }
    if (!hasApiKey) {
      const message = `API key required — add your ${selectedProvider.name} key in "Your Key, Your Model" (top right) to regenerate.`
      setError(message)
      showToast(message, "warn", 4500)
      triggerKeyAttention()
      return
    }
    if (!model.trim() || (provider === "custom" && !baseUrl.trim())) {
      const message = "Check your model and provider settings in \"Your Key, Your Model\" (top right)."
      setError(message)
      showToast(message, "warn", 4000)
      triggerKeyAttention()
      return
    }

    setRegeneratingSection(section); setError("")
    try {
      const response = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, apiKey, model: model.trim(), baseUrl: baseUrl.trim(), projectType: type, title: title.trim(), concept: concept.trim(), tone, language, audience: audience.trim(), section }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "The provider could not complete this request.")
      setResults((prev) => prev ? { ...prev, [section]: data.data } : prev)
      showToast(`${label} refreshed`)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Regeneration failed. Check your provider settings and try again."
      setError(message)
      showToast(message, "warn", 4000)
    } finally { setRegeneratingSection(null) }
  }

  function updateTitle(index: number, key: "text" | "rationale", value: string) {
    if (!results) return
    setResults({ ...results, titles: results.titles.map((item, i) => i === index ? { ...item, [key]: value } : item) })
  }
  function updateTags(group: keyof Results["hashtags"], value: string) {
    if (!results) return
    setResults({ ...results, hashtags: { ...results.hashtags, [group]: value.split(",").map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean) } })
  }

  return (
    <main className="lumina-shell">
      <div className={`intro-screen ${intro ? "intro-visible" : "intro-hidden"}`} aria-hidden={!intro}>
        <div className="intro-mark"><img src="/logo_white.png" alt=""/><span>LUMINA</span></div>
        <div className="intro-caption">CONTENT INTELLIGENCE, IN FOCUS</div>
      </div>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="LUMINA home"><span className="brand-symbol"><Sparkles size={17}/></span><span>LUMINA<span className="brand-dot">.</span></span></a>
        <div className="topbar-center"><span className="live-dot"/> YOUR CREATIVE WORKSPACE</div>
        <div className="byok-control" ref={keyControlRef}>
          <button
            type="button"
            className={`byok-badge ${keyPanelOpen ? "is-open" : ""} ${hasApiKey ? "has-key" : ""} ${needsKeyAttention ? "needs-key" : ""}`}
            onClick={() => setKeyPanelOpen((open) => !open)}
            aria-expanded={keyPanelOpen}
            aria-controls="api-settings-popover"
          >
            <LockKeyhole size={13}/>
            <span>YOUR KEY, YOUR MODEL</span>
            <span className={`byok-pill ${hasApiKey ? "ready" : ""}`}>{hasApiKey ? "READY" : "ADD KEY"}</span>
          </button>

          {keyPanelOpen && (
            <div id="api-settings-popover" className="byok-popover panel" role="dialog" aria-label="API provider and key settings">
              <div className="byok-popover-head">
                <div className="byok-popover-title">
                  <span>YOUR MODEL CONNECTION</span>
                  <span className="provider-lock"><LockKeyhole size={12}/> NOT STORED</span>
                </div>
                <button type="button" className="icon-button byok-close" onClick={() => setKeyPanelOpen(false)} aria-label="Close API settings">
                  <X size={14}/>
                </button>
              </div>

              <div className="byok-popover-body">
                <div className="field" id="provider">
                  <label htmlFor="provider-select">AI PROVIDER</label>
                  <select id="provider-select" value={provider} onChange={(e) => changeProvider(e.target.value as Provider)}>
                    {providers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </div>

                <div className="field">
                  <div className="label-row"><label htmlFor="model">MODEL</label><span className="optional">EDITABLE</span></div>
                  <input id="model" value={model} onChange={(e) => setModel(e.target.value)} placeholder={provider === "custom" ? "Enter the model ID" : "Provider default model"}/>
                </div>

                {provider === "custom" && (
                  <div className="field">
                    <label htmlFor="base-url">OPENAI-COMPATIBLE API URL</label>
                    <input id="base-url" type="url" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1/chat/completions" autoComplete="url"/>
                    <span className="helper-text">Use the full chat completions endpoint. Only HTTPS URLs are accepted.</span>
                  </div>
                )}

                <div className="field">
                  <div className="label-row">
                    <label htmlFor="api-key">{selectedProvider.hint.toUpperCase()}</label>
                    <button className="text-action" type="button" onClick={() => setShowKey(!showKey)} aria-label={showKey ? "Hide API key" : "Show API key"}>
                      {showKey ? <EyeOff size={14}/> : <Eye size={14}/>} {showKey ? "HIDE" : "SHOW"}
                    </button>
                  </div>
                  <div className="key-input-wrap">
                    <KeyRound size={15}/>
                    <input
                      ref={apiKeyInputRef}
                      id="api-key"
                      type={showKey ? "text" : "password"}
                      autoComplete="off"
                      spellCheck={false}
                      value={apiKey}
                      onChange={(e) => {
                        const val = e.target.value
                        setApiKey(val)
                        if (val.trim()) {
                          setError("")
                          setNeedsKeyAttention(false)
                        }
                      }}
                      placeholder="Paste your API key for this request"
                    />
                    <span className="key-status">{hasApiKey ? "READY" : "BYOK"}</span>
                  </div>
                  <span className="helper-text">Sent securely with this request; never saved by LUMINA.</span>
                </div>

                {selectedProvider.keyUrl && (
                  <a className="key-link" href={selectedProvider.keyUrl} target="_blank" rel="noreferrer">
                    <ArrowUpRight size={14}/> Get a {selectedProvider.name} API key <span>opens in a new tab</span>
                  </a>
                )}
              </div>

              <div className="byok-popover-foot">
                <span className="helper-text">{hasApiKey ? `${selectedProvider.name} ready for this session.` : "No demos, no saved keys."}</span>
                <button type="button" className="byok-done" onClick={() => setKeyPanelOpen(false)}>Done</button>
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="workspace" id="top">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span>YOUTUBE METADATA STUDIO</span><span className="eyebrow-line"/></div>
            <h1>Make your next<br/><span>upload count.</span></h1>
            <p>One thoughtful prompt in. A complete, editable metadata package out. Your AI provider, your API key, your call.</p>
          </div>
          <div className="hero-aside"><div className="hero-aside-rule"/><span>01 — CREATE</span><span>02 — REFINE</span><span>03 — PUBLISH</span></div>
        </section>

        <div className="workspace-grid">
          <section className="composer panel" aria-labelledby="composer-heading">
            <div className="section-top"><div className="section-index">01</div><div><h2 id="composer-heading">The brief</h2><p>Start with what you&apos;re making.</p></div><span className="section-mark"><WandSparkles size={17}/></span></div>
            <div className="form-body">
              <div className="field"><label>PROJECT TYPE</label><div className="type-switch" role="group" aria-label="Project type">
                {[{name:"Song",icon:Music2},{name:"Short Film",icon:Film},{name:"Concept / Other",icon:Clapperboard}].map(({name,icon:Icon})=><button key={name} type="button" className={`type-option ${type===name?"selected":""}`} onClick={()=>setType(name)} aria-pressed={type===name}><Icon size={15}/>{name}</button>)}
              </div></div>
              <div className="field"><label htmlFor="project-title">PROJECT TITLE <span className="optional">OPTIONAL</span></label><input id="project-title" maxLength={100} value={title} onChange={(e)=>setTitle(e.target.value.replace(/[<>]/g,""))} placeholder="Give this project a name"/><span className="field-meta">{title.length}/100</span></div>
              <div className="field"><label htmlFor="concept">THE CONCEPT</label><textarea id="concept" maxLength={2400} value={concept} onChange={(e)=>{const val=e.target.value.replace(/[<>]/g,""); setConcept(val); if(val.trim().length>=10 && error.includes("10 characters")) setError("")}} placeholder="Describe the story, feeling, key themes, or moment someone should remember…" rows={4}/><div className="field-meta"><span>Specific details lead to sharper suggestions.</span><span>{concept.length}/2400</span></div></div>
              <button type="button" className={`advanced-toggle ${advanced?"is-open":""}`} onClick={()=>setAdvanced(!advanced)} aria-expanded={advanced}><span><ChevronDown size={15}/> Fine-tune the brief</span><span className="optional">{advanced?"CLOSE":"OPTIONAL"}</span></button>
              {advanced&&<div className="advanced-fields"><div className="field"><label htmlFor="tone">TONE</label><select id="tone" value={tone} onChange={(e)=>setTone(e.target.value)}>{["Engaging","Cinematic","Playful","Emotional","Informative","Minimal","Energetic"].map((option)=><option key={option}>{option}</option>)}</select></div><div className="field"><label htmlFor="language">LANGUAGE / REGION</label><select id="language" value={language} onChange={(e)=>setLanguage(e.target.value)}>{["English (US)","English (UK)","English (International)","Spanish","French","Japanese","Other / match the brief"].map((option)=><option key={option}>{option}</option>)}</select></div><div className="field"><label htmlFor="audience">TARGET AUDIENCE <span className="optional">OPTIONAL</span></label><input id="audience" value={audience} onChange={(e)=>setAudience(e.target.value.replace(/[<>]/g,""))} placeholder="e.g. indie music listeners"/></div></div>}

              <button type="button" className="generate-button" onClick={generate} disabled={loading}>{loading?<><LoaderCircle className="spin" size={17}/> Building your metadata…</>:<><Sparkles size={16}/> Generate metadata <ArrowRight size={16}/></>}</button>
              {error&&(
                <div className="error-message" role="alert">
                  <AlertCircle size={15}/>
                  <div className="error-message-body">
                    <span>{error}</span>
                    {!hasApiKey&&<button type="button" className="inline-key-action" onClick={openKeyPanel}><KeyRound size={12}/> Add API key</button>}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="results-column" aria-labelledby="results-heading" aria-live="polite">
            <div className="results-heading"><div><div className="eyebrow"><span>THE OUTPUT</span><span className="eyebrow-line"/></div><h2 id="results-heading">Your metadata</h2></div>{results&&<button className="copy-all" type="button" onClick={()=>copyText(allText,"JSON export")}><Copy size={14}/> Copy JSON</button>}</div>
            {loading?<div className="empty-state loading-state"><span className="loading-orbit"><LoaderCircle size={24} className="spin"/></span><h3>Composing your package</h3><p>One prompt to {selectedProvider.name}. Nothing generated until your request returns.</p><div className="loading-steps"><span className="step-active">PROMPT</span><ArrowRight size={13}/><span>PROVIDER</span><ArrowRight size={13}/><span>JSON</span></div></div>:results?<div className="result-stack">
              <section className="result-panel"><div className="result-panel-head"><div><span className="result-kicker">01 / TITLES</span><h3>Title suggestions</h3></div><div className="panel-actions"><button className="icon-button" type="button" onClick={()=>regenerateSection("titles","Title suggestions")} disabled={loading||regeneratingSection!==null} aria-label="Regenerate title suggestions" title="Regenerate title suggestions"><RefreshCw size={14} className={regeneratingSection==="titles"?"spin":""}/></button><button className="icon-button" type="button" onClick={()=>copyText(results.titles.map((item)=>item.text).join("\n"),"Titles")} aria-label="Copy all title suggestions"><Copy size={15}/></button></div></div>{results.titles.map((item,index)=><div className="title-result" key={index}><span className="title-number">0{index+1}</span><div className="title-edit"><input aria-label={`Title suggestion ${index+1}`} maxLength={100} value={item.text} onChange={(e)=>updateTitle(index,"text",e.target.value.replace(/[<>]/g,""))}/><input className="rationale-input" aria-label={`Title rationale ${index+1}`} value={item.rationale} onChange={(e)=>updateTitle(index,"rationale",e.target.value.replace(/[<>]/g,""))}/></div><button className="icon-button" onClick={()=>copyText(item.text,`Title ${index+1}`)} aria-label={`Copy title ${index+1}`}><Copy size={14}/></button></div>)}</section>
              <section className="result-panel"><div className="result-panel-head"><div><span className="result-kicker">02 / DESCRIPTION</span><h3>Search-friendly description</h3></div><div className="panel-actions"><button className="icon-button" type="button" onClick={()=>regenerateSection("description","Description")} disabled={loading||regeneratingSection!==null} aria-label="Regenerate description" title="Regenerate description"><RefreshCw size={14} className={regeneratingSection==="description"?"spin":""}/></button><button className="icon-button" onClick={()=>copyText(results.description,"Description")} aria-label="Copy description"><Copy size={15}/></button></div></div><textarea className="result-description" aria-label="Editable video description" maxLength={5000} value={results.description} onChange={(e)=>setResults({...results,description:e.target.value.replace(/[<>]/g,"")})}/><div className="description-meta"><span>AI SUGGESTION · EDIT BEFORE YOU PUBLISH</span><span>{results.description.length}/5000</span></div></section>
              <section className="result-panel"><div className="result-panel-head"><div><span className="result-kicker">03 / DISCOVERY</span><h3>Hashtag sets</h3></div><div className="panel-actions"><button className="icon-button" type="button" onClick={()=>regenerateSection("hashtags","Hashtag sets")} disabled={loading||regeneratingSection!==null} aria-label="Regenerate hashtag sets" title="Regenerate hashtag sets"><RefreshCw size={14} className={regeneratingSection==="hashtags"?"spin":""}/></button><button className="icon-button" onClick={()=>copyText(Object.entries(results.hashtags).map(([group,tags])=>`${group}: ${tags.map((t)=>`#${t}`).join(" ")}`).join("\n"),"Hashtags")} aria-label="Copy hashtag sets"><Copy size={15}/></button></div></div><p className="hashtag-note">Up to 3 hashtags may appear above your video title on YouTube.</p>{(["primary","secondary","niche"] as const).map((group)=><div className="tag-group" key={group}><label htmlFor={`tags-${group}`}>{group}</label><input id={`tags-${group}`} value={results.hashtags[group].map((tag)=>`#${tag}`).join(", ")} onChange={(e)=>updateTags(group,e.target.value)} aria-label={`Editable ${group} hashtags`} placeholder="Add comma-separated tags"/></div>)}</section>
              <section className="result-panel"><div className="result-panel-head"><div><span className="result-kicker">04 / VISUAL DIRECTION</span><h3>Thumbnail concepts</h3></div><div className="panel-actions"><button className="icon-button" type="button" onClick={()=>regenerateSection("thumbnailPrompts","Thumbnail concepts")} disabled={loading||regeneratingSection!==null} aria-label="Regenerate thumbnail concepts" title="Regenerate thumbnail concepts"><RefreshCw size={14} className={regeneratingSection==="thumbnailPrompts"?"spin":""}/></button><ImageIcon size={17} className="muted-icon"/></div></div>{results.thumbnailPrompts.map((prompt,index)=><div className="thumbnail-idea" key={index}><span className="idea-index">0{index+1}</span><p>{prompt}</p><button className="text-action" onClick={()=>copyText(prompt,`Thumbnail prompt ${index+1}`)}><Copy size={13}/> COPY PROMPT</button></div>)}</section>
              <section className="schedule-panel"><div className="schedule-icon"><Clock3 size={19}/></div><div className="schedule-body"><span className="result-kicker">05 / PUBLISHING RHYTHM</span><h3>{results.postingSchedule.recommendedTime}</h3><p>{results.postingSchedule.notes}</p></div></section>
              <button className="regenerate-button" onClick={generate} disabled={loading||regeneratingSection!==null}><RefreshCw size={14}/> Generate a fresh package</button>
            </div>:<div className="empty-state"><div className="empty-symbol"><Sparkles size={21}/></div><span className="result-kicker">YOUR STUDIO CANVAS</span><h3>Craft metadata that<br/>earns the click.</h3><p>Describe your track, film, or concept on the left to generate tailored titles, a search-ready description, discovery hashtags, thumbnail concepts, and a release window.</p><div className="empty-checklist"><span><Check size={14}/> Hook-driven titles built for CTR</span><span><Check size={14}/> Structured descriptions &amp; discovery tags</span><span><Check size={14}/> Visual thumbnail direction &amp; launch timing</span></div><div className="empty-art"><span>YOUR CONCEPT</span><ArrowRight size={14}/><span>YOUR NEXT UPLOAD</span></div></div>}
          </section>
        </div>
        <footer className="footer"><span>© LUMINA STUDIO</span><span>BUILT FOR THE WORK BEHIND THE WORK</span><button onClick={()=>window.scrollTo({top:0,behavior:"smooth"})}><ArrowUpRight size={13}/> BACK TO TOP</button></footer>
      </div>
      <div className={`toast ${notice ? `toast-visible toast-${notice.tone}` : ""}`} role="status" aria-live="polite">
        {notice && (
          <>
            {notice.tone === "warn" ? <AlertCircle size={14}/> : <Check size={14}/>}
            <span>{notice.text}</span>
          </>
        )}
      </div>
    </main>
  )
}
