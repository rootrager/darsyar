import {
	composeSkillsAppendix,
	parseSkillMarkdown,
	type DiscoveredSkill,
	type SkillCategory,
	type SkillEntry,
} from "../core/skills.ts";
import { skillStore } from "../store/skills.ts";

const GITHUB_API_HEADERS = {
	Accept: "application/vnd.github+json",
	"User-Agent": "LearnHarness-Skill-Discovery/1.0",
};

const MAX_SKILL_BYTES = 128 * 1024; // 128 KiB safety cap

export function listSkills(): SkillEntry[] {
	return skillStore.list();
}

export function activeSkillsAppendix(extraSkillIds?: readonly string[]): string {
	const all = skillStore.list();
	const forced = new Set(extraSkillIds ?? []);
	const selected = all
		.filter((s) => s.enabled || forced.has(s.id))
		.map((s) => (forced.has(s.id) ? { ...s, enabled: true } : s));
	return composeSkillsAppendix(selected);
}

export function setSkillEnabled(id: string, enabled: boolean): SkillEntry | null {
	return skillStore.setEnabled(id, enabled);
}

export function installSkill(input: {
	rawMarkdown: string;
	id?: string;
	sourceUrl?: string;
	category?: SkillCategory;
	enabled?: boolean;
}): SkillEntry {
	if (input.rawMarkdown.length > MAX_SKILL_BYTES) {
		throw new Error("Skill file exceeds 128 KiB limit.");
	}
	return skillStore.install(input);
}

export function removeSkill(id: string): boolean {
	return skillStore.remove(id);
}

/** Search public GitHub repositories for Agent Skills (`SKILL.md`). */
export async function discoverGitHubSkills(query: string): Promise<DiscoveredSkill[]> {
	const cleaned = query.trim();
	if (!cleaned) return [];
	const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(`${cleaned} skill OR skills`)}&sort=stars&per_page=10`;
	const resp = await fetch(url, {
		headers: GITHUB_API_HEADERS,
		signal: AbortSignal.timeout(12_000),
	});
	if (!resp.ok) {
		throw new Error(`GitHub search failed (${resp.status}).`);
	}
	const data = (await resp.json()) as {
		items?: Array<{
			full_name: string;
			name: string;
			description: string | null;
			html_url: string;
			default_branch?: string;
		}>;
	};
	return (data.items ?? []).map((repo) => {
		const branch = repo.default_branch || "main";
		return {
			id: repo.name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-"),
			name: repo.name,
			description: repo.description ?? "",
			repo: repo.full_name,
			path: "SKILL.md",
			rawUrl: `https://raw.githubusercontent.com/${repo.full_name}/${branch}/SKILL.md`,
			htmlUrl: repo.html_url,
		};
	});
}

/** Fetch a raw SKILL.md from an allowlisted GitHub raw URL for user preview before installation. */
export async function fetchSkillPreview(rawUrl: string): Promise<{
	rawMarkdown: string;
	parsed: ReturnType<typeof parseSkillMarkdown>;
}> {
	let parsedUrl: URL;
	try {
		parsedUrl = new URL(rawUrl);
	} catch {
		throw new Error("Invalid URL.");
	}
	if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== "raw.githubusercontent.com") {
		throw new Error("Only https://raw.githubusercontent.com/ URLs are allowed for skill preview.");
	}
	const resp = await fetch(parsedUrl.toString(), {
		headers: { "User-Agent": GITHUB_API_HEADERS["User-Agent"] },
		signal: AbortSignal.timeout(12_000),
	});
	if (!resp.ok) {
		throw new Error(`Could not fetch SKILL.md (${resp.status}).`);
	}
	const rawMarkdown = await resp.text();
	if (rawMarkdown.length > MAX_SKILL_BYTES) {
		throw new Error("Remote SKILL.md exceeds 128 KiB limit.");
	}
	const parsed = parseSkillMarkdown(rawMarkdown);
	return { rawMarkdown, parsed };
}
