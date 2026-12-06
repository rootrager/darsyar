import * as fs from "node:fs";
import * as path from "node:path";
import { PATHS } from "../../config.ts";
import {
	BUILTIN_SKILLS,
	isValidSkillId,
	parseSkillMarkdown,
	type SkillCategory,
	type SkillEntry,
	type SkillRegistryState,
} from "../core/skills.ts";
import { writeFileAtomicSync } from "./atomic-write.ts";

const REGISTRY_FILE = "registry.json";

function registryPath(dir: string): string {
	return path.join(dir, REGISTRY_FILE);
}

function skillFilePath(dir: string, id: string): string {
	return path.join(dir, id, "SKILL.md");
}

function readRegistry(dir: string): SkillRegistryState {
	const file = registryPath(dir);
	if (!fs.existsSync(file)) return { enabled: {}, meta: {} };
	try {
		const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<SkillRegistryState>;
		return {
			enabled: parsed.enabled && typeof parsed.enabled === "object" ? parsed.enabled : {},
			meta: parsed.meta && typeof parsed.meta === "object" ? parsed.meta : {},
		};
	} catch {
		return { enabled: {}, meta: {} };
	}
}

function writeRegistry(dir: string, state: SkillRegistryState): void {
	fs.mkdirSync(dir, { recursive: true });
	writeFileAtomicSync(registryPath(dir), JSON.stringify(state, null, 2) + "\n");
}

export function createSkillStore(dir: string = PATHS.skills) {
	function list(): SkillEntry[] {
		const reg = readRegistry(dir);
		const entries: SkillEntry[] = [];
		const seen = new Set<string>();

		// 1. Built-in skills
		for (const b of BUILTIN_SKILLS) {
			seen.add(b.id);
			const enabled = reg.enabled[b.id] ?? b.defaultEnabled;
			entries.push({
				id: b.id,
				name: b.name,
				description: b.description,
				category: b.category,
				tags: [...b.tags],
				body: b.body,
				builtin: true,
				enabled,
			});
		}

		// 2. Custom / installed skills under data/skills/<id>/SKILL.md
		if (fs.existsSync(dir)) {
			for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
				if (!entry.isDirectory() || !isValidSkillId(entry.name) || seen.has(entry.name)) continue;
				const file = skillFilePath(dir, entry.name);
				if (!fs.existsSync(file)) continue;
				try {
					const raw = fs.readFileSync(file, "utf8");
					const parsed = parseSkillMarkdown(raw, entry.name);
					const meta = reg.meta[entry.name];
					entries.push({
						id: entry.name,
						name: parsed.name,
						description: parsed.description,
						category: meta?.category ?? parsed.category,
						tags: parsed.tags,
						body: parsed.body,
						builtin: false,
						sourceUrl: meta?.sourceUrl,
						installedAt: meta?.installedAt,
						enabled: reg.enabled[entry.name] ?? true,
					});
				} catch {
					// Skip unreadable skill files
				}
			}
		}

		return entries;
	}

	function listEnabled(): SkillEntry[] {
		return list().filter((s) => s.enabled);
	}

	function setEnabled(id: string, enabled: boolean): SkillEntry | null {
		const all = list();
		const target = all.find((s) => s.id === id);
		if (!target) return null;
		const reg = readRegistry(dir);
		reg.enabled[id] = enabled;
		writeRegistry(dir, reg);
		return { ...target, enabled };
	}

	function install(input: {
		rawMarkdown: string;
		id?: string;
		sourceUrl?: string;
		category?: SkillCategory;
		enabled?: boolean;
	}): SkillEntry {
		const parsed = parseSkillMarkdown(input.rawMarkdown, input.id);
		const id = input.id && isValidSkillId(input.id) ? input.id : parsed.id;
		if (!isValidSkillId(id)) {
			throw new Error(`Invalid skill id: ${id}`);
		}
		if (BUILTIN_SKILLS.some((b) => b.id === id)) {
			throw new Error(`Cannot overwrite built-in skill id: ${id}`);
		}
		const skillDir = path.join(dir, id);
		fs.mkdirSync(skillDir, { recursive: true });
		writeFileAtomicSync(skillFilePath(dir, id), input.rawMarkdown.trim() + "\n");

		const reg = readRegistry(dir);
		const installedAt = new Date().toISOString();
		const enabled = input.enabled ?? true;
		reg.enabled[id] = enabled;
		reg.meta[id] = {
			sourceUrl: input.sourceUrl,
			installedAt,
			category: input.category ?? parsed.category,
		};
		writeRegistry(dir, reg);

		return {
			id,
			name: parsed.name,
			description: parsed.description,
			category: input.category ?? parsed.category,
			tags: parsed.tags,
			body: parsed.body,
			builtin: false,
			sourceUrl: input.sourceUrl,
			installedAt,
			enabled,
		};
	}

	function remove(id: string): boolean {
		if (!isValidSkillId(id) || BUILTIN_SKILLS.some((b) => b.id === id)) return false;
		const skillDir = path.join(dir, id);
		if (!fs.existsSync(skillDir)) return false;
		fs.rmSync(skillDir, { recursive: true, force: true });
		const reg = readRegistry(dir);
		delete reg.enabled[id];
		delete reg.meta[id];
		writeRegistry(dir, reg);
		return true;
	}

	return { list, listEnabled, setEnabled, install, remove };
}

export const skillStore = createSkillStore();
