import { NextResponse } from "next/server"

export const runtime = "nodejs"
const MAX_BODY_BYTES = 24_000
const DEFAULT_GOOGLE_API_KEY = process.env.DEFAULT_GEMINI_API_KEY || ""
const noAngles = (value: unknown, max: number) => typeof value === "string" ? value.replace(/[<>]/g, "").trim().slice(0, max) : ""

type Provider = "openai" | "anthropic" | "google" | "groq" | "openrouter" | "custom"
type SectionKey = "titles" | "description" | "hashtags" | "thumbnailPrompts" | "postingSchedule"
type Payload = { provider: Provider; apiKey: string; model: string; baseUrl?: string; projectType: string; title?: string; concept: string; tone?: string; language?: string; audience?: string; section?: SectionKey }
type Result = { titles: { text: string; rationale: string }[]; description: string; hashtags: { primary: string[]; secondary: string[]; niche: string[] }; thumbnailPrompts: string[]; postingSchedule: { recommendedTime: string; notes: string } }

const VALID_SECTIONS: SectionKey[] = ["titles", "description", "hashtags", "thumbnailPrompts", "postingSchedule"]

function validateStrings(value: unknown, min: number, max: number, cap: number) {
  if (!Array.isArray(value) || value.length < min || value.length > max || value.some((item) => typeof item !== "string" || !item.trim())) throw new Error("The provider response did not match the required JSON format. Try again.")
  return value.map((item) => noAngles(item, cap))
}

function validateTitles(value: unknown): Result["titles"] {
  if (!Array.isArray(value) || value.length < 3 || value.length > 5) throw new Error("The provider response needs 3–5 title suggestions. Try again.")
  return value.map((entry) => {
    if (!entry || typeof entry !== "object") throw new Error("The provider returned a malformed title. Try again.")
    const item = entry as Record<string, unknown>
    const text = noAngles(item.text, 100), rationale = noAngles(item.rationale, 240)
    if (!text || !rationale) throw new Error("The provider response needs a title and rationale for each suggestion. Try again.")
    return { text, rationale }
  })
}

function validateHashtags(value: unknown): Result["hashtags"] {
  if (!value || typeof value !== "object") throw new Error("The provider response is missing required hashtag fields. Try again.")
  const hashtagData = value as Record<string, unknown>
  const hashtags = { primary: validateStrings(hashtagData.primary, 1, 5, 60), secondary: validateStrings(hashtagData.secondary, 1, 5, 60), niche: validateStrings(hashtagData.niche, 1, 5, 60) }
  if (Object.values(hashtags).flat().length > 15) throw new Error("The provider returned more than 15 hashtags. Try generating again.")
  return hashtags
}

function validatePostingSchedule(value: unknown): Result["postingSchedule"] {
  const schedule = value as Record<string, unknown> | null
  if (!schedule || typeof schedule.recommendedTime !== "string" || typeof schedule.notes !== "string") throw new Error("The provider response is missing its suggested schedule. Try again.")
  return { recommendedTime: noAngles(schedule.recommendedTime, 160), notes: noAngles(schedule.notes, 500) }
}

function validateSection(section: SectionKey, value: unknown) {
  if (!value || typeof value !== "object") throw new Error("The provider returned an invalid response. Try again or choose another model.")
  const data = value as Record<string, unknown>
  switch (section) {
    case "titles": return validateTitles(data.titles)
    case "description":
      if (typeof data.description !== "string" || !data.description.trim()) throw new Error("The provider response is missing a description. Try again.")
      return noAngles(data.description, 5000)
    case "hashtags": return validateHashtags(data.hashtags)
    case "thumbnailPrompts": return validateStrings(data.thumbnailPrompts, 2, 3, 1000)
    case "postingSchedule": return validatePostingSchedule(data.postingSchedule)
  }
}

function validateResult(value: unknown): Result {
  if (!value || typeof value !== "object") throw new Error("The provider returned an invalid response. Try again or choose another model.")
  const data = value as Record<string, unknown>
  if (typeof data.description !== "string") throw new Error("The provider response is missing required metadata fields. Try again.")
  return {
    titles: validateTitles(data.titles),
    description: noAngles(data.description, 5000),
    hashtags: validateHashtags(data.hashtags),
    thumbnailPrompts: validateStrings(data.thumbnailPrompts, 2, 3, 1000),
    postingSchedule: validatePostingSchedule(data.postingSchedule),
  }
}

