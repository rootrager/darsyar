/**
 * Courses & Handout Hub core contracts, syllabus progress, Mistake Log,
 * and specialized Exam Mode / Cheat-Sheet prompt builders.
 * Pure module — no filesystem or network.
 */

export interface TermRecord {
	id: string;
	name: string;
	createdAt: string;
}

export interface MistakeRecord {
	id: string;
	courseId: string;
	topic: string;
	note: string;
	resolved: boolean;
	createdAt: string;
}

export interface CourseRecord {
	id: string;
	termId: string;
	name: string;
	/** Optional Jalali (YYYY/MM/DD) or ISO date string for exam countdown. */
	examDate?: string;
	/** Attached skill IDs (from src/core/skills.ts) automatically injected into this course's sessions. */
	skillIds: string[];
	/** Syllabus topic names marked as mastered by the learner. */
	masteredTopics?: string[];
	createdAt: string;
	updatedAt: string;
}

export type HandoutKind = "handout" | "past-paper";

export interface HandoutRecord {
	id: string;
	courseId: string;
	fileName: string;
	/** Distinguishes regular lecture handouts from past exam papers. */
	kind?: HandoutKind;
	/** Absolute path to the extracted Markdown file on disk (readable by agent tools). */
	contentPath: string;
	pageCount: number;
	ocrPages: number;
	status: "ready" | "error";
	topics: string[];
	notice?: string;
	error?: string;
	uploadedAt: string;
}

export interface CoursesState {
	terms: TermRecord[];
	courses: CourseRecord[];
	handouts: HandoutRecord[];
	mistakes?: MistakeRecord[];
}

/** Extract clean, deduplicated section/chapter headings from converted Markdown. */
export function extractTopicsFromMarkdown(markdown: string, limit = 24): string[] {
	const topics: string[] = [];
	const seen = new Set<string>();
	for (const rawLine of markdown.split(/\r?\n/)) {
		const line = rawLine.trim();
		const heading = /^#{1,3}\s+(.+)$/.exec(line);
		if (!heading) continue;
		const title = heading[1]!.replace(/\s+/g, " ").trim();
		if (title.length < 3 || title.length > 100) continue;
		if (/^(page|صفحه)\s*\d+$/i.test(title)) continue;
		const key = title.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		topics.push(title);
		if (topics.length >= limit) break;
	}
	return topics;
}

/** Compute syllabus coverage stats for a course from its handouts' extracted topics. */
export function courseCoverageStats(
	course: CourseRecord,
	handouts: readonly HandoutRecord[],
): { totalTopics: number; masteredCount: number; percent: number } {
	const unique = new Set<string>();
	for (const h of handouts) {
		if (h.courseId !== course.id || h.status !== "ready") continue;
		for (const t of h.topics) unique.add(t);
	}
	const masteredSet = new Set(course.masteredTopics ?? []);
	let masteredCount = 0;
	for (const t of unique) {
		if (masteredSet.has(t)) masteredCount++;
	}
	const totalTopics = unique.size;
	const percent = totalTopics === 0 ? 0 : Math.round((masteredCount / totalTopics) * 100);
	return { totalTopics, masteredCount, percent };
}

function formatHandoutsSection(handouts: readonly HandoutRecord[]): string[] {
	const ready = handouts.filter((h) => h.status === "ready");
	if (ready.length === 0) return [];
	const lines = [
		"",
		"منابع تحلیل‌شدهٔ این درس (با ابزار `read` و `grep` دقیقاً متن و شماره صفحه را بخوان و ارجاع بده):",
	];
	for (const h of ready) {
		const tag = h.kind === "past-paper" ? "[نمونه‌سوال]" : "[جزوه]";
		const topicPreview = h.topics.length > 0 ? ` — سرفصل‌ها: ${h.topics.slice(0, 6).join("، ")}` : "";
		lines.push(`- ${tag} ${h.fileName} (${h.pageCount} صفحه) → \`${h.contentPath}\`${topicPreview}`);
	}
	return lines;
}

