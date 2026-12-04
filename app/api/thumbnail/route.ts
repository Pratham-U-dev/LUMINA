import { NextResponse } from "next/server"

export const runtime = "nodejs"
const MAX_BODY_BYTES = 6_000_000
const DEFAULT_CLOUDFLARE_TOKEN = process.env.CLOUDFLARE_API_TOKEN || ""
const TEXT_TO_IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell"
const IMG_TO_IMG_MODEL = "@cf/runwayml/stable-diffusion-v1-5-img2img"

type ThumbnailPayload = {
  apiKey?: string
  prompt: string
  projectType?: string
  imageBase64?: string
  imageMimeType?: string
}

function getStyleDirection(projectType?: string): string {
  const normalized = (projectType || "").toLowerCase()
  if (normalized.includes("song") || normalized.includes("music")) {
    return "music video thumbnail aesthetic, cinematic anamorphic lens flare, moody atmospheric lighting, rich filmic color grading, emotional focal point, album-cover visual polish"
  }
  if (normalized.includes("short")) {
    return "viral short-form video & reels thumbnail style, punchy scroll-stopping framing, expressive dynamic subject, vibrant saturated contrast, crisp subject-background separation, high-energy visual hook"
  }
  return "high-CTR long-form YouTube video thumbnail style, dramatic rim lighting, clear foreground subject with deep atmospheric background, strong visual curiosity gap, ultra-sharp focal point"
}

async function resolveAccountId(token: string): Promise<string> {
  if (process.env.CLOUDFLARE_ACCOUNT_ID) {
    return process.env.CLOUDFLARE_ACCOUNT_ID.trim()
  }
  const res = await fetch("https://api.cloudflare.com/client/v4/accounts?per_page=1", {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15_000),
  })
  const data = await res.json().catch(() => ({}))
  const id = data?.result?.[0]?.id
  if (!res.ok || typeof id !== "string" || !id) {
    throw new Error("Could not resolve Cloudflare Account ID. Add CLOUDFLARE_ACCOUNT_ID to .env.local or grant Account:Read permission to the token.")
  }
  return id
}

export async function POST(request: Request) {
  try {
    const raw = await request.text()
    if (raw.length > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Image payload too large (max ~4MB)." }, { status: 413 })
    }
    const body = JSON.parse(raw) as ThumbnailPayload
    const token = (typeof body.apiKey === "string" && body.apiKey.trim().startsWith("cfut_") ? body.apiKey.trim() : "") || DEFAULT_CLOUDFLARE_TOKEN
    const prompt = typeof body.prompt === "string" ? body.prompt.replace(/[<>]/g, "").trim().slice(0, 1200) : ""
    if (!prompt) {
      return NextResponse.json({ error: "Thumbnail prompt is required." }, { status: 400 })
    }

    const accountId = await resolveAccountId(token)
    const isEdit = Boolean(body.imageBase64 && body.imageMimeType)
    const model = isEdit ? IMG_TO_IMG_MODEL : TEXT_TO_IMAGE_MODEL
    const styleDirection = getStyleDirection(body.projectType)
    const fullPrompt = isEdit
      ? `Viral high-CTR 16:9 YouTube thumbnail edit, ${styleDirection}, heightened contrast, dramatic studio rim light, vibrant color pop, crisp subject separation, compelling click-worthy composition, keeping main subject recognizable: ${prompt}`
      : `Ultra-detailed 16:9 YouTube thumbnail, ${styleDirection}, vivid lighting, sharp focus, balanced rule-of-thirds composition, no blurry artifacts: ${prompt}`

    const cfBody = isEdit
      ? {
          prompt: fullPrompt,
          image: Array.from(Buffer.from(body.imageBase64!, "base64")),
          strength: 0.65,
          num_steps: 20,
        }
      : {
          prompt: fullPrompt,
          steps: 4,
        }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cfBody),
        signal: AbortSignal.timeout(60_000),
      }
    )

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}))
      const msg = errData?.errors?.[0]?.message || `Cloudflare Workers AI failed (HTTP ${response.status}).`
      if (response.status === 401 || response.status === 403) {
        return NextResponse.json({ error: "Cloudflare API token was rejected or lacks Workers AI permission." }, { status: response.status })
      }
      if (response.status === 429) {
        return NextResponse.json({ error: "Cloudflare Workers AI rate limit reached. Please try again shortly." }, { status: 429 })
      }
      return NextResponse.json({ error: msg.slice(0, 320) }, { status: 502 })
    }

    const contentType = response.headers.get("content-type") || ""
    if (contentType.includes("application/json")) {
      const data = await response.json()
      const base64Image = data?.result?.image
      if (typeof base64Image !== "string" || !base64Image) {
        return NextResponse.json({ error: "Cloudflare Workers AI did not return an image." }, { status: 502 })
      }
      return NextResponse.json(
        { image: { mimeType: "image/png", data: base64Image } },
        { headers: { "Cache-Control": "no-store, private" } }
      )
    }

    const arrayBuffer = await response.arrayBuffer()
    const base64Data = Buffer.from(arrayBuffer).toString("base64")
    return NextResponse.json(
      { image: { mimeType: contentType.startsWith("image/") ? contentType : "image/png", data: base64Data } },
      { headers: { "Cache-Control": "no-store, private" } }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Thumbnail generation failed."
    return NextResponse.json({ error: message.slice(0, 320) }, { status: 502 })
  }
}
