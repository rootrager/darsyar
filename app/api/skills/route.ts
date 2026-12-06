import {
	installSkill,
	listSkills,
	removeSkill,
	setSkillEnabled,
} from "@/src/server";
import type { SkillCategory } from "@/src/core";

export const dynamic = "force-dynamic";

export async function GET() {
	return Response.json({ skills: listSkills() });
}

export async function POST(request: Request) {
	try {
		const body = (await request.json()) as {
			rawMarkdown?: string;
			id?: string;
			sourceUrl?: string;
			category?: SkillCategory;
			enabled?: boolean;
		};
		if (!body.rawMarkdown || typeof body.rawMarkdown !== "string") {
			return Response.json({ error: "rawMarkdown is required." }, { status: 400 });
		}
		const skill = installSkill({
			rawMarkdown: body.rawMarkdown,
			id: body.id,
			sourceUrl: body.sourceUrl,
			category: body.category,
			enabled: body.enabled,
		});
		return Response.json({ skill }, { status: 201 });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Failed to install skill.";
		return Response.json({ error: message }, { status: 400 });
	}
}

export async function PATCH(request: Request) {
	try {
		const body = (await request.json()) as { id?: string; enabled?: boolean };
		if (!body.id || typeof body.enabled !== "boolean") {
			return Response.json({ error: "id and enabled (boolean) are required." }, { status: 400 });
		}
		const skill = setSkillEnabled(body.id, body.enabled);
		if (!skill) {
			return Response.json({ error: "Skill not found." }, { status: 404 });
		}
		return Response.json({ skill });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Failed to update skill.";
		return Response.json({ error: message }, { status: 400 });
	}
}

export async function DELETE(request: Request) {
	const url = new URL(request.url);
	const id = url.searchParams.get("id");
	if (!id) {
		return Response.json({ error: "id query parameter is required." }, { status: 400 });
	}
	const removed = removeSkill(id);
	if (!removed) {
		return Response.json({ error: "Skill not found or is built-in." }, { status: 404 });
	}
	return Response.json({ ok: true, id });
}
