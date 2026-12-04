<div align="center">

# LUMINA

**YouTube Metadata Studio for Creators**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Cloudflare Workers AI](https://img.shields.io/badge/Thumbnails-Cloudflare%20Workers%20AI-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers-ai/)
[![BYOK](https://img.shields.io/badge/Auth-Bring%20Your%20Own%20Key-b8f04a?style=flat-square)](#supported-providers)

</div>

---

LUMINA turns a song, short-form video, or long-form concept into a complete, editable YouTube metadata package—including titles, descriptions, discovery hashtags, thumbnail concepts, AI-generated thumbnails, and a suggested publishing window.

## Preview

<!-- Replace the path below with your screenshot (e.g., ./public/preview.png) -->
<img width="1920" height="1080" alt="Screenshot (307)" src="https://github.com/user-attachments/assets/be5bb484-076f-4970-8dfa-4dad8da6b429" />

<img width="1920" height="1080" alt="Screenshot (308)" src="https://github.com/user-attachments/assets/1cb8abfd-18bb-4ce0-9c02-4c8a25031a6c" />



## Features

- **Structured Metadata Generation**: Produces 3 title options with rationale, a search-friendly description, tiered hashtags (`primary`, `secondary`, `niche`), thumbnail prompts, and a publishing schedule suggestion.
- **Per-Section Regeneration**: Refresh titles, descriptions, hashtags, or thumbnail concepts independently without regenerating the entire package.
- **Script Upload (`.srt` / `.txt`)**: Attach subtitle or script files directly in the brief; timestamps and sequence numbers are stripped automatically.
- **AI Thumbnail Generation & Editing**: Generate 16:9 thumbnails from prompts (`@cf/black-forest-labs/flux-1-schnell`) or upload an existing image for style-matched viral thumbnail editing (`@cf/runwayml/stable-diffusion-v1-5-img2img`) tailored to Song, Short Form, or Concept content.
- **Bring Your Own Key (BYOK)**: Configure your provider, model, and API key from the top-right menu. Keys are stored locally in your browser for convenience and are never persisted on the server.
- **Regional Language Support**: Built-in support for `English (India)`, `Hindi`, `Hinglish`, `Tamil`, `Telugu`, `Kannada`, `Malayalam`, `Marathi`, `Bengali`, `Punjabi`, and `Gujarati`.
- **Inline Editing & Export**: Edit any generated field inline, copy individual items, or export the full package as JSON.

## Supported Providers

| Provider | Default Model | API Key Portal |
| --- | --- | --- |
| Google Gemini | `gemini-2.5-flash` | [Google AI Studio](https://aistudio.google.com/app/apikey) |
| Groq | `llama-3.1-8b-instant` | [Groq Console](https://console.groq.com/keys) |
| OpenAI | `gpt-4.1-mini` | [OpenAI Platform](https://platform.openai.com/api-keys) |
| Anthropic | `claude-sonnet-4-20250514` | [Anthropic Console](https://console.anthropic.com/settings/keys) |
| OpenRouter | `openai/gpt-4.1-mini` | [OpenRouter Keys](https://openrouter.ai/keys) |
| Custom | User-defined | Any HTTPS OpenAI-compatible `/chat/completions` endpoint |

## Local Setup

### Prerequisites

- **Node.js** 18+
- **pnpm** (`npm install -g pnpm`)

### Installation

1. Clone the repository and install dependencies:
   ```sh
   git clone https://github.com/Pratham-U-dev/LUMINA.git
   cd LUMINA
   pnpm install
   ```

2. *(Optional)* To enable AI thumbnail generation and editing, create a `.env.local` file in the project root:
   ```env
   CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id
   CLOUDFLARE_API_TOKEN=your_cloudflare_workers_ai_token
   ```

3. Start the development server:
   ```sh
   pnpm dev
   ```

4. Open `http://localhost:3000` in your browser, select your AI provider from the top-right menu, and enter your API key to begin.
