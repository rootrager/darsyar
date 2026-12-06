import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, it } from "node:test";
import { composeVibePrompt, VIBE_QUESTIONS } from "../src/core/vibe.ts";
import { createVibeStore } from "../src/store/vibe.ts";

describe("Learner Vibe Profile core & store", () => {
	it("defines all 6 vibe questions", () => {
		assert.equal(VIBE_QUESTIONS.length, 6);
	});

	it("compiles a saved profile into concrete agent style rules", () => {
		assert.equal(composeVibePrompt(null), "");
		const prompt = composeVibePrompt({
			persona: "witty-geek",
			entryPoint: "story-first",
			pacing: "micro-bites",
			feedback: "playful-hint",
			analogyWorld: "gaming",
			todayMood: "exam-rush",
		});
		assert.ok(prompt.includes("Learner Vibe & Style Profile"));
		assert.ok(prompt.includes("video games"));
		assert.ok(prompt.includes("exam crunch"));
	});

	it("persists and clears profile on disk", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lh-vibe-test-"));
		try {
			const store = createVibeStore(dir);
			assert.equal(store.read(), null);
			const saved = store.save({ persona: "cafe-friend", todayMood: "tired" });
			assert.equal(saved.persona, "cafe-friend");
			assert.equal(store.read()?.todayMood, "tired");
			store.clear();
			assert.equal(store.read(), null);
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
});
