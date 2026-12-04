"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { HeroBackground } from "@/components/hero-background"
import { AlertCircle, ArrowRight, ArrowUpRight, AudioWaveform, Check, ChevronDown, Clock3, Copy, Download, Eye, EyeOff, FileText, Image as ImageIcon, KeyRound, Lightbulb, LoaderCircle, LockKeyhole, Music2, Paperclip, RefreshCw, Smartphone, Sparkles, Upload, X } from "lucide-react"

type Provider = "openai" | "anthropic" | "google" | "groq" | "openrouter" | "custom"
type SectionKey = "titles" | "description" | "hashtags" | "thumbnailPrompts"
type Results = { titles: { text: string; rationale: string }[]; description: string; hashtags: { primary: string[]; secondary: string[]; niche: string[] }; thumbnailPrompts: string[]; postingSchedule: { recommendedTime: string; notes: string } }
const providers: { id: Provider; name: string; model: string; keyUrl: string; hint: string }[] = [
  { id: "openai", name: "OpenAI", model: "gpt-4.1-mini", keyUrl: "https://platform.openai.com/api-keys", hint: "API key" },
  { id: "anthropic", name: "Anthropic", model: "claude-sonnet-4-20250514", keyUrl: "https://console.anthropic.com/settings/keys", hint: "API key" },
  { id: "google", name: "Google Gemini", model: "gemini-2.5-flash", keyUrl: "https://aistudio.google.com/app/apikey", hint: "API key" },
  { id: "groq", name: "Groq", model: "openai/gpt-oss-120b", keyUrl: "https://console.groq.com/keys", hint: "API key" },
  { id: "openrouter", name: "OpenRouter", model: "openai/gpt-4.1-mini", keyUrl: "https://openrouter.ai/keys", hint: "API key" },
  { id: "custom", name: "OpenAI-compatible", model: "", keyUrl: "", hint: "Provider API key" },
]
const LOADING_MESSAGES = ["Analyzing concept...", "Crafting titles...", "Building discovery set..."]
const TONES = ["Engaging", "Cinematic", "Playful", "Emotional", "Informative", "Minimal", "Energetic"]
const LANGUAGES = ["English (India)", "Hindi", "Hinglish", "Tamil", "Telugu", "Kannada", "Malayalam", "Marathi", "Bengali", "Punjabi", "Gujarati"]

