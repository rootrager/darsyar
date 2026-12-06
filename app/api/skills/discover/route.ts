import { discoverGitHubSkills, fetchSkillPreview } from "@/src/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
	const url = new URL(request.url);
	const q = url.searchParams.get("q") ?? "";
	if (!q.trim()) {
		return Response.json({ results: [] });
	}
	try {
		const results = await discoverGitHubSkills(q);
		return Response.json({ results });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Skill discovery failed.";
		return Response.json({ error: message }, { status: 502 });
	}
}

export async function POST(request: Request) {
	try {
		const body = (await request.json()) as { rawUrl?: string };
		if (!body.rawUrl || typeof body.rawUrl !== "string") {
			return Response.json({ error: "rawUrl is required." }, { status: 400 });
		}
		const preview = await fetchSkillPreview(body.rawUrl);
		return Response.json(preview);
	} catch (err) {
		const message = err instanceof Error ? err.message : "Failed to preview SKILL.md.";
		return Response.json({ error: message }, { status: 400 });
	}
}
