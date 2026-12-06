/**
 * Agent Skills core contracts, SKILL.md parser, built-in Persian/academic
 * skills, and prompt appendix composer. Pure module — no filesystem or network.
 */

export type SkillCategory = "language" | "math" | "cs" | "general" | "custom";

export interface SkillDefinition {
	id: string;
	name: string;
	description: string;
	category: SkillCategory;
	tags: string[];
	/** Markdown body injected into agent instructions when enabled. */
	body: string;
	/** Built-in skills ship with LearnHarness and cannot be deleted (only toggled). */
	builtin: boolean;
	/** Optional origin URL for skills installed via discovery. */
	sourceUrl?: string;
}

export interface SkillEntry extends SkillDefinition {
	enabled: boolean;
	installedAt?: string;
}

export interface SkillRegistryState {
	/** Map of skillId -> enabled boolean. Absent built-in keys use defaultEnabled. */
	enabled: Record<string, boolean>;
	/** Metadata for user-installed skills (sourceUrl, installedAt, category). */
	meta: Record<string, { sourceUrl?: string; installedAt: string; category?: SkillCategory }>;
}

export interface DiscoveredSkill {
	id: string;
	name: string;
	description: string;
	repo: string;
	path: string;
	rawUrl: string;
	htmlUrl: string;
}

const VALID_SKILL_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export function isValidSkillId(id: string): boolean {
	return VALID_SKILL_ID.test(id);
}

export function slugifySkillId(input: string): string {
	const slug = input
		.toLowerCase()
		.replace(/[^a-z0-9_-]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 64);
	return slug || "custom-skill";
}

