import * as fs from "node:fs";
import * as path from "node:path";
import { PATHS } from "../../config.ts";
import type { LearnerVibeProfile } from "../core/vibe.ts";
import { writeFileAtomicSync } from "./atomic-write.ts";

const VIBE_FILE = "vibe-profile.json";

export function createVibeStore(dir: string = PATHS.skills) {
	const filePath = () => path.join(dir, VIBE_FILE);

	function read(): LearnerVibeProfile | null {
		const file = filePath();
		if (!fs.existsSync(file)) return null;
		try {
			const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as LearnerVibeProfile;
			return parsed && typeof parsed === "object" ? parsed : null;
		} catch {
			return null;
		}
	}

	function save(profile: LearnerVibeProfile): LearnerVibeProfile {
		fs.mkdirSync(dir, { recursive: true });
		const next: LearnerVibeProfile = {
			...profile,
			updatedAt: new Date().toISOString(),
		};
		writeFileAtomicSync(filePath(), JSON.stringify(next, null, 2) + "\n");
		return next;
	}

	function clear(): void {
		const file = filePath();
		if (fs.existsSync(file)) fs.rmSync(file, { force: true });
	}

	return { read, save, clear };
}

export const vibeStore = createVibeStore();
