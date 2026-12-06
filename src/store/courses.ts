import * as fs from "node:fs";
import * as path from "node:path";
import { nanoid } from "nanoid";
import { PATHS } from "../../config.ts";
import type {
	CourseRecord,
	CoursesState,
	HandoutKind,
	HandoutRecord,
	MistakeRecord,
	TermRecord,
} from "../core/courses.ts";
import { writeFileAtomicSync } from "./atomic-write.ts";

const STATE_FILE = "courses.json";

function statePath(dir: string): string {
	return path.join(dir, STATE_FILE);
}

function readState(dir: string): CoursesState {
	const file = statePath(dir);
	if (!fs.existsSync(file)) return { terms: [], courses: [], handouts: [], mistakes: [] };
	try {
		const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<CoursesState>;
		return {
			terms: Array.isArray(parsed.terms) ? parsed.terms : [],
			courses: Array.isArray(parsed.courses) ? parsed.courses : [],
			handouts: Array.isArray(parsed.handouts) ? parsed.handouts : [],
			mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
		};
	} catch {
		return { terms: [], courses: [], handouts: [], mistakes: [] };
	}
}

function writeState(dir: string, state: CoursesState): void {
	fs.mkdirSync(dir, { recursive: true });
	writeFileAtomicSync(statePath(dir), JSON.stringify(state, null, 2) + "\n");
}