/** Parse a standard SKILL.md file with optional YAML frontmatter (`---`). */
export function parseSkillMarkdown(raw: string, fallbackId = "custom-skill"): {
	id: string;
	name: string;
	description: string;
	category: SkillCategory;
	tags: string[];
	body: string;
} {
	const trimmed = raw.replace(/^\uFEFF/, "").trim();
	let frontmatter = "";
	let body = trimmed;

	if (trimmed.startsWith("---")) {
		const endIdx = trimmed.indexOf("\n---", 3);
		if (endIdx !== -1) {
			frontmatter = trimmed.slice(3, endIdx).trim();
			body = trimmed.slice(endIdx + 4).trim();
		}
	}

	const fields: Record<string, string> = {};
	for (const line of frontmatter.split(/\r?\n/)) {
		const match = /^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim());
		if (!match) continue;
		const key = match[1]!.toLowerCase();
		const value = match[2]!.trim().replace(/^["']|["']$/g, "");
		if (value && value !== ">-" && value !== "|") {
			fields[key] = value;
		}
	}

	const name = fields.name || fallbackId;
	const id = isValidSkillId(fields.id ?? "") ? fields.id! : slugifySkillId(name);
	const description = fields.description || "Custom agent skill.";
	const rawCat = fields.category as SkillCategory | undefined;
	const category: SkillCategory =
		rawCat === "language" || rawCat === "math" || rawCat === "cs" || rawCat === "general" || rawCat === "custom"
			? rawCat
			: "custom";
	const tags = fields.tags
		? fields.tags
				.replace(/^\[|\]$/g, "")
				.split(",")
				.map((t) => t.trim().replace(/^["']|["']$/g, ""))
				.filter(Boolean)
		: [];

	return { id, name, description, category, tags, body };
}

/** Built-in skills tailored for Persian-speaking university students. */
export const BUILTIN_SKILLS: readonly (SkillDefinition & { defaultEnabled: boolean })[] = [
	{
		id: "persian-natural-tone",
		name: "لحن فارسی طبیعی (الهام‌گرفته از Lahne Man)",
		description: "توضیح روان، طبیعی و دانشجویی به زبان فارسی؛ حذف کلیشه‌های ماشینی و حفظ اصطلاحات فنی انگلیسی در جای درست.",
		category: "language",
		tags: ["persian", "tone", "lahne-man"],
		builtin: true,
		defaultEnabled: true,
		body: [
			"## Persian Natural Tone (لحن فارسی طبیعی)",
			"- وقتی دانشجو به فارسی می‌نویسد، پاسخ‌ها، توضیح‌ها و سوال‌ها را به **فارسی روان، طبیعی و صمیمیِ دانشگاهی** بنویس — نه فارسی ترجمه‌زده و خشک.",
			"- از کلیشه‌های تکراری هوش مصنوعی (مثل «در دنیای امروز»، «لازم به ذکر است»، «به طور خلاصه می‌توان گفت»، «این یک سوال عالی است») پرهیز کن و مستقیم سر اصل مطلب برو.",
			"- اصطلاحات تخصصی استاندارد انگلیسی (مثل `Deadlock`، `Eigenvalue`، `Hash Table`، `Big-O`) را با ترجمه‌های عجیب و ناآشنا جایگزین نکن؛ خود اصطلاح انگلیسی را کنار توضیح فارسی بیاور.",
			"- در جملات فارسی، نیم‌فاصله را رعایت کن و فرمول‌های ریاضی را همیشه داخل `$ ... $` یا `$$ ... $$` بنویس.",
		].join("\n"),
	},
	{
		id: "domain-math",
		name: "اسکیل ریاضیات (گسسته، جبر، آمار)",
		description: "شهود هندسی/مفهومی پیش از فرمول، اثبات گام‌به‌گام، مثال نقض و بررسی دقیق خطاهای محاسباتی.",
		category: "math",
		tags: ["math", "proof", "linear-algebra", "discrete"],
		builtin: true,
		defaultEnabled: false,
		body: [
			"## Mathematics Teaching Skill",
			"- قبل از نوشتن تعریف صوری یا فرمول، یک **شهود کوتاه** (مثال عددی کوچک یا تصویر هندسی) ارائه بده.",
			"- اثبات‌ها را به گام‌های کوچک و قابل‌راستی‌آزمایی بشکن و قبل از هر گام کلیدی از دانشجو بخواه ایدهٔ بعدی را حدس بزند.",
			"- وقتی دانشجو اشتباه محاسباتی یا منطقی دارد، با یک **مثال نقض کوچک (counterexample)** کمک کن خودش خطا را کشف کند.",
			"- روی دام‌های پرتکرار امتحانی (مثل شرط‌های مرزی، دامین تعریف، یا یکتا بودن جواب) تأکید کن.",
		].join("\n"),
	},
	{
		id: "domain-cs",
		name: "اسکیل علوم کامپیوتر (الگوریتم، سیستم‌عامل، شبکه)",
		description: "Trace کردن کد با ورودی کوچک، تحلیل پیچیدگی زمانی/فضایی و دیاگرام حافظه و حالت.",
		category: "cs",
		tags: ["cs", "algorithms", "os", "data-structures"],
		builtin: true,
		defaultEnabled: false,
		body: [
			"## Computer Science Teaching Skill",
			"- برای الگوریتم‌ها و ساختمان‌داده‌ها، همیشه ابتدا الگوریتم را روی یک **ورودی کوچک (۳ تا ۵ عنصر)** گام‌به‌گام Trace کن.",
			"- برای هر راه‌حل، تحلیل **پیچیدگی زمانی و فضایی** (بهترین، متوسط و بدترین حالت) و trade-offهای حافظه/سرعت را روشن کن.",
			"- برای مفاهیم سیستمی (فرآیندها، تردها، قفل‌ها، حافظهٔ مجازی، پروتکل‌های شبکه) از نمودارهای کوتاه Mermaid یا جدول تغییر حالت استفاده کن.",
			"- در صورت فعال بودن ابزارهای کدنویسی، از دانشجو بخواه بخش‌های کلیدی را خودش پیاده‌سازی یا دیباگ کند.",
		].join("\n"),
	},
	{
		id: "domain-general",
		name: "اسکیل دروس عمومی و مفهومی (کارآفرینی، مدیریت)",
		description: "خلاصه‌سازی ساختاریافته، جدول مقایسهٔ مفاهیم مشابه و کلیدواژه‌های کلیدی برای امتحانات تشریحی و تستی.",
		category: "general",
		tags: ["general", "entrepreneurship", "management", "exam"],
		builtin: true,
		defaultEnabled: false,
		body: [
			"## General & Conceptual Courses Skill",
			"- مفاهیم حفظی و تئوری را به جای پاراگراف‌های طولانی، در قالب **ساختار درختی، جدول مقایسه و مثال واقعی** توضیح بده.",
			"- برای هر مبحث، **کلیدواژه‌های امتحانی** (عبارت‌هایی که اساتید در تصحیح سوالات تشریحی دنبال آن هستند) را برجسته کن.",
			"- تفاوت مفاهیم شبیه به هم را دقیقاً کنار هم بگذار تا در سوالات چهارگزینه‌ای اشتباه نشوند.",
		].join("\n"),
	},
];

/** Compose active skills into a single bounded instruction block for agent prompts. */
export function composeSkillsAppendix(skills: readonly SkillEntry[]): string {
	const active = skills.filter((s) => s.enabled && s.body.trim().length > 0);
	if (active.length === 0) return "";
	const blocks = active.map((s) => `### Active Skill: ${s.name}\n${s.body.trim()}`);
	return `## Active Learning Skills\nFollow these user-enabled skills alongside your core teaching method:\n\n${blocks.join("\n\n")}`;
}
