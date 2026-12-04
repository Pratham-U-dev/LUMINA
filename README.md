# LUMINA — YouTube Metadata Studio

LUMINA turns a song, short-film, or other creative brief into editable YouTube titles, a description, grouped hashtags, thumbnail concepts, and a suggested posting time. It sends one structured prompt to the AI provider you select and validates the provider's JSON response before displaying it.

## Bring your own provider and key

Select a provider, enter your own API key, and optionally edit its model. Keys are submitted with a single generation request, are not stored by LUMINA, and are never included in the page source. Your creative brief is sent to the provider you selected and is subject to that provider's terms and data policies. No API key is included in this project; there is no demo or generated sample output.

| Provider | Create an API key |
| --- | --- |
| OpenAI | [API keys](https://platform.openai.com/api-keys) |
| Anthropic | [Console API keys](https://console.anthropic.com/settings/keys) |
| Google Gemini | [Google AI Studio](https://aistudio.google.com/app/apikey) |
| OpenRouter | [Keys](https://openrouter.ai/keys) |
| Other OpenAI-compatible APIs | Use the provider's documentation for its HTTPS chat-completions endpoint and key. |

For a custom OpenAI-compatible provider, enter the full HTTPS `/chat/completions` URL and model ID. Local/private endpoints are not accepted.

## Run locally

Install dependencies with the repository's package manager, then start the Next.js development server:

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Next.js. No database, account, or server-side API-key environment variable is required.

## Implementation notes

- Provider requests run in the Next.js API route; keys are never persisted or sent back in the response.
- The generation endpoint makes one request per click, enforces request and output limits, and rejects malformed provider responses without returning mock data.
- Supported adapters: OpenAI Chat Completions, Anthropic Messages, Gemini `generateContent`, OpenRouter Chat Completions, and custom HTTPS OpenAI-compatible endpoints.
- Scheduling is an editorial suggestion only; LUMINA does not query YouTube analytics or publish/schedule videos.
