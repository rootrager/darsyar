import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, it } from "node:test";
import { BUILTIN_SKILLS, composeSkillsAppendix, parseSkillMarkdown } from "../src/core/skills.ts";
import { createSkillStore } from "../src/store/skills.ts";

describe("Skills core & store", () => {
	it("parses YAML frontmatter and body from SKILL.md", () => {
		const raw = [
			"---",
			"name: Lahne Man",
			"description: Natural Persian writing style",
			"category: language",
			"tags: [persian, tone]",
			"---",
			"",
			"Write natural Persian without AI clichés.",
		].join("\n");
		const parsed = parseSkillMarkdown(raw);
		assert.equal(parsed.id, "lahne-man");
		assert.equal(parsed.name, "Lahne Man");
		assert.equal(parsed.category, "language");
		assert.deepEqual(parsed.tags, ["persian", "tone"]);
		assert.equal(parsed.body, "Write natural Persian without AI clichés.");
	});

	it("ships built-in Persian natural tone and domain skills", () => {
		const ids = BUILTIN_SKILLS.map((s) => s.id);
		assert.ok(ids.includes("persian-natural-tone"));
		assert.ok(ids.includes("domain-math"));
		assert.ok(ids.includes("domain-cs"));
		assert.ok(ids.includes("domain-general"));
	});

	it("persists toggles, installs custom SKILL.md, and composes appendix", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lh-skills-test-"));
		try {
			const store = createSkillStore(dir);
			const initial = store.list();
			assert.equal(initial.find((s) => s.id === "persian-natural-tone")?.enabled, true);
			assert.equal(initial.find((s) => s.id === "domain-cs")?.enabled, false);

			store.setEnabled("domain-cs", true);
			assert.equal(store.list().find((s) => s.id === "domain-cs")?.enabled, true);

			const installed = store.install({
				rawMarkdown: "---\nname: OS Exam\ndescription: Operating systems focus\ncategory: cs\n---\n\nFocus on scheduling and deadlocks.",
				sourceUrl: "https://github.com/example/os-exam",
			});
			assert.equal(installed.id, "os-exam");
			assert.equal(installed.builtin, false);
			assert.equal(installed.enabled, true);

			const appendix = composeSkillsAppendix(store.listEnabled());
			assert.ok(appendix.includes("Active Learning Skills"));
			assert.ok(appendix.includes("Focus on scheduling and deadlocks."));

			assert.equal(store.remove("persian-natural-tone"), false, "cannot delete built-in skill");
			assert.equal(store.remove("os-exam"), true);
			assert.equal(store.list().some((s) => s.id === "os-exam"), false);
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
});
