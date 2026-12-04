# LUMINA — YouTube Metadata Studio

LUMINA turns a song, short-film, or video concept into a complete, editable YouTube metadata package. Bring your own AI provider and API key, generate structured suggestions in one click, and refine individual sections before publishing.

## Key Features

- **Complete Metadata Package**: Generates 3 title suggestions with rationale, a search-friendly description, grouped hashtags (`primary`, `secondary`, `niche`), visual thumbnail prompts, and a suggested publishing window.
- **Per-Section Regeneration**: Refresh titles, descriptions, hashtags, or thumbnail concepts individually without regenerating the entire package.
- **Script Upload (`.srt` / `.txt`)**: Attach an `.srt` subtitle file or `.txt` script directly in the brief—timestamps and sequence numbers are stripped automatically.
- **Bring Your Own Key (BYOK)**: Configure your provider, model, and API key from the top-right **Your Key, Your Model** menu. Keys are used only for the active request and are never stored.
- **Editable & Copy-Ready**: Edit any generated title, description, or hashtag inline, copy individual items, or export the full package as JSON.

## Supported Providers

| Provider | API Key Link |
| --- | --- |
| OpenAI | [OpenAI API keys](https://platform.openai.com/api-keys) |
| Anthropic | [Anthropic Console](https://console.anthropic.com/settings/keys) |
| Google Gemini | [Google AI Studio](https://aistudio.google.com/app/apikey) |
| OpenRouter | [OpenRouter Keys](https://openrouter.ai/keys) |
| Custom (OpenAI-compatible) | Any HTTPS `/chat/completions` endpoint |

## Run Locally

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Next.js. No database, account, or server-side API key environment variable is required.
