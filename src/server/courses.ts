import { convertPdf } from "../agent/subagents/pdf-ops.ts";
import { joinPages } from "../agent/subagents/pdf-markdown.ts";
import {
	buildCourseOpeningPrompt,
	composeCourseMistakesAppendix,
	extractTopicsFromMarkdown,
	type CourseRecord,
	type CoursesState,
	type HandoutKind,
	type HandoutRecord,
	type MistakeRecord,
	type TermRecord,
} from "../core/courses.ts";
import { courseStore } from "../store/courses.ts";
import { ocrPdfPages } from "./pdf-ocr.ts";

const MAX_COURSE_PDF_PAGES = 1000;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

export function getCoursesState(): CoursesState {
	return courseStore.getState();
}

export function createTerm(name: string): TermRecord {
	return courseStore.createTerm(name);
}

export function deleteTerm(termId: string): boolean {
	return courseStore.deleteTerm(termId);
}

export function createCourse(input: {
	termId: string;
	name: string;
	examDate?: string;
	skillIds?: string[];
}): CourseRecord {
	return courseStore.createCourse(input);
}

export function updateCourse(
	courseId: string,
	patch: { name?: string; examDate?: string | null; skillIds?: string[]; masteredTopics?: string[] },
): CourseRecord | null {
	return courseStore.updateCourse(courseId, patch);
}

export function toggleMasteredTopic(courseId: string, topic: string): CourseRecord | null {
	return courseStore.toggleMasteredTopic(courseId, topic);
}

export function deleteCourse(courseId: string): boolean {
	return courseStore.deleteCourse(courseId);
}

export function deleteHandout(handoutId: string): boolean {
	return courseStore.deleteHandout(handoutId);
}

export function addCourseMistake(courseId: string, topic: string, note: string): MistakeRecord {
	return courseStore.addMistake(courseId, topic, note);
}

export function toggleCourseMistake(mistakeId: string): MistakeRecord | null {
	return courseStore.toggleMistakeResolved(mistakeId);
}

export function deleteCourseMistake(mistakeId: string): boolean {
	return courseStore.deleteMistake(mistakeId);
}

export function getCourseById(courseId: string): CourseRecord | undefined {
	return courseStore.getState().courses.find((c) => c.id === courseId);
}

export function activeCourseMistakesAppendix(courseId: string | undefined): string {
	if (!courseId) return "";
	const state = courseStore.getState();
	const course = state.courses.find((c) => c.id === courseId);
	return composeCourseMistakesAppendix(course, state.mistakes ?? []);
}

/** Convert an uploaded PDF or text/Markdown handout/past-paper, OCR scanned pages if Vision is configured, and persist it. */
export async function uploadCourseHandout(
	courseId: string,
	fileName: string,
	bytes: Uint8Array,
	kind: HandoutKind = "handout",
): Promise<HandoutRecord> {
	const isPdf = PDF_MAGIC.every((b, i) => bytes[i] === b);
	let markdown = "";
	let pageCount = 1;
	let ocrPages = 0;
	let notice: string | undefined;

	if (!isPdf) {
		if (bytes.subarray(0, 8192).includes(0)) {
			throw new Error("Unsupported binary file. Upload PDF, Markdown, or plain text.");
		}
		markdown = new TextDecoder().decode(bytes);
	} else {
		const pdf = await convertPdf(bytes, MAX_COURSE_PDF_PAGES);
		if (pdf.kind === "unreadable") throw new Error("Could not open this PDF.");
		if (pdf.kind === "too-long") throw new Error(`PDF too long (max ${MAX_COURSE_PDF_PAGES} pages).`);

		pageCount = pdf.pages.length;
		let pages = pdf.pages;
		const imageOnly = pdf.pages.filter((p) => p.kind === "image-only");
		if (imageOnly.length > 0) {
			try {
				const ocr = await ocrPdfPages(bytes, imageOnly.map((p) => p.number));
				if (ocr.usedVision && ocr.pages.size > 0) {
					ocrPages = ocr.pages.size;
					pages = pdf.pages.map((p) => {
						const md = ocr.pages.get(p.number);
						return md ? { number: p.number, kind: "text" as const, markdown: md } : p;
					});
				}
			} catch {
				// Graceful fallback when Vision model is unavailable
			}
		}
		markdown = joinPages(pages);
		if (!markdown.trim()) {
			throw new Error("No extractable text found. Configure a Vision model to OCR scanned PDFs.");
		}
		const remainingSkipped = pages.filter((p) => p.kind === "image-only").length;
		const parts: string[] = [];
		if (ocrPages > 0) parts.push(`OCR transcribed ${ocrPages} scanned page(s).`);
		if (remainingSkipped > 0) parts.push(`Skipped ${remainingSkipped} image-only page(s).`);
		if (parts.length > 0) notice = parts.join(" ");
	}

	const topics = extractTopicsFromMarkdown(markdown);
	return courseStore.saveHandout({
		courseId,
		fileName,
		kind,
		markdown,
		pageCount,
		ocrPages,
		topics,
		notice,
	});
}

export function getCourseOpeningPrompt(
	courseId: string,
	kind: "teach" | "practice",
	focusTopic?: string,
): { course: CourseRecord; prompt: string } | null {
	const state = courseStore.getState();
	const course = state.courses.find((c) => c.id === courseId);
	if (!course) return null;
	const handouts = state.handouts.filter((h) => h.courseId === courseId);
	return {
		course,
		prompt: buildCourseOpeningPrompt(course, handouts, kind, focusTopic),
	};
}
