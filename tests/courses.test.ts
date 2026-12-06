import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, it } from "node:test";
import {
	buildCheatSheetPrompt,
	buildCourseOpeningPrompt,
	buildExamModePrompt,
	composeCourseMistakesAppendix,
	courseCoverageStats,
	extractTopicsFromMarkdown,
} from "../src/core/courses.ts";
import { daysUntilExam, jalaliToGregorian } from "../src/core/persian-date.ts";
import { createCourseStore } from "../src/store/courses.ts";

describe("Courses & Handouts core & store", () => {
	it("extracts deduplicated syllabus headings from Markdown", () => {
		const md = [
			"# هوش مصنوعی",
			"## جست‌وجوی ناآگاهانه",
			"### Page 1",
			"## جست‌وجوی آگاهانه (A*)",
			"## جست‌وجوی ناآگاهانه",
		].join("\n");
		const topics = extractTopicsFromMarkdown(md);
		assert.deepEqual(topics, ["هوش مصنوعی", "جست‌وجوی ناآگاهانه", "جست‌وجوی آگاهانه (A*)"]);
	});

	it("computes Jalali exam countdown accurately", () => {
		// 1405/09/15 is 2026-12-06
		const greg = jalaliToGregorian(1405, 9, 15);
		assert.equal(greg.toISOString().slice(0, 10), "2026-12-06");
		assert.equal(daysUntilExam("1405/09/25", new Date("2026-12-06T12:00:00Z")), 10);
	});

	it("persists terms, courses, handouts, mastered topics, and mistake log", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lh-courses-test-"));
		try {
			const store = createCourseStore(dir);
			const term = store.createTerm("پاییز ۱۴۰۵");
			const course = store.createCourse({
				termId: term.id,
				name: "هوش مصنوعی",
				examDate: "1405/10/15",
				skillIds: ["domain-cs"],
			});
			const handout = store.saveHandout({
				courseId: course.id,
				fileName: "هوش.pdf",
				kind: "handout",
				markdown: "# جست‌وجوی A*\n\nمتن جزوه",
				pageCount: 331,
				ocrPages: 1,
				topics: ["جست‌وجوی A*", "الگوریتم Minimax"],
			});

			const updated = store.toggleMasteredTopic(course.id, "جست‌وجوی A*")!;
			const stats = courseCoverageStats(updated, [handout]);
			assert.equal(stats.masteredCount, 1);
			assert.equal(stats.totalTopics, 2);
			assert.equal(stats.percent, 50);

			const mistake = store.addMistake(course.id, "A*", "شرط admissible بودن هیوریستیک را فراموش کردم");
			assert.equal(mistake.resolved, false);
			const appendix = composeCourseMistakesAppendix(updated, [mistake]);
			assert.ok(appendix.includes("admissible"));

			const examPrompt = buildExamModePrompt(updated, [handout], [mistake]);
			assert.ok(examPrompt.includes("آزمون شبیه‌سازی امتحانی"));
			assert.ok(examPrompt.includes("admissible"));

			const cheatPrompt = buildCheatSheetPrompt(updated, [handout], [mistake]);
			assert.ok(cheatPrompt.includes("ورق مرور شب امتحان"));

			const openPrompt = buildCourseOpeningPrompt(updated, [handout], "teach", "جست‌وجوی A*");
			assert.ok(openPrompt.includes("هوش.pdf"));

			store.toggleMistakeResolved(mistake.id);
			assert.equal(composeCourseMistakesAppendix(updated, store.getState().mistakes ?? []), "");

			assert.equal(store.deleteTerm(term.id), true);
			assert.equal(store.getState().courses.length, 0);
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
});
