<picture>
  <source media="(prefers-color-scheme: dark)" srcset="/assets/banner-dark.webp" type="image/webp">
  <source media="(prefers-color-scheme: light)" srcset="/assets/banner-light.webp" type="image/webp">
  <source media="(prefers-color-scheme: dark)" srcset="/assets/banner-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="/assets/banner-light.png">
  <img src="/assets/banner-light.png" alt="OpenAI OAuth: Free AI with your ChatGPT account">
</picture>

<p align="center">
    <a href="https://www.npmjs.com/package/openai-oauth">NPM</a> | <a href="#legal">Legal</a>
</p>

> [!NOTE]
> ### What's new in v2?
>
> Add [**Sign in with ChatGPT**](#react-component) to your apps to let users bring their own ChatGPT accounts for AI. Works across free and paid plans. [Try it out on Vercel](https://openai-oauth.vercel.app/).
>
> <picture>
>  <source srcset="/assets/sign-in-with-chatgpt-button.webp" type="image/webp">
>  <img src="/assets/sign-in-with-chatgpt-button.png" alt="Sign in with ChatGPT" width="320">
> </picture>
> 
> **And much more:**
>
> - [**Image Generation**](#image-generation): Generate and edit images with GPT Image 2
> - [**GPT-5.6 Support**](#openai-oauth-cli): OpenAI OAuth now automatically gets the newest OpenAI models
> - [**Improved CLI**](#openai-oauth-cli): Run in the background with Detached Mode and sign in via the CLI
> - [**Client Adapters**](#client-adapters): Connect through Vercel AI SDK, the OpenAI client, or any OpenAI-compatible client
> - [**Apache-2.0 License**](https://github.com/EvanZhouDev/openai-oauth/issues/18): Use OpenAI OAuth in both open-source and proprietary applications

# Quickstart

### Dev Proxy

Turn your ChatGPT account into an OpenAI-Compatible API. [Learn more](#dev-proxy)

```txt
$ npx openai-oauth@latest

OpenAI-compatible endpoint ready at http://127.0.0.1:10531/v1
Use this as your OpenAI base URL. No API key is required.
Available Models: gpt-5.6-terra, gpt-5.6-sol, gpt-image-2, ...
```

### TypeScript SDK

Access your ChatGPT account directly from TypeScript on your machine

```bash
npm i @openai-oauth/local @openai-oauth/ai-sdk ai
```

If you are not signed in to Codex locally, first run `npx openai-oauth login`.

```ts
import { createOpenAIOAuth } from "@openai-oauth/ai-sdk";
import { openaiCredentials } from "@openai-oauth/local";
import { generateText } from "ai";

const openai = createOpenAIOAuth(openaiCredentials());

const result = await generateText({
	model: openai("gpt-5.4-mini"),
	prompt: "Hello!",
});
```

Works with any OpenAI-compatible client. [Learn more](#typescript-sdk)

### React Component

Let your users sign in with their ChatGPT accounts.

<picture>
  <source srcset="/assets/sign-in-with-chatgpt-button.webp" type="image/webp">
  <img src="/assets/sign-in-with-chatgpt-button.png" alt="Sign in with ChatGPT" width="320">
</picture>

```bash
npm i @openai-oauth/react @openai-oauth/ai-sdk ai @ai-sdk/react
```

Quickstart for Next.js:

```tsx
// app/page.tsx
"use client";

import { openaiAuthHeaders, SignInWithChatGPT } from "@openai-oauth/react";
import { useCompletion } from "@ai-sdk/react";

export default function Page() {
	const { complete, completion, isLoading } = useCompletion({
		api: "/api/chat",
		streamProtocol: "text",
	});

	return (
		<>
			<SignInWithChatGPT />
			<button
				disabled={isLoading}
				onClick={async () => {
					await complete("Hello!", {
						headers: await openaiAuthHeaders(),
					});
				}}
			>
				Ask
			</button>
			<p>{completion}</p>
		</>
	);
}
```

```ts
// app/api/chat/route.ts
import { createOpenAIOAuth } from "@openai-oauth/ai-sdk";
import { openaiCredentials } from "@openai-oauth/react/server";
import { streamText } from "ai";

export async function POST(request: Request) {
	const { prompt } = await request.json();
	const openai = createOpenAIOAuth(openaiCredentials(request));

	const result = streamText({
		model: openai("gpt-5.4-mini"),
		prompt,
	});

	return result.toTextStreamResponse();
}
```

First-time users will be prompted to install Sign in with ChatGPT for [Chrome](https://chromewebstore.google.com/detail/sign-in-with-chatgpt/odbgboachaefbbbdiffcefhpkekhfcna) or [Firefox](https://addons.mozilla.org/firefox/addon/sign-in-with-chatgpt/) for secure authentication.

Works with any web framework and OpenAI-compatible client. [Learn more](#react-component)

# Docs

For more information on each of the packages, refer to package-specific `README.md`.

## What is Supported

- Working Endpoints:
  - `/v1/responses`
  - [`/v1/decisions`](#decisions-api) (additional charges may apply)
  - `/v1/chat/completions`
  - `/v1/files`
  - `/v1/audio/transcriptions`
  - `/v1/realtime/calls` (Codex Frameless v3 WebRTC)
  - `/v1/models` (account-aware by default, or overridden with `--models`)
- Streaming Responses
- Toolcalls
- Reasoning Traces

See [Known Limitations](#known-limitations) for more information.

## `openai-oauth` CLI

```bash
npx openai-oauth
```

This starts an OpenAI-compatible endpoint (by default at `localhost:10531`) that is connected to your ChatGPT account.

Press `d` to keep it running in the background or `q` to quit. You can also start it in the background directly:

```bash
npx openai-oauth --detach
npx openai-oauth status
```

Follow its logs or stop it from any terminal:

```bash
npx openai-oauth logs --follow
npx openai-oauth stop
```

If you are not signed in, it will ask you to sign in locally. Your credentials will be stored in `~/.codex` (the same place `codex` CLI uses).

You can always directly sign in (without starting the server):

```bash
npx openai-oauth login
```

Login listens on loopback and uses `http://localhost:1455/auth/callback`, the local callback URL accepted by OpenAI OAuth.

The CLI also supports a few configuration options that generally do not need to be edited.

<details>
<summary><code>openai-oauth</code> CLI Flags</summary>
<br>
<table>
  <thead>
    <tr>
      <th>Config</th>
      <th>CLI flag</th>
      <th>Default</th>
      <th>Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Host binding</td>
      <td><code>--host</code></td>
      <td><code>127.0.0.1</code></td>
      <td>Host interface the local proxy binds to. Non-loopback hosts expose the proxy to your network.</td>
    </tr>
    <tr>
      <td>Port</td>
      <td><code>--port</code></td>
      <td><code>10531</code></td>
      <td>Port the local proxy binds to.</td>
    </tr>
	<tr>
	  <td>Model allowlist</td>
      <td><code>--models</code></td>
      <td>Account-specific Codex models discovered from ChatGPT</td>
      <td>Comma-separated list of model ids exposed by <code>/v1/models</code>. When omitted, the CLI discovers the models your account has access to.</td>
    </tr>
	<tr>
      <td>Codex client version</td>
      <td><code>--codex-version</code></td>
      <td>Latest <code>@openai/codex</code> from npm, with a bundled fallback</td>
      <td>Override the Codex client version used for model discovery.</td>
    </tr>
    <tr>
      <td>Upstream base URL</td>
      <td><code>--base-url</code></td>
      <td><code>https://chatgpt.com/backend-api/codex</code></td>
      <td>Override the upstream Codex base URL.</td>
    </tr>
    <tr>
      <td>OAuth client ID</td>
      <td><code>--oauth-client-id</code></td>
      <td><code>app_EMoamEEZ73f0CkXaXp7hrann</code></td>
      <td>Override the OAuth client id used for login and refresh.</td>
    </tr>
    <tr>
      <td>OAuth token URL</td>
      <td><code>--oauth-token-url</code></td>
      <td><code>https://auth.openai.com/oauth/token</code></td>
      <td>Override the OAuth token URL used for login and refresh.</td>
    </tr>
    <tr>
      <td>Auth file path</td>
      <td><code>--oauth-file</code></td>
	  <td><code>--oauth-file</code> path if provided, otherwise <code>$CODEX_HOME/auth.json</code> or <code>~/.codex/auth.json</code></td>
      <td>Override where the local OAuth auth file is discovered.</td>
    </tr>
    <tr>
      <td>Open browser</td>
      <td><code>--open</code> / <code>--no-open</code></td>
      <td><code>--open</code></td>
	  <td>Open the login URL in a browser during <code>npx openai-oauth login</code>. Use <code>--no-open</code> to print the URL instead.</td>
    </tr>
    <tr>
      <td>Login timeout</td>
      <td><code>--login-timeout-ms</code></td>
      <td><code>300000</code></td>
      <td>How long the login command waits for the OAuth callback, in milliseconds.</td>
    </tr>
  </tbody>
</table>
</details>

## SDK Overview

The `openai-oauth` SDK allows you to integrate ChatGPT login into your local apps and also enable **Sign in with ChatGPT** for your users.

<picture>
  <source srcset="/assets/package-structure.webp" type="image/webp">
  <img src="/assets/package-structure.png" alt="OpenAI OAuth package structure">
</picture>

The SDK is primarily built around two concepts:

- **Credential Sources**: A way to get a ChatGPT OAuth session
  - Such as local authentication, or when a user auths with **Sign in with ChatGPT**
- **Client Adapters**: Allows you to actually use the Credential Source
  - Such as with Vercel's AI SDK or with the OpenAI client

In general, the SDK will follow this pattern:

```ts
import { openaiCredentials } from "@openai-oauth/local";
import { createOpenAIOAuth } from "@openai-oauth/ai-sdk";
import { generateText } from "ai";

// Get credentials from local
const credentials = openaiCredentials();

// Use those credentials to create an AI SDK object
const openai = createOpenAIOAuth(credentials);

// Use AI SDK to run the request
const result = await generateText({
	model: openai("gpt-5.4-mini"),
	prompt: "Hello!",
});
```

## Credential Sources

These allow you to get the OAuth credentials from OpenAI.

### `@openai-oauth/local`

```bash
npm i @openai-oauth/local
```

Use local Codex credentials which live on your machine (normally at `~/.codex`).

```ts
import { openaiCredentials } from "@openai-oauth/local";

const credentials = openaiCredentials();
```

This should work out-of-the-box if you're already logged in with Codex, but to log in again, you can run `npx openai-oauth login`.

You can also point to a specific auth file:

```ts
const credentials = openaiCredentials({
	authFilePath: "/path/to/auth.json",
});
```

### `@openai-oauth/react`

```bash
npm i @openai-oauth/react
```

Use request-bound credentials from the user's browser, with **Sign in with ChatGPT**.

```ts
import { openaiCredentials } from "@openai-oauth/web/server";

const credentials = openaiCredentials(request);
```

`openaiAuthHeaders()` returns a plain header object, so it works with both `fetch` and AI SDK hooks like `useCompletion`.

In order to actually establish the credentials in the user's browser, you can use `openai-oauth`'s built-in **Sign in with ChatGPT** SDK, [documented below](#sign-in-with-chatgpt-setup).

For framework neutral usage, see documentation for `@openai-oauth/web` in `packages/web`.

### How are web credentials stored?

Your OpenAI credentials are by default stored on your device in IndexedDB and encrypted at rest with WebCrypto.
Your app server receives request-bound credentials only when the browser sends them with `openaiAuthHeaders()`, which returns a plain header object.

`openai-oauth` lets you bring your own credential storage solution if this is not good enough. See documentation for `@openai-oauth/web` in `packages/web` for more information.

## Client Adapters

These adapters let you use your `openai-oauth` credentials in any client.

### `@openai-oauth/ai-sdk`

```bash
npm i openai @openai-oauth/ai-sdk
```

Connect `openai-oauth` to Vercel AI SDK with this provider.

```ts
import { createOpenAIOAuth } from "@openai-oauth/ai-sdk";
import { openaiCredentials } from "@openai-oauth/local";
import { generateText } from "ai";

const openai = createOpenAIOAuth(openaiCredentials());

const result = await generateText({
	model: openai("gpt-5.5"),
	prompt: "Reply with exactly: hello",
});
```

[Learn more](https://ai-sdk.dev/) about how to use Vercel AI SDK.
See supported features [above](#what-is-supported).

<details>
<summary>Migrating from <code>openai-oauth-provider</code></summary>

Vercel AI SDK integration is now independent of your credential source. `openai-oauth-provider` will soon be deprecated, and the preferred route for using local credentials with the Vercel AI SDK is shown in the example above.

You now import and provide an extra `openaiCredentials`, either from `@openai-oauth/local` for local credentials as before or from another credential source.

</details>

### `@openai-oauth/openai-client`

```bash
npm i openai @openai-oauth/openai-client
```

OpenAI JavaScript SDK options adapter.

```ts
import { createOpenAIOptions } from "@openai-oauth/openai-client";
import { openaiCredentials } from "@openai-oauth/local";
import OpenAI from "openai";

const client = new OpenAI(createOpenAIOptions(openaiCredentials()));
```

### Custom Adapters

`openai-oauth` also works with any OpenAI-compatible client as long as it takes a custom `baseURL` and `fetch`.

```ts
import { createOpenAIOAuthTransport } from "@openai-oauth/core";
import { openaiCredentials } from "@openai-oauth/local";

const credentials = openaiCredentials();

const transport = createOpenAIOAuthTransport({
	auth: () => credentials.getSession(),
});

const baseURL = transport.baseURL;
const fetch = transport.fetch;
```

For example, here's how you would implement the OpenAI JavaScript SDK manually:

```ts
const client = new OpenAI({
	apiKey: "openai-oauth",
	baseURL: transport.baseURL,
	fetch: transport.fetch,
});
```

## Decisions API

> [!WARNING]
> **Additional charges may apply.** Decisions requests use your existing ChatGPT OAuth token directly at `https://api.openai.com/v1/decisions`. A successful OAuth request does not guarantee that your subscription covers it. Requests may consume API credits or incur separate charges. Check [Decisions pricing](https://developers.openai.com/api/docs/guides/decisions#pricing-and-availability) before use.

Send a predicate, choice, or score question through the local proxy:

```bash
curl http://127.0.0.1:10531/v1/decisions \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "gpt-6-luna",
    "input": "Please refund the duplicate charge.",
    "questions": [
      {"type": "predicate", "name": "refund", "instructions": "Does the customer request a refund?"}
    ]
  }'
```

In TypeScript, pass the same JSON payload to `transport.request("/decisions", { method: "POST", body: JSON.stringify(payload) })` using the transport above. The response includes the original `answers` and `usage` fields. OAuth access to this endpoint may change.

## Image Generation

Generate and edit images with GPT Image 2 using the same ChatGPT credentials and client adapters.

The dev proxy exposes the OpenAI-compatible `/v1/images/generations` and `/v1/images/edits` endpoints:

```bash
curl http://127.0.0.1:10531/v1/images/generations \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-image-2","prompt":"A tiny house in a forest"}'
```

With Vercel AI SDK:

```ts
import { createOpenAIOAuth } from "@openai-oauth/ai-sdk";
import { openaiCredentials } from "@openai-oauth/local";
import { generateImage } from "ai";

const openai = createOpenAIOAuth(openaiCredentials());

const result = await generateImage({
	model: openai.image("gpt-image-2"),
	prompt: "A tiny house in a forest",
});
```

With the OpenAI JavaScript SDK:

```ts
import { createOpenAIOptions } from "@openai-oauth/openai-client";
import { openaiCredentials } from "@openai-oauth/local";
import OpenAI from "openai";

const client = new OpenAI(createOpenAIOptions(openaiCredentials()));

const result = await client.images.generate({
	model: "gpt-image-2",
	prompt: "A tiny house in a forest",
});
```

Image editing uses the same clients through `generateImage()` or `client.images.edit()`. Image streaming, masks, custom output formats, and variations are not currently supported.

## PDF and File Inputs

The dev proxy exposes an OpenAI-compatible `POST /v1/files` upload. It uses the same ChatGPT hosted-file flow as Codex: the proxy creates a file reservation through OAuth, uploads the bytes to the returned blob URL, finalizes the upload, and translates the returned `file_id` to a signed `input_file.file_url` when you call `/v1/responses`. No Platform API key or vector store is required.

```ts
import fs from "node:fs";
import OpenAI from "openai";

const client = new OpenAI({
	baseURL: "http://127.0.0.1:10531/v1",
	apiKey: "unused",
});

const file = await client.files.create({
	file: fs.createReadStream("report.pdf"),
	purpose: "user_data",
});

const response = await client.responses.create({
	model: "gpt-5.6-terra",
	input: [{
		role: "user",
		content: [
			{ type: "input_file", file_id: file.id, detail: "high" },
			{ type: "input_text", text: "Summarize this PDF." },
		],
	}],
});

console.log(response.output_text);
```

Direct `input_file.file_url` and Base64 `input_file.file_data` requests continue to work without a prior upload. PDFs provide extracted text and page images to vision-capable models; use `detail: "low"`, `"high"`, or `"auto"` to control page-image detail. Uploads and the combined files in one Responses request are limited to 50 MiB.

## Audio Transcription

The dev proxy exposes the OpenAI-compatible `/v1/audio/transcriptions` endpoint. With ChatGPT OAuth it forwards the multipart audio file to ChatGPT's dedicated `/backend-api/transcribe` endpoint, which is the same path used by Codex dictation. Audio is not sent as `input_audio` to the Codex Responses endpoint.

```bash
curl http://127.0.0.1:10531/v1/audio/transcriptions \
  -F file=@recording.mp3 \
  -F model=whisper-1
```

The required `model` field accepts `whisper-1`, `gpt-4o-transcribe`, or `gpt-4o-mini-transcribe` for client compatibility; ChatGPT OAuth transcription chooses its backend model. FLAC, WAV, MP3, M4A/MP4, WebM, and OGG inputs up to 50 MiB are supported. Responses can use `response_format=json` (the default) or `response_format=text`; streaming and timestamp/diarization formats are not supported. The ChatGPT backend currently receives only the audio file, so optional `language` and `prompt` hints are validated but not forwarded.

## Realtime Voice

Realtime Voice is ported from OpenAI Codex's Frameless v3 implementation and pinned to Codex source commit `068c49f075cf287a1fe7d1ee36cf005efac922e7`. The local server creates the WebRTC call through ChatGPT OAuth and owns the authenticated `/v1/live/{call_id}` sideband. OAuth and attestation values never enter browser JavaScript.

```ts
import { connectCodexRealtimeBrowser } from "@openai-oauth/core";

const audio = new Audio();
const connection = await connectCodexRealtimeBrowser({
	audioElement: audio,
	instructions: "Answer naturally and concisely.",
	voice: "cove",
	onEvent(event) {
		if (event.kind === "transcript") console.log(event.role, event.text);
	},
});

await connection.ready;
connection.sendText("Hello from the same realtime session.");
```

The current Codex default model is `gpt-live-1-codex`. Supported Frameless voices are `juniper`, `maple`, `spruce`, `ember`, `vale`, `breeze`, `arbor`, `sol`, and `cove`.

Start the local server and open [http://127.0.0.1:10531/realtime](http://127.0.0.1:10531/realtime) for an interactive browser test. The Realtime Voice Lab requests microphone permission and creates a call only after you press **Start & Mikrofon freigeben**.

Codex attestation is a host capability, not a token derived from OAuth. If your embedding host can answer Codex's `attestation/generate` request, pass the opaque token programmatically; the server wraps it in Codex's exact `{v,s,t}` envelope and reuses that header only for the corresponding call and sideband:

```ts
import { startOpenAIOAuthServer } from "openai-oauth";

await startOpenAIOAuthServer({
	realtimeAttestation: async ({ sessionId }) =>
		trustedHost.generateAttestation({ sessionId }),
});
```

When no host opts into attestation, the header is omitted, matching Codex app-server behavior. Availability can still depend on the ChatGPT account and upstream rollout.

### Realtime function calls

The ChatGPT OAuth call route above implements Codex **Frameless v3**. Its session schema supports `model`, `instructions`, `audio.output.voice`, `delegation`, and `initial_items`; it does not define regular `tools` or `tool_choice`. Frameless delegation uses `delegation.context.append` and is not the public Realtime function-call protocol. Requests containing `tools` or `tool_choice` therefore fail explicitly instead of silently discarding the tool configuration.

Regular function calls are available through the public **Realtime v2** API with API-key authentication. The tested lifecycle is:

1. `session.update` supplies `tools` entries with `type`, `name`, `description`, and JSON Schema `parameters`, plus `tool_choice`.
2. `response.function_call_arguments.done` returns `name`, `call_id`, and JSON-string `arguments`.
3. `conversation.item.create` supplies an item with `type: "function_call_output"`, the matching `call_id`, and a string `output`.
4. `response.create` lets the assistant continue; text completion arrives as `response.output_text.done`.

Run the reproducible live API test with an API key in the environment:

```bash
node scripts/realtime-function-call-smoke.mjs
```

This deliberately uses `gpt-realtime-1.5` and the public `wss://api.openai.com/v1/realtime` endpoint. It is a separate authentication and protocol path from the OAuth-backed Frameless voice route.

#### Generic tools through Frameless delegation

Frameless v3 can still drive arbitrary application tools through Codex's official orchestration pattern. The voice model emits `delegation.created`; the local sideband uses the delegation item's `id` as a stable call id and passes its natural-language content plus the registered tool schemas to an explicit, provider-agnostic `selectTool` callback. The callback may call any AI backend, but it must return a normal `{ name, arguments }` decision. The local dispatcher then verifies the tool name, validates arguments against JSON Schema, executes the registered handler once per call id, and returns progress/results with `delegation.context.append`.

```ts
await startOpenAIOAuthServer({
	realtimeTools: {
		tools: [
			{
				name: "set_light",
				description: "Set a room light.",
				parameters: {
					type: "object",
					properties: {
						room: { type: "string" },
						state: { enum: ["on", "off"] },
					},
					required: ["room", "state"],
					additionalProperties: false,
				},
				async execute(args, { reportProgress }) {
					reportProgress("Updating the light.");
					return homeAutomation.setLight(args);
				},
			},
		],
		async selectTool({ callId, input, tools }) {
			const response = await fetch("https://your-ai-backend.example/tool-selection", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ callId, input, tools }),
			});
			return response.json(); // { name: "set_light", arguments: {...} }
		},
	},
});
```

This does **not** claim that Frameless v3 exposed native arbitrary `function_call` events: tool selection happens at the documented application callback boundary after a native delegation. No hidden prompt-JSON convention is used.

## Sign in with ChatGPT Setup

Use `SignInWithChatGPT` when users should sign in with their own ChatGPT account.

```bash
npm i @openai-oauth/react
```

It is currently only available for React.

```tsx
"use client";

import { SignInWithChatGPT } from "@openai-oauth/react";

export default function Page() {
	return <SignInWithChatGPT />;
}
```

The button handles the full browser sign-in flow. After sign-in, it becomes a disconnect button.

The prebuilt button includes a small "Powered by OpenAI OAuth" link by default to support this project. Pass `hideAttribution` to remove the attribution link.

Hosted web apps need the open-source Sign in with ChatGPT extension for [Chrome](https://chromewebstore.google.com/detail/sign-in-with-chatgpt/odbgboachaefbbbdiffcefhpkekhfcna) or [Firefox](https://addons.mozilla.org/firefox/addon/sign-in-with-chatgpt/) to complete the OAuth handoff securely. The prebuilt component detects the current browser and shows the correct install screen when needed.

Model requests cannot be made directly from a browser due to CORS (This also applies for Desktop apps inside a WebView or browser renderer such as Electron or Tauri).

For hosted web apps, one way to do this is to send the browser session to your own app route:

```ts
import { openaiAuthHeaders } from "@openai-oauth/react";

await fetch("/api/chat", {
	method: "POST",
	headers: await openaiAuthHeaders(),
	body: "Hello!",
});
```

`openaiAuthHeaders()` returns a plain object, so it can be passed directly to `fetch`, AI SDK hooks, and other code that spreads header objects.

Then read request-bound credentials on the server:

```ts
import { createOpenAIOAuth } from "@openai-oauth/ai-sdk";
import { openaiCredentials } from "@openai-oauth/react/server";
import { generateText } from "ai";

export async function POST(request: Request) {
	const openai = createOpenAIOAuth(openaiCredentials(request));

	const result = await generateText({
		model: openai("gpt-5.4-mini"),
		prompt: await request.text(),
	});

	return new Response(result.text);
}
```

Useful props:

```tsx
<SignInWithChatGPT
	onSuccess={(session) => console.log(session.accountId)}
	onError={(error) => console.error(error.message)}
	onStateChange={(state) => console.log(state.status)}
	hideAttribution
/>
```

Additionally, you can create a custom sign-in system with the hook. Custom interfaces are responsible for presenting the extension installation link when needed.

```tsx
import { useSignInWithChatGPT } from "@openai-oauth/react";

function CustomLogin() {
	const login = useSignInWithChatGPT();

	if (login.status === "signed-in") {
		return <button onClick={login.logout}>Disconnect</button>;
	}

	if (login.status === "needs-extension") {
		return (
			<div>
				<a href={login.installUrl} rel="noreferrer" target="_blank">
					Install Sign in with ChatGPT
				</a>
				<button onClick={login.login}>Try again</button>
				<button onClick={login.reset}>Cancel</button>
			</div>
		);
	}

	return (
		<button onClick={login.login}>Sign in with ChatGPT</button>
	);
}
```

## Known Limitations

What is intentionally not there yet:

- Only models supported by Codex are available. This list updates over time and depends on your ChatGPT plan.
- There is no stateful replay support on the CLI `/v1/responses` endpoint. The proxy is stateless and expects callers to send the full conversation history.
- Hosted browser sign-in currently supports Chrome and Firefox. Safari is not yet supported.

## How it Works

OpenAI's Codex CLI uses authenticated endpoints at `chatgpt.com/backend-api/codex` to run models with your ChatGPT account.

By using the same Oauth tokens as Codex, we can effectively use OpenAI's API through Oauth instead of buying API credits.

# Legal

OpenAI OAuth is an unofficial, community-maintained project and is not affiliated with, endorsed by, or sponsored by OpenAI.

OpenAI OAuth uses ChatGPT credentials, which should be treated like passwords.

Each person must use their own ChatGPT account and keep credentials private. Do not pool, share, or redistribute access tokens. Apps offering Sign in with ChatGPT must protect each user's credentials and use them only for requests that user authorizes.

You are responsible for complying with OpenAI's [Terms of Use](https://openai.com/policies/terms-of-use/), [Usage Policies](https://openai.com/policies/usage-policies/), and any agreement that applies to your account. Do not bypass rate limits, restrictions, or safeguards.

Provided as-is with no warranties. OpenAI may change or disable the underlying services at any time, and you assume the risks of using this project.
