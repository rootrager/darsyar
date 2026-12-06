import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { normalizeContext, type TextContent } from "@earendil-works/pi-ai";
import { PATHS } from "../../config.ts";
import { piEngineFor } from "../agent/models.ts";
import { realHeadless } from "../agent/subagents/headless.ts";
import { writeFileAtomicSync } from "../store/atomic-write.ts";

const OCR_SYSTEM_PROMPT = [
	"You are a precise academic OCR transcriber for Persian and English university handouts.",
	"Transcribe ALL text, headings, tables, and mathematical formulas from the image into clean Markdown.",
	"- Preserve Persian (Farsi) text accurately with proper spacing and half-spaces (نیم‌فاصله).",
	"- Preserve English technical terms as-is.",
	"- Transcribe inline math with $...$ and display equations with $$...$$.",
	"- Output ONLY the transcribed Markdown content — no preamble, no explanation, no code fences around the whole output.",
].join("\n");

const MAX_OCR_PAGES_PER_FILE = 40;

function cacheFilePath(png: Buffer): string {
	const hash = crypto.createHash("sha256").update(png).digest("hex");
	return path.join(PATHS.ocrCache, `${hash}.md`);
}

function readCachedOcr(png: Buffer): string | null {
	const file = cacheFilePath(png);
	if (!fs.existsSync(file)) return null;
	try {
		return fs.readFileSync(file, "utf8");
	} catch {
		return null;
	}
}

function writeCachedOcr(png: Buffer, markdown: string): void {
	try {
		fs.mkdirSync(PATHS.ocrCache, { recursive: true });
		writeFileAtomicSync(cacheFilePath(png), markdown);
	} catch {
		// Cache write failure is non-fatal
	}
}

/**
 * Render scanned/image-only PDF pages natively (pdfjs + Skia) and transcribe
 * them to Markdown via the configured `vision` model slot, with SHA-256 disk caching.
 */
export async function ocrPdfPages(
	pdfBytes: Uint8Array,
	pageNumbers: readonly number[],
	signal?: AbortSignal,
): Promise<{ pages: Map<number, string>; usedVision: boolean; truncated: number }> {
	const result = new Map<number, string>();
	if (pageNumbers.length === 0) return { pages: result, usedVision: false, truncated: 0 };

	let engine: ReturnType<typeof piEngineFor>;
	try {
		engine = piEngineFor("pdfReader");
	} catch {
		// No vision model or key configured — caller falls back gracefully.
		return { pages: result, usedVision: false, truncated: 0 };
	}

	const capped = pageNumbers.slice(0, MAX_OCR_PAGES_PER_FILE);
	const truncated = Math.max(0, pageNumbers.length - capped.length);

	const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lh-ocr-"));
	const tmpPdf = path.join(tmpDir, "source.pdf");
	try {
		fs.writeFileSync(tmpPdf, pdfBytes);
		const rendered = await realHeadless.renderPdfPages(tmpPdf, [...capped], { dpi: 150 });
		for (const item of rendered) {
			signal?.throwIfAborted();
			const cached = readCachedOcr(item.png);
			if (cached !== null) {
				if (cached.trim()) result.set(item.page, cached.trim());
				continue;
			}
			const stream = await engine.streamFn(
				engine.model,
				normalizeContext({
					systemPrompt: OCR_SYSTEM_PROMPT,
					messages: [
						{
							role: "user",
							content: [
								{ type: "text", text: `Transcribe page ${item.page} of this handout to Markdown.` },
								{ type: "image", data: item.png.toString("base64"), mimeType: "image/png" },
							],
							timestamp: Date.now(),
						},
					],
				}),
				{ signal },
			);
			const response = await stream.result();
			const text = response.content
				.filter((part): part is TextContent => part.type === "text")
				.map((part) => part.text)
				.join("\n")
				.trim();
			writeCachedOcr(item.png, text);
			if (text) result.set(item.page, text);
		}
		return { pages: result, usedVision: true, truncated };
	} finally {
		fs.rmSync(tmpDir, { recursive: true, force: true });
	}
}