/** Build an opening study prompt scoped to a specific course and its analyzed handouts. */
export function buildCourseOpeningPrompt(
	course: CourseRecord,
	handouts: readonly HandoutRecord[],
	kind: "teach" | "practice",
	focusTopic?: string,
): string {
	const lines: string[] = [
		kind === "practice"
			? `می‌خواهم روی درس «${course.name}» تمرین امتحانی حل کنم.`
			: `می‌خواهم درس «${course.name}» را بر اساس جزوه‌هایم یاد بگیرم.`,
	];
	if (focusTopic?.trim()) {
		lines.push(`مبحث مورد نظر: ${focusTopic.trim()}`);
	}
	if (course.examDate) {
		lines.push(`تاریخ امتحان: ${course.examDate}`);
	}
	lines.push(...formatHandoutsSection(handouts));
	return lines.join("\n");
}

/** Build a structured Exam Mode prompt combining handouts, past papers, and unresolved mistakes. */
export function buildExamModePrompt(
	course: CourseRecord,
	handouts: readonly HandoutRecord[],
	mistakes: readonly MistakeRecord[] = [],
): string {
	const openMistakes = mistakes.filter((m) => m.courseId === course.id && !m.resolved);
	const lines: string[] = [
		`حالت **آزمون شبیه‌سازی امتحانی** برای درس «${course.name}» را شروع کن:`,
		"- ابتدا اگر فایل `[نمونه‌سوال]` در منابع هست، آن را تحلیل کن و مباحث پرتکرار و پربارم را شناسایی کن.",
		"- یک آزمون استاندارد (ترکیبی از سوالات مفهومی، تستی و تشریحی/مسئله) طراحی کن و یکی‌یکی بپرس.",
		"- هر پاسخ من را دقیق تصحیح کن، نمره و دلیل خطا را بگو و در پایان لیست نقاط ضعفم را خلاصه کن.",
	];
	if (openMistakes.length > 0) {
		lines.push("", "اشتباهات قبلی من که باید حتماً در آزمون دوباره سنجیده شوند:");
		for (const m of openMistakes.slice(0, 8)) {
			lines.push(`- (${m.topic}): ${m.note}`);
		}
	}
	lines.push(...formatHandoutsSection(handouts));
	return lines.join("\n");
}

/** Build a Night-Before Cheat-Sheet & Formula Sheet prompt for a course. */
export function buildCheatSheetPrompt(
	course: CourseRecord,
	handouts: readonly HandoutRecord[],
	mistakes: readonly MistakeRecord[] = [],
): string {
	const openMistakes = mistakes.filter((m) => m.courseId === course.id && !m.resolved);
	const lines: string[] = [
		`یک **ورق مرور شب امتحان (Cheat-Sheet & Formula Sheet)** فشرده، منظم و نمره‌آور برای درس «${course.name}» بساز:`,
		"- تمام فرمول‌های کلیدی (با LaTeX تمیز)، تعاریف مهم، جدول مقایسهٔ مفاهیم مشابه و دام‌های پرتکرار امتحانی را جمع‌بندی کن.",
		"- ساختار را دسته‌بندی‌شده و سریع‌خوان (مناسب مرور ۳۰ دقیقه‌ای شب امتحان) بنویس.",
	];
	if (openMistakes.length > 0) {
		lines.push("", "بخش ویژه برای رفع این اشتباهات ثبت‌شدهٔ من اضافه کن:");
		for (const m of openMistakes.slice(0, 10)) {
			lines.push(`- (${m.topic}): ${m.note}`);
		}
	}
	lines.push(...formatHandoutsSection(handouts));
	return lines.join("\n");
}

/** Compose a concise course-specific mistake-awareness appendix for agent system instructions. */
export function composeCourseMistakesAppendix(
	course: CourseRecord | undefined,
	mistakes: readonly MistakeRecord[],
): string {
	if (!course) return "";
	const open = mistakes.filter((m) => m.courseId === course.id && !m.resolved);
	if (open.length === 0) return "";
	const items = open.slice(0, 8).map((m) => `- **${m.topic}**: ${m.note}`);
	return `## Learner's Mistake Log for "${course.name}"\nPay extra attention to reinforcing and testing these previously logged weak spots:\n${items.join("\n")}`;
}
