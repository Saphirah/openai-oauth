import { promises as fs } from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterEach, describe, expect, test, vi } from "vitest"
import { createOpenAIOAuthFetchHandler } from "../src/index.js"

const createAuthFile = async (): Promise<string> => {
	const root = await fs.mkdtemp(path.join(os.tmpdir(), "openai-oauth-server-"))
	const authPath = path.join(root, "auth.json")
	await fs.writeFile(
		authPath,
		JSON.stringify(
			{
				tokens: {
					access_token: "access-token",
					account_id: "acct-1",
				},
			},
			null,
			2,
		),
		"utf-8",
	)
	return authPath
}

describe("openai oauth server", () => {
	afterEach(() => {
		vi.restoreAllMocks()
	})

	test.each([
		200, 429,
	])("forwards Decisions with OAuth and returns HTTP %i", async (status) => {
		const authFilePath = await createAuthFile()
		const body = JSON.stringify({
			model: "gpt-6-luna",
			input: "Refund please",
			questions: [
				{
					type: "predicate",
					name: "refund",
					instructions: "Refund requested?",
				},
			],
		})
		const result =
			status === 200
				? {
						answers: [{ name: "refund", probability: 1 }],
						usage: { input_tokens: 42 },
					}
				: { error: { code: "rate_limit_exceeded" } }
		const fetch = vi.fn(
			async (_input: RequestInfo | URL, _init?: RequestInit) =>
				Response.json(result, { status }),
		)
		const handler = createOpenAIOAuthFetchHandler({
			authFilePath,
			ensureFresh: false,
			fetch,
		})
		const response = await handler(
			new Request("http://localhost/v1/decisions", {
				method: "POST",
				headers: {
					Authorization: "Bearer placeholder",
					"Content-Type": "application/json",
				},
				body,
			}),
		)
		expect(fetch).toHaveBeenCalledTimes(1)
		expect(fetch).toHaveBeenCalledWith(
			"https://api.openai.com/v1/decisions",
			expect.objectContaining({
				method: "POST",
				headers: {
					Authorization: "Bearer access-token",
					"Content-Type": "application/json",
				},
				body,
				redirect: "error",
			}),
		)
		expect(response.status).toBe(status)
		await expect(response.json()).resolves.toEqual(result)
	})

	test("lists configured models", async () => {
		const handler = createOpenAIOAuthFetchHandler({
			models: ["gpt-5.2", "gpt-5.1-codex"],
		})

		const response = await handler(
			new Request("http://localhost/v1/models", {
				method: "GET",
			}),
		)

		expect(response.status).toBe(200)
		await expect(response.json()).resolves.toEqual({
			object: "list",
			data: [
				{
					id: "gpt-5.2",
					object: "model",
					created: 0,
					owned_by: "codex-oauth",
				},
				{
					id: "gpt-5.1-codex",
					object: "model",
					created: 0,
					owned_by: "codex-oauth",
				},
			],
		})
	})

	test("loads account models from codex when no override is configured", async () => {
		const authFilePath = await createAuthFile()
		const fetch = vi.fn(async (input: RequestInfo | URL) => {
			if (String(input) === "https://registry.npmjs.org/@openai/codex/latest") {
				return Response.json({ version: "0.144.1" })
			}
			expect(String(input)).toContain(
				"/backend-api/codex/models?client_version=",
			)
			return new Response(
				JSON.stringify({
					models: [
						{ slug: "gpt-5.2" },
						{ slug: "gpt-5.1-codex" },
						{ slug: "gpt-5.2" },
					],
				}),
				{
					status: 200,
					headers: {
						"Content-Type": "application/json",
					},
				},
			)
		})
		const handler = createOpenAIOAuthFetchHandler({
			authFilePath,
			ensureFresh: false,
			fetch,
		})

		const response = await handler(
			new Request("http://localhost/v1/models", {
				method: "GET",
			}),
		)

		expect(response.status).toBe(200)
		expect(
			fetch.mock.calls.some(([input]) =>
				String(input).includes(
					"/backend-api/codex/models?client_version=0.144.1",
				),
			),
		).toBe(true)
		await expect(response.json()).resolves.toEqual({
			object: "list",
			data: [
				{
					id: "gpt-5.2",
					object: "model",
					created: 0,
					owned_by: "codex-oauth",
				},
				{
					id: "gpt-5.1-codex",
					object: "model",
					created: 0,
					owned_by: "codex-oauth",
				},
				{
					id: "gpt-image-2",
					object: "model",
					created: 0,
					owned_by: "codex-oauth",
				},
			],
		})

		await fs.rm(path.dirname(authFilePath), {
			recursive: true,
			force: true,
		})
	})

	test("returns an upstream error when codex model discovery fails", async () => {
		const authFilePath = await createAuthFile()
		const fetch = vi.fn(
			async () =>
				new Response(
					JSON.stringify({
						detail: "This account does not support codex model discovery.",
					}),
					{
						status: 403,
						headers: {
							"Content-Type": "application/json",
						},
					},
				),
		)
		const handler = createOpenAIOAuthFetchHandler({
			authFilePath,
			ensureFresh: false,
			fetch,
		})

		const response = await handler(
			new Request("http://localhost/v1/models", {
				method: "GET",
			}),
		)

		expect(response.status).toBe(502)
		await expect(response.json()).resolves.toEqual({
			error: {
				message: "This account does not support codex model discovery.",
				type: "upstream_error",
			},
		})

		await fs.rm(path.dirname(authFilePath), {
			recursive: true,
			force: true,
		})
	})

	test("reports the replay state mode in health", async () => {
		const handler = createOpenAIOAuthFetchHandler()
		const health = await handler(
			new Request("http://localhost/health", {
				method: "GET",
			}),
		)

		await expect(health.json()).resolves.toEqual({
			ok: true,
			replay_state: "stateless",
		})
	})

	test("does not opt the local proxy into browser CORS", async () => {
		const handler = createOpenAIOAuthFetchHandler()
		const response = await handler(
			new Request("http://localhost/health", {
				headers: { Origin: "https://app.example" },
			}),
		)

		expect(response.status).toBe(200)
		expect(response.headers.has("access-control-allow-origin")).toBe(false)
	})

	test("aggregates streaming responses requests into json when stream is false", async () => {
		const authFilePath = await createAuthFile()
		const fetch = vi.fn(async (input: RequestInfo | URL) => {
			if (String(input).includes("/backend-api/codex/models?")) {
				return new Response(
					JSON.stringify({
						models: [{ slug: "gpt-5.2", visibility: "list" }],
					}),
				)
			}
			const stream = new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(
						new TextEncoder().encode(
							[
								"event: response.created",
								'data: {"response":{"id":"resp_1","status":"in_progress"}}',
								"",
								"event: response.completed",
								'data: {"response":{"id":"resp_1","status":"completed","output":[{"type":"message"}]}}',
								"",
							].join("\n"),
						),
					)
					controller.close()
				},
			})

			return new Response(stream, { status: 200 })
		})

		const handler = createOpenAIOAuthFetchHandler({
			authFilePath,
			ensureFresh: false,
			fetch,
			instructions: "server-instructions",
		})

		const response = await handler(
			new Request("http://localhost/v1/responses", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					model: "gpt-5.2",
					stream: false,
					max_output_tokens: 5,
				}),
			}),
		)

		const responseCalls = fetch.mock.calls.filter(([input]) =>
			String(input).endsWith("/backend-api/codex/responses"),
		)
		expect(responseCalls).toHaveLength(1)
		const [, init] = responseCalls[0] ?? []
		expect(JSON.parse(String(init?.body))).toMatchObject({
			model: "gpt-5.2",
			stream: true,
			instructions: "server-instructions",
		})

		expect(response.status).toBe(200)
		await expect(response.json()).resolves.toEqual({
			id: "resp_1",
			status: "completed",
			output: [{ type: "message" }],
		})

		await fs.rm(path.dirname(authFilePath), {
			recursive: true,
			force: true,
		})
	})

	test("returns finish reason and usage for chat completions", async () => {
		const authFilePath = await createAuthFile()
		const handler = createOpenAIOAuthFetchHandler({
			authFilePath,
			codexVersion: "0.144.1",
			ensureFresh: false,
			fetch: async (input) => {
				if (String(input).includes("/backend-api/codex/models?")) {
					return Response.json({
						models: [
							{
								slug: "gpt-5.4-mini",
								visibility: "list",
								use_responses_lite: true,
							},
						],
					})
				}

				return new Response(
					[
						"event: response.created",
						'data: {"type":"response.created","response":{"id":"resp_1","model":"gpt-5.4-mini","created_at":1735689600}}',
						"",
						"event: response.output_item.added",
						'data: {"type":"response.output_item.added","output_index":0,"item":{"type":"message","id":"msg_1","phase":"final_answer"}}',
						"",
						"event: response.output_text.delta",
						'data: {"type":"response.output_text.delta","item_id":"msg_1","output_index":0,"content_index":0,"delta":"hello"}',
						"",
						"event: response.output_item.done",
						'data: {"type":"response.output_item.done","output_index":0,"item":{"type":"message","id":"msg_1","phase":"final_answer"}}',
						"",
						"event: response.completed",
						'data: {"type":"response.completed","response":{"id":"resp_1","model":"gpt-5.4-mini","created_at":1735689600,"status":"completed","output":[],"usage":{"input_tokens":3,"input_tokens_details":{"cached_tokens":1},"output_tokens":2,"output_tokens_details":{"reasoning_tokens":0}}}}',
						"",
						"",
					].join("\n"),
					{
						headers: { "Content-Type": "text/event-stream" },
					},
				)
			},
		})

		const response = await handler(
			new Request("http://localhost/v1/chat/completions", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					model: "gpt-5.4-mini",
					messages: [{ role: "user", content: "say hello" }],
				}),
			}),
		)

		const result = await response.json()
		expect(response.status, JSON.stringify(result)).toBe(200)
		expect(result).toMatchObject({
			choices: [
				{
					finish_reason: "stop",
				},
			],
			usage: {
				prompt_tokens: 3,
				completion_tokens: 2,
				total_tokens: 5,
				prompt_tokens_details: {
					cached_tokens: 1,
				},
				completion_tokens_details: {
					reasoning_tokens: 0,
				},
			},
		})

		await fs.rm(path.dirname(authFilePath), {
			recursive: true,
			force: true,
		})
	})

	test("rejects previous_response_id on the stateless responses endpoint", async () => {
		const authFilePath = await createAuthFile()
		const fetch = vi.fn()
		const handler = createOpenAIOAuthFetchHandler({
			authFilePath,
			ensureFresh: false,
			fetch,
		})

		const response = await handler(
			new Request("http://localhost/v1/responses", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					model: "gpt-5.2",
					stream: false,
					previous_response_id: "resp_1",
					input: [],
				}),
			}),
		)

		expect(response.status).toBe(400)
		expect(fetch).not.toHaveBeenCalled()
	})

	test("exposes OpenAI-compatible image generation and edit routes", async () => {
		const authFilePath = await createAuthFile()
		const requests: Array<{ path: string; body: Record<string, unknown> }> = []
		const fetch = vi.fn(
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = new URL(String(input))
				requests.push({
					path: url.pathname,
					body: JSON.parse(String(init?.body)),
				})
				return Response.json(
					{
						created: 1,
						data: [{ b64_json: "AQID" }],
						usage: { input_tokens: 2, output_tokens: 3, total_tokens: 5 },
					},
					{
						headers: {
							"content-encoding": "gzip",
							"content-length": "999",
						},
					},
				)
			},
		)
		const handler = createOpenAIOAuthFetchHandler({
			authFilePath,
			ensureFresh: false,
			fetch,
		})

		const generated = await handler(
			new Request("http://localhost/v1/images/generations", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ prompt: "draw a square" }),
			}),
		)
		const editBody = new FormData()
		editBody.set("prompt", "add a red hat")
		editBody.set(
			"image",
			new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }),
			"input.png",
		)
		const edited = await handler(
			new Request("http://localhost/v1/images/edits", {
				method: "POST",
				body: editBody,
			}),
		)

		expect(generated.status).toBe(200)
		expect(edited.status).toBe(200)
		expect(generated.headers.get("content-encoding")).toBeNull()
		expect(generated.headers.get("content-length")).toBeNull()
		await expect(generated.json()).resolves.toMatchObject({
			data: [{ b64_json: "AQID" }],
			usage: { total_tokens: 5 },
		})
		await expect(edited.json()).resolves.toMatchObject({
			data: [{ b64_json: "AQID" }],
		})
		expect(requests).toEqual([
			{
				path: "/backend-api/codex/images/generations",
				body: { model: "gpt-image-2", prompt: "draw a square" },
			},
			{
				path: "/backend-api/codex/images/edits",
				body: {
					images: [{ image_url: "data:image/png;base64,AQID" }],
					model: "gpt-image-2",
					prompt: "add a red hat",
				},
			},
		])
	})

	test("transcribes multipart audio through the ChatGPT backend", async () => {
		const authFilePath = await createAuthFile()
		let transcriptionBody: FormData | undefined
		const fetch = vi.fn(
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = String(input)
				expect(url).toBe("https://chatgpt.com/backend-api/transcribe")
				expect(new Headers(init?.headers).get("authorization")).toMatch(
					/^Bearer /,
				)
				expect(new Headers(init?.headers).get("chatgpt-account-id")).toBeTruthy()
				expect(init?.body).toBeInstanceOf(FormData)
				transcriptionBody = init?.body as FormData
				return Response.json({
					text: "Hallo Welt.",
					asset_pointer: "file-service://audio",
				})
			},
		)
		const handler = createOpenAIOAuthFetchHandler({
			authFilePath,
			ensureFresh: false,
			fetch,
		})
		const form = new FormData()
		form.set("model", "whisper-1")
		form.set("language", "de")
		form.set("prompt", "OpenAI OAuth")
		form.set(
			"file",
			new Blob([new Uint8Array([1, 2, 3])], { type: "audio/mpeg" }),
			"recording.mp3",
		)

		const response = await handler(
			new Request("http://localhost/v1/audio/transcriptions", {
				method: "POST",
				body: form,
			}),
		)

		expect(response.status).toBe(200)
		await expect(response.json()).resolves.toEqual({ text: "Hallo Welt." })
		const upstreamFile = transcriptionBody?.get("file")
		expect(upstreamFile).toBeInstanceOf(Blob)
		expect((upstreamFile as Blob).type).toBe("audio/mpeg")
		expect((upstreamFile as Blob).size).toBe(3)
		expect(transcriptionBody?.get("model")).toBeNull()
		expect(transcriptionBody?.get("language")).toBeNull()
		expect(transcriptionBody?.get("prompt")).toBeNull()

		await fs.rm(path.dirname(authFilePath), {
			recursive: true,
			force: true,
		})
	})

	test("supports text transcription responses and validates formats", async () => {
		const authFilePath = await createAuthFile()
		const handler = createOpenAIOAuthFetchHandler({
			authFilePath,
			ensureFresh: false,
			fetch: async () => Response.json({ text: "plain transcript" }),
		})
		const textForm = new FormData()
		textForm.set("model", "gpt-4o-mini-transcribe")
		textForm.set("response_format", "text")
		textForm.set("file", new Blob(["audio"]), "recording.wav")

		const textResponse = await handler(
			new Request("http://localhost/v1/audio/transcriptions", {
				method: "POST",
				body: textForm,
			}),
		)
		expect(textResponse.status).toBe(200)
		expect(textResponse.headers.get("content-type")).toContain("text/plain")
		await expect(textResponse.text()).resolves.toBe("plain transcript")

		const invalidForm = new FormData()
		invalidForm.set("model", "whisper-1")
		invalidForm.set("response_format", "verbose_json")
		invalidForm.set("file", new Blob(["audio"]), "recording.wav")
		const invalidResponse = await handler(
			new Request("http://localhost/v1/audio/transcriptions", {
				method: "POST",
				body: invalidForm,
			}),
		)
		expect(invalidResponse.status).toBe(400)
		await expect(invalidResponse.json()).resolves.toMatchObject({
			error: {
				message:
					"`response_format` must be `json` or `text` for Codex-backed transcriptions.",
			},
		})

		await fs.rm(path.dirname(authFilePath), {
			recursive: true,
			force: true,
		})
	})

	test("emits a chat error log when messages is invalid", async () => {
		const requestLogger = vi.fn()
		const handler = createOpenAIOAuthFetchHandler({
			requestLogger,
		})

		const response = await handler(
			new Request("http://localhost/v1/chat/completions", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					model: "gpt-5.4",
					messages: "not-an-array",
				}),
			}),
		)

		expect(response.status).toBe(400)
		expect(requestLogger).toHaveBeenCalledWith(
			expect.objectContaining({
				type: "chat_error",
				path: "/v1/chat/completions",
				message: "`messages` must be an array.",
			}),
		)
	})
})
