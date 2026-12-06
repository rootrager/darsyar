import { readBoundedFormData, FormBodyLimitError } from "@/lib/bounded-form-data.ts";
import { MAX_IMPORT_BODY_BYTES, MAX_IMPORT_BYTES } from "@/lib/notes-import-limits.ts";
import type { HandoutKind } from "@/src/core";
import { uploadCourseHandout } from "@/src/server";

export const dynamic = "force-dynamic";

export async function POST(
	request: Request,
	context: { params: Promise<{ courseId: string }> },
) {
	const { courseId } = await context.params;
	let form: FormData;
	try {
		form = await readBoundedFormData(request, MAX_IMPORT_BODY_BYTES);
	} catch (err) {
		const oversized = err instanceof FormBodyLimitError;
		return Response.json(
			{ error: oversized ? "File exceeds the 25 MiB upload limit." : "Invalid upload payload." },
			{ status: oversized ? 413 : 400 },
		);
	}

	const file = form.get("file");
	if (!(file instanceof File)) {
		return Response.json({ error: "No file uploaded." }, { status: 400 });
	}
	if (file.size > MAX_IMPORT_BYTES) {
		return Response.json({ error: "File exceeds 25 MiB limit." }, { status: 413 });
	}

	const rawKind = form.get("kind");
	const kind: HandoutKind = rawKind === "past-paper" ? "past-paper" : "handout";

	try {
		const bytes = new Uint8Array(await file.arrayBuffer());
		const handout = await uploadCourseHandout(courseId, file.name, bytes, kind);
		return Response.json({ handout }, { status: 201 });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Failed to analyze handout.";
		return Response.json({ error: message }, { status: 400 });
	}
}