export function createCourseStore(dir: string = PATHS.courses) {
	function getState(): CoursesState {
		return readState(dir);
	}

	function createTerm(name: string): TermRecord {
		const trimmed = name.trim();
		if (!trimmed) throw new Error("Term name is required.");
		const state = readState(dir);
		const term: TermRecord = {
			id: `term_${nanoid(8)}`,
			name: trimmed,
			createdAt: new Date().toISOString(),
		};
		state.terms.push(term);
		writeState(dir, state);
		return term;
	}

	function deleteTerm(termId: string): boolean {
		const state = readState(dir);
		const before = state.terms.length;
		state.terms = state.terms.filter((t) => t.id !== termId);
		if (state.terms.length === before) return false;
		const removedCourseIds = new Set(state.courses.filter((c) => c.termId === termId).map((c) => c.id));
		state.courses = state.courses.filter((c) => c.termId !== termId);
		state.handouts = state.handouts.filter((h) => !removedCourseIds.has(h.courseId));
		state.mistakes = (state.mistakes ?? []).filter((m) => !removedCourseIds.has(m.courseId));
		for (const cid of removedCourseIds) {
			fs.rmSync(path.join(dir, "files", cid), { recursive: true, force: true });
		}
		writeState(dir, state);
		return true;
	}

	function createCourse(input: { termId: string; name: string; examDate?: string; skillIds?: string[] }): CourseRecord {
		const trimmed = input.name.trim();
		if (!trimmed) throw new Error("Course name is required.");
		const state = readState(dir);
		if (!state.terms.some((t) => t.id === input.termId)) {
			throw new Error("Term not found.");
		}
		const now = new Date().toISOString();
		const course: CourseRecord = {
			id: `crs_${nanoid(8)}`,
			termId: input.termId,
			name: trimmed,
			examDate: input.examDate?.trim() || undefined,
			skillIds: input.skillIds ?? [],
			masteredTopics: [],
			createdAt: now,
			updatedAt: now,
		};
		state.courses.push(course);
		writeState(dir, state);
		return course;
	}

	function updateCourse(
		courseId: string,
		patch: { name?: string; examDate?: string | null; skillIds?: string[]; masteredTopics?: string[] },
	): CourseRecord | null {
		const state = readState(dir);
		const course = state.courses.find((c) => c.id === courseId);
		if (!course) return null;
		if (patch.name !== undefined && patch.name.trim()) course.name = patch.name.trim();
		if (patch.examDate !== undefined) course.examDate = patch.examDate?.trim() || undefined;
		if (patch.skillIds !== undefined) course.skillIds = patch.skillIds;
		if (patch.masteredTopics !== undefined) course.masteredTopics = patch.masteredTopics;
		course.updatedAt = new Date().toISOString();
		writeState(dir, state);
		return course;
	}

	function toggleMasteredTopic(courseId: string, topic: string): CourseRecord | null {
		const state = readState(dir);
		const course = state.courses.find((c) => c.id === courseId);
		if (!course) return null;
		const set = new Set(course.masteredTopics ?? []);
		if (set.has(topic)) set.delete(topic);
		else set.add(topic);
		course.masteredTopics = [...set];
		course.updatedAt = new Date().toISOString();
		writeState(dir, state);
		return course;
	}

	function deleteCourse(courseId: string): boolean {
		const state = readState(dir);
		const before = state.courses.length;
		state.courses = state.courses.filter((c) => c.id !== courseId);
		if (state.courses.length === before) return false;
		state.handouts = state.handouts.filter((h) => h.courseId !== courseId);
		state.mistakes = (state.mistakes ?? []).filter((m) => m.courseId !== courseId);
		fs.rmSync(path.join(dir, "files", courseId), { recursive: true, force: true });
		writeState(dir, state);
		return true;
	}

	function saveHandout(input: {
		courseId: string;
		fileName: string;
		kind?: HandoutKind;
		markdown: string;
		pageCount: number;
		ocrPages: number;
		topics: string[];
		notice?: string;
	}): HandoutRecord {
		const state = readState(dir);
		if (!state.courses.some((c) => c.id === input.courseId)) {
			throw new Error("Course not found.");
		}
		const id = `hnd_${nanoid(8)}`;
		const handoutDir = path.join(dir, "files", input.courseId, id);
		fs.mkdirSync(handoutDir, { recursive: true });
		const contentPath = path.join(handoutDir, "content.md");
		writeFileAtomicSync(contentPath, input.markdown);

		const record: HandoutRecord = {
			id,
			courseId: input.courseId,
			fileName: input.fileName,
			kind: input.kind ?? "handout",
			contentPath,
			pageCount: input.pageCount,
			ocrPages: input.ocrPages,
			status: "ready",
			topics: input.topics,
			notice: input.notice,
			uploadedAt: new Date().toISOString(),
		};
		state.handouts.push(record);
		writeState(dir, state);
		return record;
	}

	function deleteHandout(handoutId: string): boolean {
		const state = readState(dir);
		const target = state.handouts.find((h) => h.id === handoutId);
		if (!target) return false;
		state.handouts = state.handouts.filter((h) => h.id !== handoutId);
		fs.rmSync(path.join(dir, "files", target.courseId, target.id), { recursive: true, force: true });
		writeState(dir, state);
		return true;
	}

	function addMistake(courseId: string, topic: string, note: string): MistakeRecord {
		const state = readState(dir);
		if (!state.courses.some((c) => c.id === courseId)) {
			throw new Error("Course not found.");
		}
		const trimmedNote = note.trim();
		if (!trimmedNote) throw new Error("Mistake note is required.");
		const record: MistakeRecord = {
			id: `mst_${nanoid(8)}`,
			courseId,
			topic: topic.trim() || "عمومی",
			note: trimmedNote,
			resolved: false,
			createdAt: new Date().toISOString(),
		};
		state.mistakes = [...(state.mistakes ?? []), record];
		writeState(dir, state);
		return record;
	}

	function toggleMistakeResolved(mistakeId: string): MistakeRecord | null {
		const state = readState(dir);
		const target = (state.mistakes ?? []).find((m) => m.id === mistakeId);
		if (!target) return null;
		target.resolved = !target.resolved;
		writeState(dir, state);
		return target;
	}

	function deleteMistake(mistakeId: string): boolean {
		const state = readState(dir);
		const list = state.mistakes ?? [];
		const next = list.filter((m) => m.id !== mistakeId);
		if (next.length === list.length) return false;
		state.mistakes = next;
		writeState(dir, state);
		return true;
	}

	return {
		getState,
		createTerm,
		deleteTerm,
		createCourse,
		updateCourse,
		toggleMasteredTopic,
		deleteCourse,
		saveHandout,
		deleteHandout,
		addMistake,
		toggleMistakeResolved,
		deleteMistake,
	};
}

export const courseStore = createCourseStore();