export default function Page() {
  const [intro, setIntro] = useState(true)
  const [provider, setProvider] = useState<Provider>("google")
  const [apiKey, setApiKey] = useState("")
  const [showKey, setShowKey] = useState(false)
  const [model, setModel] = useState(providers[2].model)
  const [baseUrl, setBaseUrl] = useState("")
  const [keyPanelOpen, setKeyPanelOpen] = useState(false)
  const [needsKeyAttention, setNeedsKeyAttention] = useState(false)
  const [type, setType] = useState("Song")
  const [title, setTitle] = useState("")
  const [concept, setConcept] = useState("")
  const [scriptFileName, setScriptFileName] = useState("")
  const [advanced, setAdvanced] = useState(false)
  const [tone, setTone] = useState("Engaging")
  const [language, setLanguage] = useState("English (India)")
  const [audience, setAudience] = useState("")
  const [results, setResults] = useState<Results | null>(null)
  const [selectedTitleIndex, setSelectedTitleIndex] = useState(0)
  const [loading, setLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState(0)
  const [copiedJson, setCopiedJson] = useState(false)
  const [regeneratingSection, setRegeneratingSection] = useState<SectionKey | null>(null)
  const [thumbnailImages, setThumbnailImages] = useState<Record<number, string>>({})
  const [generatingThumbIndex, setGeneratingThumbIndex] = useState<number | null>(null)
  const [sourceThumbImage, setSourceThumbImage] = useState<{ data: string; mimeType: string; name: string } | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "warn" } | null>(null)

  const keyControlRef = useRef<HTMLDivElement | null>(null)
  const apiKeyInputRef = useRef<HTMLInputElement | null>(null)
  const scriptInputRef = useRef<HTMLInputElement | null>(null)
  const thumbImageInputRef = useRef<HTMLInputElement | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const attentionTimerRef = useRef<number | null>(null)

  const selectedProvider = providers.find((item) => item.id === provider)!
  const hasApiKey = apiKey.trim().length > 0
  const usingDefaultKey = !hasApiKey && provider === "google"
  const canGenerateWithKey = hasApiKey || usingDefaultKey
  const allText = useMemo(() => results ? JSON.stringify(results, null, 2) : "", [results])
  const currentStep = results ? 3 : loading ? 2 : 1

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 1200)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    try {
      const savedProvider = window.localStorage.getItem("lumina_provider") as Provider | null
      const savedModel = window.localStorage.getItem("lumina_model")
      const savedBaseUrl = window.localStorage.getItem("lumina_base_url")
      const savedKey = window.localStorage.getItem("lumina_api_key")
      if (savedProvider && providers.some((p) => p.id === savedProvider)) {
        setProvider(savedProvider)
        const def = providers.find((p) => p.id === savedProvider)!
        setModel(savedModel ?? def.model)
      } else if (savedModel) {
        setModel(savedModel)
      }
      if (savedBaseUrl) setBaseUrl(savedBaseUrl)
      if (savedKey) setApiKey(savedKey)
    } catch { /* ignore storage errors */ }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem("lumina_provider", provider)
      window.localStorage.setItem("lumina_model", model)
      window.localStorage.setItem("lumina_base_url", baseUrl)
      if (apiKey) window.localStorage.setItem("lumina_api_key", apiKey)
      else window.localStorage.removeItem("lumina_api_key")
    } catch { /* ignore storage errors */ }
  }, [provider, model, baseUrl, apiKey])

  useEffect(() => {
    if (!loading) { setLoadingStep(0); return }
    const interval = window.setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % LOADING_MESSAGES.length)
    }, 1600)
    return () => window.clearInterval(interval)
  }, [loading])

  useEffect(() => {
    if (!keyPanelOpen) return
    const focusTimer = window.setTimeout(() => apiKeyInputRef.current?.focus(), 40)
    function handlePointerDown(event: MouseEvent) {
      if (keyControlRef.current && !keyControlRef.current.contains(event.target as Node)) setKeyPanelOpen(false)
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

  function parseScriptText(raw: string, fileName: string) {
    const isSrt = fileName.toLowerCase().endsWith(".srt") || /\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,.]\d{3}/.test(raw)
    const cleaned = isSrt
      ? raw.replace(/\r\n/g, "\n").split("\n").filter((line) => {
        const trimmed = line.trim()
        if (!trimmed || /^\d+$/.test(trimmed)) return false
        if (/^\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,.]\d{3}/.test(trimmed)) return false
        return true
      }).join(" ").replace(/\s{2,}/g, " ")
      : raw.replace(/\r\n/g, "\n")
    return cleaned.replace(/[<>]/g, "").trim()
  }

  async function handleScriptUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    const lower = file.name.toLowerCase()
    if (!lower.endsWith(".srt") && !lower.endsWith(".txt")) {
      showToast("Please upload a .srt or .txt script file.", "warn", 3500)
      return
    }
    try {
      const parsed = parseScriptText(await file.text(), file.name)
      if (!parsed) { showToast("The uploaded script file is empty.", "warn", 3500); return }
      const trimmed = parsed.slice(0, 2400)
      setConcept(trimmed)
      setScriptFileName(file.name)
      if (trimmed.length >= 10 && error.includes("10 characters")) setError("")
      showToast(parsed.length > 2400 ? `Loaded ${file.name} (trimmed to 2400 chars)` : `Loaded ${file.name}`)
    } catch { showToast("Could not read that script file.", "warn", 3500) }
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      showToast(`${label} copied`)
      if (label === "JSON export") {
        setCopiedJson(true)
        window.setTimeout(() => setCopiedJson(false), 2000)
      }
    } catch { showToast("Clipboard unavailable in this browser", "warn") }
  }

  async function generate() {
    if (loading) return
    if (concept.trim().length < 10) {
      const message = "Add a concept of at least 10 characters before generating."
      setError(message); showToast(message, "warn", 3500); document.getElementById("concept")?.focus(); return
    }
    if (!canGenerateWithKey) {
      const message = `API key required — add your ${selectedProvider.name} key in "Add API key" (top right) to generate.`
      setError(message); showToast(message, "warn", 4500); triggerKeyAttention(); return
    }
    if (!model.trim()) {
      const message = "Enter a model ID in the top-right API settings before generating."
      setError(message); showToast(message, "warn", 4000); triggerKeyAttention(); return
    }
    if (provider === "custom" && !baseUrl.trim()) {
      const message = "Enter your OpenAI-compatible API URL in the top-right API settings."
      setError(message); showToast(message, "warn", 4000); triggerKeyAttention(); return
    }

    setLoading(true); setError(""); setNotice(null)
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey, model: model.trim(), baseUrl: baseUrl.trim(), projectType: type, title: title.trim(), concept: concept.trim(), tone, language, audience: audience.trim() }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "The provider could not complete this request.")
      setResults(data.result)
      setSelectedTitleIndex(0)
      setThumbnailImages({})
    } catch (cause) {
      const rawMessage = cause instanceof Error ? cause.message : "Generation failed. Check your provider settings and try again."
      if (usingDefaultKey) {
        const message = `Default API key failed (${rawMessage}) Please add your own API key in the top-right menu.`
        setError(message); showToast(message, "warn", 5000); triggerKeyAttention()
      } else { setError(rawMessage) }
    } finally { setLoading(false) }
  }

  async function regenerateSection(section: SectionKey, label: string) {
    if (loading || regeneratingSection || !results) return
    if (concept.trim().length < 10) {
      const message = "Add a concept of at least 10 characters before regenerating."
      setError(message); showToast(message, "warn", 3500); document.getElementById("concept")?.focus(); return
    }
    if (!canGenerateWithKey) {
      const message = `API key required — add your ${selectedProvider.name} key in the top-right menu to regenerate.`
      setError(message); showToast(message, "warn", 4500); triggerKeyAttention(); return
    }

    setRegeneratingSection(section); setError("")
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey, model: model.trim(), baseUrl: baseUrl.trim(), projectType: type, title: title.trim(), concept: concept.trim(), tone, language, audience: audience.trim(), section }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "The provider could not complete this request.")
      setResults((prev) => prev ? { ...prev, [section]: data.data } : prev)
      if (section === "thumbnailPrompts") setThumbnailImages({})
      showToast(`${label} refreshed`)
    } catch (cause) {
      const rawMessage = cause instanceof Error ? cause.message : "Regeneration failed. Check your provider settings and try again."
      const message = usingDefaultKey ? `Default API key failed (${rawMessage}) Please add your own API key in the top-right menu.` : rawMessage
      setError(message); showToast(message, "warn", usingDefaultKey ? 5000 : 4000)
      if (usingDefaultKey) triggerKeyAttention()
    } finally { setRegeneratingSection(null) }
  }

  function handleSourceThumbUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) { showToast("Please upload an image file (PNG, JPG, WebP).", "warn", 3500); return }
    if (file.size > 4 * 1024 * 1024) { showToast("Please choose an image under 4MB.", "warn", 3500); return }
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : ""
      const base64 = result.split(",")[1]
      if (!base64) return
      setSourceThumbImage({ data: base64, mimeType: file.type, name: file.name })
      showToast(`Attached ${file.name} for viral thumbnail editing`)
    }
    reader.readAsDataURL(file)
  }

  async function generateThumbnailImage(prompt: string, index: number) {
    if (generatingThumbIndex !== null) return
    setGeneratingThumbIndex(index)
    try {
      const geminiKey = provider === "google" && hasApiKey ? apiKey.trim() : ""
      const response = await fetch("/api/thumbnail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: geminiKey, prompt, projectType: type, imageBase64: sourceThumbImage?.data, imageMimeType: sourceThumbImage?.mimeType }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Thumbnail image generation failed.")
      setThumbnailImages((prev) => ({ ...prev, [index]: `data:${data.image.mimeType};base64,${data.image.data}` }))
      showToast(sourceThumbImage ? `Edited thumbnail ${index + 1} ready` : `Thumbnail ${index + 1} generated`)
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not generate thumbnail image.", "warn", 4500)
    } finally { setGeneratingThumbIndex(null) }
  }

  function updateTitle(index: number, key: "text" | "rationale", value: string) {
    if (!results) return
    setResults({ ...results, titles: results.titles.map((item, i) => i === index ? { ...item, [key]: value } : item) })
  }

  return (
    <main className="lumina-shell" id="top">
      <div className={`intro-screen ${intro ? "intro-visible" : "intro-hidden"}`} aria-hidden={!intro}>
        <div className="intro-mark"><img src="/logo_white.png" alt="" /><span>LUMINA</span></div>
        <div className="intro-caption">CONTENT INTELLIGENCE, IN FOCUS</div>
      </div>

      {/* Minimal Navbar */}
      <header className="topbar">
        <a className="brand" href="#top" aria-label="LUMINA home"><img src="/logo_white.png" alt="" className="brand-logo" /><span>LUMINA<span className="brand-dot">.</span></span></a>
        <div className="byok-control" ref={keyControlRef}>
          <button
            type="button"
            className={`byok-badge ${keyPanelOpen ? "is-open" : ""} ${needsKeyAttention ? "needs-key" : ""}`}
            onClick={() => setKeyPanelOpen((open) => !open)}
            aria-expanded={keyPanelOpen}
            aria-controls="api-settings-popover"
          >
            <span className={`status-dot ${canGenerateWithKey ? "connected" : "missing"}`} />
            <span>{canGenerateWithKey ? "Connected" : "Add API key"}</span>
          </button>

          {keyPanelOpen && (
            <div id="api-settings-popover" className="byok-popover" role="dialog" aria-label="API provider and key settings">
              <div className="byok-popover-head">
                <div className="byok-popover-title">
                  <span>MODEL CONNECTION</span>
                  <span className="provider-lock"><LockKeyhole size={12} /> NOT STORED</span>
                </div>
                <button type="button" className="icon-btn" onClick={() => setKeyPanelOpen(false)} aria-label="Close API settings"><X size={14} /></button>
              </div>
              <div className="byok-popover-body">
                <div className="field" id="provider">
                  <label htmlFor="provider-select">AI PROVIDER</label>
                  <select id="provider-select" value={provider} onChange={(e) => changeProvider(e.target.value as Provider)}>
                    {providers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <div className="label-row"><label htmlFor="model">MODEL</label><span className="helper-text">EDITABLE</span></div>
                  <input id="model" value={model} onChange={(e) => setModel(e.target.value)} placeholder={provider === "custom" ? "Enter the model ID" : "Provider default model"} />
                </div>
                {provider === "custom" && (
                  <div className="field">
                    <label htmlFor="base-url">OPENAI-COMPATIBLE API URL</label>
                    <input id="base-url" type="url" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1/chat/completions" autoComplete="url" />
                  </div>
                )}
                <div className="field">
                  <div className="label-row">
                    <label htmlFor="api-key">{selectedProvider.hint.toUpperCase()}</label>
                    <button className="text-action" type="button" onClick={() => setShowKey(!showKey)}>{showKey ? <EyeOff size={13} /> : <Eye size={13} />} {showKey ? "HIDE" : "SHOW"}</button>
                  </div>
                  <div className="key-input-wrap">
                    <KeyRound size={14} />
                    <input
                      ref={apiKeyInputRef}
                      id="api-key"
                      type={showKey ? "text" : "password"}
                      autoComplete="off"
                      spellCheck={false}
                      value={apiKey}
                      onChange={(e) => { setApiKey(e.target.value); if (e.target.value.trim()) { setError(""); setNeedsKeyAttention(false) } }}
                      placeholder={usingDefaultKey ? "Using default key (or paste yours)" : "Paste your API key"}
                    />
                    <span className="key-status">{hasApiKey ? "READY" : usingDefaultKey ? "DEFAULT" : "BYOK"}</span>
                  </div>
                  <span className="helper-text">Sent securely with this request; never saved by LUMINA.</span>
                </div>
                {selectedProvider.keyUrl && (
                  <a className="key-link" href={selectedProvider.keyUrl} target="_blank" rel="noreferrer">
                    <ArrowUpRight size={13} /> Get a {selectedProvider.name} API key
                  </a>
                )}
              </div>
              <div className="byok-popover-foot">
                <span className="helper-text">{hasApiKey ? `${selectedProvider.name} ready.` : usingDefaultKey ? "Default Gemini key active." : "Bring your own key."}</span>
                <button type="button" className="byok-done" onClick={() => setKeyPanelOpen(false)}>Done</button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* 1. Full-Viewport Hero */}
      <section className="hero-section">
        <HeroBackground />
        <div className="hero-overlay" aria-hidden="true" />
        <div className="hero-content">
          <img src="/logo_white.png" alt="" className="hero-brand-logo" />
          <h1 className="hero-logo">LUMINA<span>.</span></h1>
          <p className="hero-tagline">Metadata that works as hard as your content.</p>
          <a className="hero-cta" href="#workspace">Start your brief <ArrowRight size={16} /></a>
        </div>
        <a href="#workspace" className="hero-scroll-indicator" aria-label="Scroll to workspace">
          <ChevronDown size={22} />
        </a>
      </section>

      {/* 2. Main Tool Section */}
      <section className="tool-section" id="workspace">
        <div className="tool-container">
          {/* Step Indicator */}
          <div className="step-bar" aria-label="Workflow progress">
            <div className={`step-item ${currentStep >= 1 ? "active" : ""}`}><span>01 — Brief</span></div>
            <div className={`step-line ${currentStep >= 2 ? "filled" : ""}`} />
            <div className={`step-item ${currentStep >= 2 ? "active" : ""}`}><span>02 — Generate</span></div>
            <div className={`step-line ${currentStep >= 3 ? "filled" : ""}`} />
            <div className={`step-item ${currentStep >= 3 ? "active" : ""}`}><span>03 — Publish</span></div>
          </div>
          <div className="step-mobile">Step {currentStep} of 3</div>

          <div className="workspace-split">
            {/* 3. Left Panel — The Brief */}
            <div className="brief-col">
              <div className="section-rule-head"><span>01 / BRIEF</span></div>

              <div className="field-block">
                <span className="field-label-mono">Project Type</span>
                <div className="type-cards" role="group" aria-label="Project type">
                  {[
                    { name: "Song", icon: Music2 },
                    { name: "Short Form", icon: Smartphone },
                    { name: "Concept / Other", icon: Lightbulb },
                  ].map(({ name, icon: Icon }) => (
                    <button key={name} type="button" className={`type-card ${type === name ? "selected" : ""}`} onClick={() => setType(name)} aria-pressed={type === name}>
                      <Icon size={18} />
                      <span>{name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="floating-field">
                <input id="project-title" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value.replace(/[<>]/g, ""))} placeholder=" " />
                <label htmlFor="project-title">PROJECT TITLE (OPTIONAL)</label>
                <span className="floating-underline" />
                <span className="focus-counter">{title.length} / 100</span>
              </div>

              <div className="field-block concept-field">
                <div className="concept-header">
                  <label className="field-label-mono" htmlFor="concept">The Concept</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {scriptFileName && (
                      <span className="script-chip">
                        <FileText size={11} />
                        <span>{scriptFileName}</span>
                        <button type="button" onClick={() => { setScriptFileName(""); setConcept("") }} aria-label="Remove attached script"><X size={11} /></button>
                      </span>
                    )}
                    <button type="button" className="ghost-attach" onClick={() => scriptInputRef.current?.click()}>
                      <Paperclip size={12} /> Attach .SRT / .TXT
                    </button>
                    <input ref={scriptInputRef} type="file" accept=".srt,.txt,text/plain" onChange={handleScriptUpload} hidden />
                  </div>
                </div>
                <textarea
                  id="concept"
                  className="concept-textarea"
                  rows={6}
                  maxLength={2400}
                  value={concept}
                  onChange={(e) => { const val = e.target.value.replace(/[<>]/g, ""); setConcept(val); if (!val) setScriptFileName(""); if (val.trim().length >= 10 && error.includes("10 characters")) setError("") }}
                  placeholder="A short film about a photographer who rediscovers their city at night..."
                />
                <span className="focus-counter">{concept.length} / 2400</span>
              </div>

              <div>
                <button type="button" className="accordion-btn" onClick={() => setAdvanced(!advanced)} aria-expanded={advanced}>
                  <span className="accordion-left">
                    <span className="accordion-symbol">{advanced ? "−" : "+"}</span>
                    <span>Fine-tune the brief</span>
                  </span>
                  {!advanced && <span className="accordion-preview">{tone} · {language}</span>}
                </button>
                {advanced && (
                  <div className="accordion-body">
                    <div className="field-block">
                      <span className="field-label-mono">Tone</span>
                      <div className="radio-pills" role="radiogroup" aria-label="Tone">
                        {TONES.map((opt) => (
                          <button key={opt} type="button" className={`radio-pill ${tone === opt ? "active" : ""}`} onClick={() => setTone(opt)}>{opt}</button>
                        ))}
                      </div>
                    </div>
                    <div className="field-block">
                      <span className="field-label-mono">Language / Region</span>
                      <div className="radio-pills" role="radiogroup" aria-label="Language">
                        {LANGUAGES.map((opt) => (
                          <button key={opt} type="button" className={`radio-pill ${language === opt ? "active" : ""}`} onClick={() => setLanguage(opt)}>{opt}</button>
                        ))}
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="audience">TARGET AUDIENCE (OPTIONAL)</label>
                      <input id="audience" value={audience} onChange={(e) => setAudience(e.target.value.replace(/[<>]/g, ""))} placeholder="e.g. indie music listeners" />
                    </div>
                  </div>
                )}
              </div>

              <div className="generate-wrap">
                <button type="button" className={`generate-btn ${loading ? "is-loading" : ""}`} onClick={generate} disabled={loading}>
                  <AudioWaveform size={17} />
                  <span>{loading ? LOADING_MESSAGES[loadingStep] : "Generate metadata"}</span>
                  {!loading && <ArrowRight size={16} className="btn-arrow" />}
                </button>
                {loading && <div className="loading-bar"><div className="loading-bar-fill" /></div>}
              </div>

              {error && (
                <div className="error-message" role="alert">
                  <AlertCircle size={16} style={{ flex: "none", marginTop: 2 }} />
                  <div>
                    <div>{error}</div>
                    {!canGenerateWithKey && (
                      <button type="button" className="inline-key-action" onClick={openKeyPanel}><KeyRound size={12} /> Add API key</button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 4. Right Panel — The Output */}
            <div className="output-col" aria-live="polite">
              {!results ? (
                <div className="empty-editorial">
                  <FileText size={36} strokeWidth={1.3} className="empty-editorial-icon" />
                  <h3>Your metadata lives here.</h3>
                  <div className="empty-editorial-list">
                    <span><span className="star">✦</span> Titles optimized for search &amp; clicks</span>
                    <span><span className="star">✦</span> SEO description with timestamps</span>
                    <span><span className="star">✦</span> Hashtag sets for primary, secondary &amp; niche reach</span>
                  </div>
                </div>
              ) : (
                <div className="results-flow">
                  {/* 01 / TITLES */}
                  <section className="flow-section">
                    <div className="flow-head">
                      <span className="flow-kicker">01 / TITLES</span>
                      <div className="flow-actions">
                        <button className="icon-btn" type="button" onClick={() => regenerateSection("titles", "Title suggestions")} disabled={loading || regeneratingSection !== null} title="Regenerate titles"><RefreshCw size={13} className={regeneratingSection === "titles" ? "spin" : ""} /></button>
                        <button className="icon-btn" type="button" onClick={() => copyText(results.titles.map((i) => i.text).join("\n"), "Titles")} title="Copy all titles"><Copy size={13} /></button>
                      </div>
                    </div>
                    {results.titles.map((item, index) => (
                      <div key={index} className={`title-row ${selectedTitleIndex === index ? "selected" : ""}`} onClick={() => setSelectedTitleIndex(index)}>
                        <span className="title-idx">0{index + 1}</span>
                        <div className="title-inputs">
                          <input className="title-main-input" aria-label={`Title ${index + 1}`} maxLength={100} value={item.text} onChange={(e) => updateTitle(index, "text", e.target.value.replace(/[<>]/g, ""))} />
                          <input className="title-sub-input" aria-label={`Rationale ${index + 1}`} value={item.rationale} onChange={(e) => updateTitle(index, "rationale", e.target.value.replace(/[<>]/g, ""))} />
                        </div>
                        <button className="icon-btn title-copy-btn" type="button" onClick={(e) => { e.stopPropagation(); copyText(item.text, `Title ${index + 1}`) }} aria-label={`Copy title ${index + 1}`}><Copy size={13} /></button>
                      </div>
                    ))}
                  </section>

                  {/* 02 / DESCRIPTION */}
                  <section className="flow-section">
                    <div className="flow-head">
                      <span className="flow-kicker">02 / DESCRIPTION</span>
                      <div className="flow-actions">
                        <span className="warning-badge">AI SUGGESTION — EDIT BEFORE YOU PUBLISH</span>
                        <button className="icon-btn" type="button" onClick={() => regenerateSection("description", "Description")} disabled={loading || regeneratingSection !== null} title="Regenerate description"><RefreshCw size={13} className={regeneratingSection === "description" ? "spin" : ""} /></button>
                        <button className="icon-btn" type="button" onClick={() => copyText(results.description, "Description")} title="Copy description"><Copy size={13} /></button>
                      </div>
                    </div>
                    <textarea className="desc-textarea" maxLength={5000} value={results.description} onChange={(e) => setResults({ ...results, description: e.target.value.replace(/[<>]/g, "") })} />
                    <div className="desc-meter">
                      <span>{results.description.length} / 5000</span>
                      <div className="desc-progress"><div className="desc-progress-fill" style={{ width: `${Math.min(100, (results.description.length / 5000) * 100)}%` }} /></div>
                    </div>
                  </section>

                  {/* 03 / HASHTAG SETS */}
                  <section className="flow-section">
                    <div className="flow-head">
                      <span className="flow-kicker">03 / HASHTAG SETS</span>
                      <div className="flow-actions">
                        <button className="icon-btn" type="button" onClick={() => regenerateSection("hashtags", "Hashtag sets")} disabled={loading || regeneratingSection !== null} title="Regenerate hashtags"><RefreshCw size={13} className={regeneratingSection === "hashtags" ? "spin" : ""} /></button>
                      </div>
                    </div>
                    <div className="hashtag-rows">
                      {(["primary", "secondary", "niche"] as const).map((group) => (
                        <div className="hashtag-row" key={group}>
                          <span className="hashtag-row-label">{group}</span>
                          <div className="hashtag-pills">
                            {results.hashtags[group].map((tag, idx) => (
                              <span className="hashtag-pill" key={idx}>#{tag}</span>
                            ))}
                          </div>
                          <button className="icon-btn" type="button" onClick={() => copyText(results.hashtags[group].map((t) => `#${t}`).join(" "), `${group} hashtags`)} aria-label={`Copy ${group} hashtags`}><Copy size={13} /></button>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* 04 / VISUAL DIRECTION */}
                  <section className="flow-section">
                    <div className="flow-head">
                      <span className="flow-kicker">04 / VISUAL DIRECTION</span>
                      <div className="flow-actions">
                        {sourceThumbImage && (
                          <span className="script-chip">
                            <ImageIcon size={11} />
                            <span>{sourceThumbImage.name}</span>
                            <button type="button" onClick={() => setSourceThumbImage(null)} aria-label="Remove uploaded image"><X size={11} /></button>
                          </span>
                        )}
                        <button className="text-action" type="button" onClick={() => thumbImageInputRef.current?.click()}><Upload size={12} /> {sourceThumbImage ? "CHANGE IMAGE" : "EDIT IMAGE"}</button>
                        <input ref={thumbImageInputRef} type="file" accept="image/*" onChange={handleSourceThumbUpload} hidden />
                        <button className="icon-btn" type="button" onClick={() => regenerateSection("thumbnailPrompts", "Thumbnail concepts")} disabled={loading || regeneratingSection !== null} title="Regenerate thumbnail concepts"><RefreshCw size={13} className={regeneratingSection === "thumbnailPrompts" ? "spin" : ""} /></button>
                      </div>
                    </div>
                    <div className="thumb-list">
                      {results.thumbnailPrompts.map((prompt, index) => (
                        <div className="thumb-item" key={index}>
                          <p>{prompt}</p>
                          <div className="thumb-actions">
                            <button className="text-action" type="button" onClick={() => copyText(prompt, `Thumbnail prompt ${index + 1}`)}><Copy size={12} /> Copy prompt</button>
                            <button className="thumb-gen-btn" type="button" onClick={() => generateThumbnailImage(prompt, index)} disabled={generatingThumbIndex !== null}>
                              {generatingThumbIndex === index ? <><LoaderCircle size={12} className="spin" /> {sourceThumbImage ? "Editing..." : "Generating..."}</> : <><Sparkles size={12} /> {sourceThumbImage ? "Edit with image" : "Generate image"}</>}
                            </button>
                          </div>
                          {thumbnailImages[index] && (
                            <div className="thumb-preview">
                              <img src={thumbnailImages[index]} alt={`Generated thumbnail ${index + 1}`} />
                              <a className="thumb-download" href={thumbnailImages[index]} download={`lumina-thumbnail-${index + 1}.png`}><Download size={12} /> Download</a>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* 05 / PUBLISHING RHYTHM */}
                  <section className="flow-section">
                    <div className="flow-head">
                      <span className="flow-kicker">05 / PUBLISHING RHYTHM</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                      <Clock3 size={18} style={{ color: "var(--accent)", flex: "none", marginTop: 3 }} />
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 600, color: "var(--text-primary)" }}>{results.postingSchedule.recommendedTime}</div>
                        <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--text-secondary)" }}>{results.postingSchedule.notes}</p>
                      </div>
                    </div>
                  </section>

                  {/* Bottom Actions */}
                  <div className="output-footer-actions">
                    <button className="ghost-lime-btn" type="button" onClick={() => copyText(allText, "JSON export")}>
                      {copiedJson ? <><Check size={14} /> Copied!</> : <><Copy size={14} /> Copy JSON</>}
                    </button>
                    <button className="ghost-muted-btn" type="button" onClick={generate} disabled={loading || regeneratingSection !== null}>
                      <RefreshCw size={14} /> Generate fresh package
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Footer */}
      <footer className="footer">
        <span>© Lumina Studio</span>
        <span className="footer-mid">BUILT FOR THE MOON DEVS</span>
        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Back to top ↑</button>
      </footer>

      <div className={`toast ${notice ? `toast-visible toast-${notice.tone}` : ""}`} role="status" aria-live="polite">
        {notice && (
          <>
            {notice.tone === "warn" ? <AlertCircle size={14} /> : <Check size={14} />}
            <span>{notice.text}</span>
          </>
        )}
      </div>
    </main>
  )
}
