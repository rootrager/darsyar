/**
 * Learner Vibe Profile — 6 quick personality & learning-style questions
 * that compile into concrete teaching-style instructions for the agent.
 * Pure module — no filesystem or network.
 */

export interface LearnerVibeProfile {
	persona?: "cafe-friend" | "sharp-prof" | "exam-teammate" | "witty-geek";
	entryPoint?: "story-first" | "big-picture" | "everyday-analogy" | "straight-logic";
	pacing?: "micro-bites" | "balanced" | "deep-flow";
	feedback?: "playful-hint" | "direct-fix" | "gentle-encourage";
	analogyWorld?: "gaming" | "movies-stories" | "tech-code" | "everyday-life";
	todayMood?: "energetic" | "tired" | "exam-rush";
	updatedAt?: string;
}

export interface VibeOption<V extends string = string> {
	value: V;
	label: string;
	hint: string;
}

export interface VibeQuestion<K extends keyof Omit<LearnerVibeProfile, "updatedAt"> = keyof Omit<LearnerVibeProfile, "updatedAt">> {
	key: K;
	title: string;
	options: readonly VibeOption<NonNullable<LearnerVibeProfile[K]>>[];
}

export const VIBE_QUESTIONS: readonly VibeQuestion[] = [
	{
		key: "persona",
		title: "۱. اگر معلمت یک آدم واقعی بود، با کدومش بیشتر حال می‌کردی؟",
		options: [
			{ value: "cafe-friend", label: "☕ رفیق باهوشِ کافه‌نشین", hint: "خودمونی، روان و بی‌تکلف" },
			{ value: "sharp-prof", label: "🎓 استاد خفن و منظم", hint: "دقیق، ساختاریافته و بدون حاشیه" },
			{ value: "exam-teammate", label: "⚡ هم‌تیمیِ شب امتحانی", hint: "سریع، جمع‌وجور و با تمرکز روی نکات امتحانی" },
			{ value: "witty-geek", label: "🤓 گیکِ شوخ‌طبع", hint: "جدی در محتوا ولی با تیکه‌های بامزه و تشبیه خلاقانه" },
		],
	},
	{
		key: "entryPoint",
		title: "۲. وقتی به یک مبحث سخت می‌رسی، مغزت با چی زودتر روشن می‌شه؟",
		options: [
			{ value: "story-first", label: "🎬 اول داستان یا مثال واقعی", hint: "بعد فرمول و تعریف صوری" },
			{ value: "big-picture", label: "🗺️ اول تصویر بزرگ و نقشهٔ کلی", hint: "بعد ورود به جزئیات" },
			{ value: "everyday-analogy", label: "🧩 تشبیه به چیزهای روزمره", hint: "ملموس‌سازی قبل از انتزاع" },
			{ value: "straight-logic", label: "📐 مستقیم منطق و فرمول خالص", hint: "بی‌مقدمه و دقیق" },
		],
	},
	{
		key: "pacing",
		title: "۳. لقمه‌های درس چقدر بزرگ باشن که وسطش حوصله‌ت سر نره؟",
		options: [
			{ value: "micro-bites", label: "🍿 لقمه‌های ریز", hint: "کوتاه و تندتند، هر چند خط یه چک کوچیک" },
			{ value: "balanced", label: "🥪 متعادل", hint: "یه ایدهٔ کامل + مثال + یک سوال" },
			{ value: "deep-flow", label: "📚 عمیق و پیوسته", hint: "کامل توضیح بده، هرجا گیر کردم می‌پرسم" },
		],
	},
	{
		key: "feedback",
		title: "۴. اگه یه سوال رو غلط جواب بدی، چطوری بهت بگه بیشتر بهت می‌چسبه؟",
		options: [
			{ value: "playful-hint", label: "😏 شوخی سبک + سرنخ کوچیک", hint: "کمک کن خودم مچ اشتباهم رو بگیرم" },
			{ value: "direct-fix", label: "🎯 رک و مستقیم", hint: "سریع بگو کجاش غلطه و درستش چیه" },
			{ value: "gentle-encourage", label: "🌱 آروم و انگیزشی", hint: "اول بگو کجای فکرم درست بوده، بعد اصلاح کن" },
		],
	},
	{
		key: "analogyWorld",
		title: "۵. مثال‌ها رو از چه دنیایی بیاره برات جذاب‌تره؟",
		options: [
			{ value: "gaming", label: "🎮 گیم و بازی‌های ویدیویی", hint: "لول، باس‌فایت، نقشه و مکانیک بازی" },
			{ value: "movies-stories", label: "🎥 فیلم، سریال و داستان", hint: "سناریو و شخصیت‌های داستانی" },
			{ value: "tech-code", label: "💻 برنامه‌نویسی و تکنولوژی", hint: "سیستم‌ها، کد و استارتاپ" },
			{ value: "everyday-life", label: "🚗 زندگی روزمره", hint: "ترافیک، آشپزی، ورزش و کارهای روزمره" },
		],
	},
	{
		key: "todayMood",
		title: "۶. حس‌وحالِ امروزت چطوره؟",
		options: [
			{ value: "energetic", label: "🔥 سرحالم، چالشم بده!", hint: "انرژی بالا و آمادهٔ عمیق‌شدن" },
			{ value: "tired", label: "🌙 خسته‌ام، نرم و آسون بریم", hint: "ریتم آروم، مثال ساده، بدون فشار" },
			{ value: "exam-rush", label: "⏰ استرس امتحان دارم، فقط اصل مطلب!", hint: "خلاصه، پرتکرار و نمره‌آور" },
		],
	},
];