function extractJson(text: string): unknown {
  const clean = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
  try { return JSON.parse(clean) } catch {
    const first = clean.indexOf("{")
    const last = clean.lastIndexOf("}")
    if (first >= 0 && last > first) {
      try { return JSON.parse(clean.slice(first, last + 1)) } catch { /* fall through */ }
    }
    throw new Error("The provider returned text instead of valid JSON. Try again or select a model that supports JSON output.")
  }
}

function buildPrompt(input: Payload) {
  const brief = `Project type: ${input.projectType}\nProject title: ${input.title || "Not provided"}\nConcept: ${input.concept}\nTone: ${input.tone || "Engaging"}\nLanguage: ${input.language || "English (US)"}\nTarget audience: ${input.audience || "Infer only from the concept"}`
  if (input.section === "titles") {
    return `You generate accurate, practical YouTube title suggestions. Return ONLY one valid JSON object, no markdown or surrounding text, matching exactly: {"titles":[{"text":"...","rationale":"..."},{"text":"...","rationale":"..."},{"text":"...","rationale":"..."}]}. Make 3 fresh, distinct title suggestions, each under 100 characters and accurate to the content. Do not claim guaranteed views or virality. Do not include < or > anywhere.\n${brief}`
  }
  if (input.section === "description") {
    return `You generate accurate, practical YouTube video descriptions. Return ONLY one valid JSON object, no markdown or surrounding text, matching exactly: {"description":"..."}. Write a fresh, unique, useful YouTube description under 5000 characters with its strongest summary in the first two lines. Do not claim guaranteed views or virality. Do not include < or > anywhere.\n${brief}`
  }
  if (input.section === "hashtags") {
    return `You generate accurate, practical YouTube hashtags. Return ONLY one valid JSON object, no markdown or surrounding text, matching exactly: {"hashtags":{"primary":["..."],"secondary":["..."],"niche":["..."]}}. Provide 2–5 fresh, relevant hashtag strings per group and no more than 15 total (omit the # prefix). Do not include < or > anywhere.\n${brief}`
  }
  if (input.section === "thumbnailPrompts") {
    return `You generate visual YouTube thumbnail concepts. Return ONLY one valid JSON object, no markdown or surrounding text, matching exactly: {"thumbnailPrompts":["...","..."]}. Provide 2–3 fresh, distinct thumbnail image prompts. Do not include < or > anywhere.\n${brief}`
  }
  if (input.section === "postingSchedule") {
    return `You generate practical YouTube publishing timing suggestions. Return ONLY one valid JSON object, no markdown or surrounding text, matching exactly: {"postingSchedule":{"recommendedTime":"...","notes":"..."}}. Provide a non-guaranteed publishing time suggestion with context. Do not claim guaranteed views or virality. Do not include < or > anywhere.\n${brief}`
  }
  return `You generate accurate, practical YouTube metadata suggestions. Return ONLY one valid JSON object, no markdown or surrounding text, matching exactly this shape: {"titles":[{"text":"...","rationale":"..."},{"text":"...","rationale":"..."},{"text":"...","rationale":"..."}],"description":"...","hashtags":{"primary":["..."],"secondary":["..."],"niche":["..."]},"thumbnailPrompts":["...","..."],"postingSchedule":{"recommendedTime":"...","notes":"..."}}. Make 3 title suggestions, each under 100 characters and accurate to the content; a unique, useful YouTube description under 5000 characters with its strongest summary in the first two lines; 2–5 relevant hashtag strings per group and no more than 15 total (omit the # prefix); 2–3 distinct thumbnail image prompts; and a non-guaranteed publishing time suggestion with context. Do not claim guaranteed views or virality. Do not include < or > anywhere.\n${brief}`
}

