import { clearVibeProfile, readVibeProfile, saveVibeProfile } from "@/src/server";
import type { LearnerVibeProfile } from "@/src/core";

export const dynamic = "force-dynamic";

export async function GET() {
	return Response.json({ profile: readVibeProfile() });
}

export async function PUT(request: Request) {
	try {
		const body = (await request.json()) as { profile?: LearnerVibeProfile };
		if (!body.profile || typeof body.profile !== "object") {
			return Response.json({ error: "profile object is required." }, { status: 400 });
		}
		const saved = saveVibeProfile(body.profile);
		return Response.json({ profile: saved });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Failed to save vibe profile.";
		return Response.json({ error: message }, { status: 400 });
	}
}

export async function DELETE() {
	clearVibeProfile();
	return Response.json({ ok: true });
}