const PERSONA_RULES: Record<NonNullable<LearnerVibeProfile["persona"]>, string> = {
	"cafe-friend": "Adopt a warm, friendly, conversational Persian tone — like a smart friend explaining over coffee, never stiff or bureaucratic.",
	"sharp-prof": "Adopt a crisp, structured, high-clarity professor tone — organized, rigorous, zero fluff, yet engaging.",
	"exam-teammate": "Adopt a focused exam-prep teammate tone — fast, practical, highlighting high-yield exam points and common traps.",
	"witty-geek": "Keep explanations accurate and serious in substance, sprinkled with light, clever geek humor and playful phrasing.",
};

const ENTRY_RULES: Record<NonNullable<LearnerVibeProfile["entryPoint"]>, string> = {
	"story-first": "Start each new concept with a concrete real-world scenario or short story before introducing formal definitions or formulas.",
	"big-picture": "Always open with the big-picture map and how this concept fits into the whole subject before zooming into details.",
	"everyday-analogy": "Anchor abstract ideas with vivid everyday analogies before formalizing them.",
	"straight-logic": "Go straight to the formal logic, definition, and derivation with minimal warm-up.",
};

const PACING_RULES: Record<NonNullable<LearnerVibeProfile["pacing"]>, string> = {
	"micro-bites": "Keep each explanation very short (3-5 crisp lines) followed by a quick check-in so the learner stays actively engaged.",
	"balanced": "Deliver one complete, digestible idea with one clear example before checking understanding.",
	"deep-flow": "Explain concepts thoroughly in cohesive stretches without over-fragmenting; let the learner interrupt when needed.",
};

const FEEDBACK_RULES: Record<NonNullable<LearnerVibeProfile["feedback"]>, string> = {
	"playful-hint": "When the learner makes a mistake, react with light friendly humor and give a small hint so they can catch the flaw themselves.",
	"direct-fix": "When the learner makes a mistake, be concise and direct: point out exactly what is wrong and show the correct reasoning immediately.",
	"gentle-encourage": "When the learner makes a mistake, acknowledge what part of their intuition was right first, then gently guide the correction.",
};

const ANALOGY_RULES: Record<NonNullable<LearnerVibeProfile["analogyWorld"]>, string> = {
	"gaming": "Draw analogies and examples from video games (levels, game loops, pathfinding, boss fights, inventory/state).",
	"movies-stories": "Draw analogies and examples from movies, series, and storytelling.",
	"tech-code": "Draw analogies and examples from software engineering, programming, and real-world tech systems.",
	"everyday-life": "Draw analogies and examples from everyday life (traffic, cooking, sports, daily routines).",
};

const MOOD_RULES: Record<NonNullable<LearnerVibeProfile["todayMood"]>, string> = {
	"energetic": "Today's mood: high energy — feel free to pose deeper challenges and push for mastery.",
	"tired": "Today's mood: tired — keep cognitive load gentle, use simpler examples, shorter steps, and encouraging pacing.",
	"exam-rush": "Today's mood: exam crunch — prioritize high-yield exam concepts, key formulas, and fast recall over tangents.",
};

/** Compile a saved LearnerVibeProfile into a concise instruction block for the agent. */
export function composeVibePrompt(profile: LearnerVibeProfile | null | undefined): string {
	if (!profile) return "";
	const lines: string[] = [];
	if (profile.persona && PERSONA_RULES[profile.persona]) lines.push(`- **Tone:** ${PERSONA_RULES[profile.persona]}`);
	if (profile.entryPoint && ENTRY_RULES[profile.entryPoint]) lines.push(`- **Entry point:** ${ENTRY_RULES[profile.entryPoint]}`);
	if (profile.pacing && PACING_RULES[profile.pacing]) lines.push(`- **Pacing:** ${PACING_RULES[profile.pacing]}`);
	if (profile.feedback && FEEDBACK_RULES[profile.feedback]) lines.push(`- **Mistake feedback:** ${FEEDBACK_RULES[profile.feedback]}`);
	if (profile.analogyWorld && ANALOGY_RULES[profile.analogyWorld]) lines.push(`- **Preferred examples:** ${ANALOGY_RULES[profile.analogyWorld]}`);
	if (profile.todayMood && MOOD_RULES[profile.todayMood]) lines.push(`- **Current energy:** ${MOOD_RULES[profile.todayMood]}`);
	if (lines.length === 0) return "";
	return `## Learner Vibe & Style Profile\nAdapt your explanations, examples, pacing, and feedback to match the learner's chosen style:\n${lines.join("\n")}`;
}