async function callProvider(input: Payload, prompt: string): Promise<string> {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${input.apiKey}` }
  if (input.provider === "anthropic") {
    const response = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": input.apiKey, "anthropic-version": "2023-06-01" }, body: JSON.stringify({ model: input.model, max_tokens: 2400, messages: [{ role: "user", content: prompt }] }), signal: AbortSignal.timeout(60_000) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(providerError(data, response.status))
    return Array.isArray(data.content) ? data.content.filter((item: { type?: string }) => item.type === "text").map((item: { text: string }) => item.text).join("\n") : ""
  }
  if (input.provider === "google") {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(input.model)}:generateContent?key=${encodeURIComponent(input.apiKey)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.7 } }), signal: AbortSignal.timeout(60_000) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(providerError(data, response.status))
    return data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("\n") || ""
  }
  const endpoint = input.provider === "openai"
    ? "https://api.openai.com/v1/chat/completions"
    : input.provider === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : input.provider === "openrouter"
        ? "https://openrouter.ai/api/v1/chat/completions"
        : input.baseUrl
  if (!endpoint) throw new Error("Enter your OpenAI-compatible chat completions URL.")
  const url = safeEndpoint(endpoint)
  const response = await fetch(url, { method: "POST", headers: { ...headers, ...(input.provider === "openrouter" ? { "HTTP-Referer": "https://v0.app", "X-Title": "LUMINA" } : {}) }, body: JSON.stringify({ model: input.model, messages: [{ role: "user", content: prompt }], response_format: { type: "json_object" }, temperature: 0.7 }), signal: AbortSignal.timeout(60_000) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(providerError(data, response.status))
  return data.choices?.[0]?.message?.content || ""
}

function safeEndpoint(value: string) {
  let url: URL
  try { url = new URL(value) } catch { throw new Error("Enter a valid API URL.") }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("For security, custom API endpoints must use HTTPS and must not contain embedded credentials.")
  if (url.hostname === "localhost" || url.hostname.endsWith(".localhost") || url.hostname === "127.0.0.1" || url.hostname === "::1" || url.hostname === "169.254.169.254" || url.hostname.startsWith("10.") || url.hostname.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[01])\./.test(url.hostname)) throw new Error("Private and local API endpoints are not allowed.")
  return url.toString()
}
function providerError(data: Record<string, unknown>, status: number) {
  const message = (data.error as { message?: string } | undefined)?.message || (data.message as string | undefined)
  if (status === 401 || status === 403) return "The provider rejected this API key. Check the key and its permissions."
  if (status === 429) return "The provider rate-limited this request. Check your provider quota and try again."
  return message ? `Provider error: ${message.slice(0, 280)}` : `The provider request failed (HTTP ${status}). Check the selected model and provider settings.`
}

export async function POST(request: Request) {
  try {
    const declaredLength = Number(request.headers.get("content-length") || 0)
    if (declaredLength > MAX_BODY_BYTES) return NextResponse.json({ error: "Request too large." }, { status: 413 })
    const raw = await request.text()
    if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: "Request too large." }, { status: 413 })
    const body = JSON.parse(raw) as Payload
    if (!["openai", "anthropic", "google", "groq", "openrouter", "custom"].includes(body.provider)) return NextResponse.json({ error: "Choose a supported provider." }, { status: 400 })
    const rawApiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : ""
    const apiKey = rawApiKey || (body.provider === "google" ? DEFAULT_GOOGLE_API_KEY : "")
    const model = noAngles(body.model, 180)
    const concept = noAngles(body.concept, 2400)
    if (!apiKey || apiKey.length > 4096) return NextResponse.json({ error: "Enter a valid provider API key." }, { status: 400 })
    if (!model || !concept || concept.length < 10) return NextResponse.json({ error: "Add a model and a concept of at least 10 characters." }, { status: 400 })
    if (body.provider === "custom") safeEndpoint(body.baseUrl || "")
    const section = body.section && VALID_SECTIONS.includes(body.section) ? body.section : undefined
    const input: Payload = { ...body, apiKey, model, concept, section, projectType: noAngles(body.projectType, 40), title: noAngles(body.title, 100), tone: noAngles(body.tone, 80), language: noAngles(body.language, 80), audience: noAngles(body.audience, 300) }
    const text = await callProvider(input, buildPrompt(input))
    if (section) {
      const data = validateSection(section, extractJson(text))
      return NextResponse.json({ section, data }, { headers: { "Cache-Control": "no-store, private" } })
    }
    const result = validateResult(extractJson(text))
    return NextResponse.json({ result }, { headers: { "Cache-Control": "no-store, private" } })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Generation failed. Please try again."
    if (error instanceof SyntaxError) return NextResponse.json({ error: "Request must be valid JSON." }, { status: 400 })
    return NextResponse.json({ error: message.slice(0, 400) }, { status: 502, headers: { "Cache-Control": "no-store, private" } })
  }
}
