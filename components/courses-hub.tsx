"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
	AlertTriangleIcon,
	BookOpenIcon,
	CalendarIcon,
	CheckCircle2Icon,
	ClipboardListIcon,
	DumbbellIcon,
	FileTextIcon,
	FolderPlusIcon,
	GraduationCapIcon,
	PlusIcon,
	ScrollTextIcon,
	SparklesIcon,
	Trash2Icon,
	UploadIcon,
} from "lucide-react";
import {
	buildCheatSheetPrompt,
	buildCourseOpeningPrompt,
	buildExamModePrompt,
	courseCoverageStats,
	daysUntilExam,
	displayExamDate,
	formatJalaliNumeric,
	formatPersianDate,
	toAsciiDigits,
	toPersianDigits,
	type CourseRecord,
	type CoursesState,
	type HandoutKind,
	type HandoutRecord,
	type MistakeRecord,
	type SkillEntry,
} from "@/src/core";
import { stashOpeningPrompt } from "@/components/opening-prompt";

export function CoursesHub() {
	const router = useRouter();
	const [state, setState] = useState<CoursesState>({ terms: [], courses: [], handouts: [], mistakes: [] });
	const [skills, setSkills] = useState<SkillEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
	const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

	// Forms
	const [newTermName, setNewTermName] = useState("");
	const [newCourseName, setNewCourseName] = useState("");
	const [newCourseExam, setNewCourseExam] = useState("");
	const [uploadKind, setUploadKind] = useState<HandoutKind>("handout");
	const [uploading, setUploading] = useState(false);
	const [starting, setStarting] = useState(false);
	const [selfStudyFromZero, setSelfStudyFromZero] = useState(true);
	const [mistakeTopic, setMistakeTopic] = useState("");
	const [mistakeNote, setMistakeNote] = useState("");
	const fileInputRef = useRef<HTMLInputElement>(null);

	const load = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const [coursesRes, skillsRes] = await Promise.all([fetch("/api/courses"), fetch("/api/skills")]);
			const data = (await coursesRes.json()) as CoursesState;
			setState(data);
			setSelectedTermId((prev) => prev ?? data.terms[0]?.id ?? null);
			if (skillsRes.ok) {
				const sData = (await skillsRes.json()) as { skills?: SkillEntry[] };
				setSkills(sData.skills ?? []);
			}
		} catch (e) {
			setError(e instanceof Error ? e.message : "Failed to load courses");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	const activeTerm = state.terms.find((t) => t.id === selectedTermId) ?? state.terms[0] ?? null;
	const termCourses = activeTerm ? state.courses.filter((c) => c.termId === activeTerm.id) : [];
	const activeCourse: CourseRecord | null =
		termCourses.find((c) => c.id === selectedCourseId) ?? termCourses[0] ?? null;
	const courseHandouts: HandoutRecord[] = activeCourse
		? state.handouts.filter((h) => h.courseId === activeCourse.id)
		: [];
	const courseMistakes: MistakeRecord[] = activeCourse
		? (state.mistakes ?? []).filter((m) => m.courseId === activeCourse.id)
		: [];
	const coverage = activeCourse ? courseCoverageStats(activeCourse, courseHandouts) : { totalTopics: 0, masteredCount: 0, percent: 0 };
	const masteredSet = new Set(activeCourse?.masteredTopics ?? []);

	const addTerm = async () => {
		if (!newTermName.trim()) return;
		setError(null);
		const res = await fetch("/api/courses", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action: "create-term", name: newTermName.trim() }),
		});
		const data = (await res.json()) as { term?: { id: string }; error?: string };
		if (!res.ok) {
			setError(data.error ?? "Failed to create term");
			return;
		}
		setNewTermName("");
		await load();
		if (data.term?.id) setSelectedTermId(data.term.id);
	};

	const addCourse = async () => {
		if (!activeTerm || !newCourseName.trim()) return;
		setError(null);
		const res = await fetch("/api/courses", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				action: "create-course",
				termId: activeTerm.id,
				name: newCourseName.trim(),
				examDate: newCourseExam || undefined,
			}),
		});
		const data = (await res.json()) as { course?: { id: string }; error?: string };
		if (!res.ok) {
			setError(data.error ?? "Failed to create course");
			return;
		}
		setNewCourseName("");
		setNewCourseExam("");
		await load();
		if (data.course?.id) setSelectedCourseId(data.course.id);
	};

	const uploadFiles = async (files: FileList | null) => {
		if (!activeCourse || !files || files.length === 0) return;
		setUploading(true);
		setError(null);
		try {
			for (const file of Array.from(files)) {
				const form = new FormData();
				form.append("file", file);
				form.append("kind", uploadKind);
				const res = await fetch(`/api/courses/${activeCourse.id}/handouts`, {
					method: "POST",
					body: form,
				});
				const data = (await res.json()) as { error?: string };
				if (!res.ok) throw new Error(`${file.name}: ${data.error ?? "Upload failed"}`);
			}
			await load();
		} catch (e) {
			setError(e instanceof Error ? e.message : "Upload failed");
		} finally {
			setUploading(false);
			if (fileInputRef.current) fileInputRef.current.value = "";
		}
	};

	const toggleCourseSkill = async (skillId: string) => {
		if (!activeCourse) return;
		const current = new Set(activeCourse.skillIds ?? []);
		if (current.has(skillId)) current.delete(skillId);
		else current.add(skillId);
		const skillIds = [...current];
		setState((prev) => ({
			...prev,
			courses: prev.courses.map((c) => (c.id === activeCourse.id ? { ...c, skillIds } : c)),
		}));
		await fetch("/api/courses", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ courseId: activeCourse.id, skillIds }),
		});
	};

	const toggleTopicMastered = async (topic: string) => {
		if (!activeCourse) return;
		const res = await fetch("/api/courses", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action: "toggle-topic", courseId: activeCourse.id, topic }),
		});
		if (res.ok) await load();
	};

	const addMistake = async () => {
		if (!activeCourse || !mistakeNote.trim()) return;
		const res = await fetch("/api/courses", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				action: "add-mistake",
				courseId: activeCourse.id,
				topic: mistakeTopic.trim(),
				note: mistakeNote.trim(),
			}),
		});
		if (res.ok) {
			setMistakeTopic("");
			setMistakeNote("");
			await load();
		}
	};

	const toggleMistake = async (mistakeId: string) => {
		const res = await fetch("/api/courses", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action: "toggle-mistake", mistakeId }),
		});
		if (res.ok) await load();
	};

	const removeMistake = async (mistakeId: string) => {
		const res = await fetch(`/api/courses?mistakeId=${encodeURIComponent(mistakeId)}`, { method: "DELETE" });
		if (res.ok) await load();
	};

	const removeHandout = async (handoutId: string) => {
		const res = await fetch(`/api/courses?handoutId=${encodeURIComponent(handoutId)}`, { method: "DELETE" });
		if (res.ok) await load();
	};

	const removeCourse = async (courseId: string) => {
		const res = await fetch(`/api/courses?courseId=${encodeURIComponent(courseId)}`, { method: "DELETE" });
		if (res.ok) {
			if (selectedCourseId === courseId) setSelectedCourseId(null);
			await load();
		}
	};

	const launchSession = async (opts: {
		kind: "teach" | "practice";
		title: string;
		prompt: string;
		skipProbe?: boolean;
	}) => {
		if (!activeCourse || starting) return;
		setStarting(true);
		setError(null);
		try {
			const res = await fetch("/api/chats", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					kind: opts.kind,
					title: opts.title,
					courseId: activeCourse.id,
					...(opts.kind === "teach" && opts.skipProbe ? { skipProbe: true } : {}),
				}),
			});
			const data = (await res.json()) as { id?: string; error?: string };
			if (!res.ok || !data.id) throw new Error(data.error ?? "Failed to create session");
			stashOpeningPrompt(data.id, opts.prompt);
			router.push(`/chat/${data.id}`);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Failed to start session");
			setStarting(false);
		}
	};

	const startSession = (kind: "teach" | "practice", focusTopic?: string) => {
		if (!activeCourse) return;
		const prompt = buildCourseOpeningPrompt(activeCourse, courseHandouts, kind, focusTopic);
		const title = focusTopic ? `${activeCourse.name} — ${focusTopic}` : activeCourse.name;
		void launchSession({ kind, title, prompt, skipProbe: kind === "teach" && selfStudyFromZero });
	};

	const startExamMode = () => {
		if (!activeCourse) return;
		const prompt = buildExamModePrompt(activeCourse, courseHandouts, courseMistakes);
		void launchSession({ kind: "practice", title: `${activeCourse.name} — آزمون شبیه‌سازی`, prompt });
	};

	const startCheatSheet = () => {
		if (!activeCourse) return;
		const prompt = buildCheatSheetPrompt(activeCourse, courseHandouts, courseMistakes);
		void launchSession({ kind: "teach", title: `${activeCourse.name} — ورق مرور شب امتحان`, prompt, skipProbe: true });
	};

	return (
		<div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-8">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h1 className="flex items-center gap-2 font-title text-2xl tracking-tight">
						<GraduationCapIcon className="size-6 text-muted-foreground" />
						Courses & Handouts
					</h1>
					<p dir="auto" className="mt-1 font-prose text-sm text-muted-foreground">
						جزوه‌ها و نمونه‌سوال‌های هر درس را دسته‌بندی کن؛ میزان تسلط، اشتباهات، اسکیل‌های تخصصی و آزمون شبیه‌سازی را یکجا مدیریت کن.
					</p>
				</div>
				<div dir="rtl" className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 font-prose text-xs text-muted-foreground">
					<CalendarIcon className="size-3.5" />
					<span>امروز: {formatPersianDate()}</span>
				</div>
			</div>

			{error && (
				<div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
					{error}
				</div>
			)}

			{/* Terms bar */}
			<div className="flex flex-wrap items-center gap-2">
				{state.terms.map((term) => (
					<button
						key={term.id}
						type="button"
						dir="auto"
						onClick={() => {
							setSelectedTermId(term.id);
							setSelectedCourseId(null);
						}}
						className={`rounded-lg border px-3 py-1.5 font-prose text-xs transition-colors ${
							activeTerm?.id === term.id
								? "border-primary bg-accent font-medium text-foreground"
								: "bg-card text-muted-foreground hover:bg-accent/50 hover:text-foreground"
						}`}
					>
						{term.name}
					</button>
				))}
				<div className="flex items-center gap-1.5">
					<input
						dir="auto"
						type="text"
						value={newTermName}
						onChange={(e) => setNewTermName(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") void addTerm();
						}}
						placeholder="ترم جدید (مثلاً پاییز ۱۴۰۵)"
						className="h-8 w-44 rounded-lg border bg-background px-2.5 text-xs outline-none focus:border-ring"
					/>
					<button
						type="button"
						onClick={() => void addTerm()}
						className="inline-flex h-8 items-center gap-1 rounded-lg border bg-card px-2.5 text-xs hover:bg-accent active:scale-[0.97]"
					>
						<FolderPlusIcon className="size-3.5" />
						Add Term
					</button>
				</div>
			</div>

			{loading ? (
				<div className="py-12 text-center text-xs text-muted-foreground">Loading courses…</div>
			) : !activeTerm ? (
				<div dir="auto" className="rounded-xl border border-dashed bg-card/50 p-8 text-center font-prose text-sm text-muted-foreground">
					ابتدا یک ترم بساز (مثلاً «پاییز ۱۴۰۵») تا بتوانی درس‌ها و جزوه‌هایت را اضافه کنی.
				</div>
			) : (
				<div className="grid grid-cols-1 gap-6 md:grid-cols-[260px_1fr]">
					{/* Left: Courses list */}
					<div className="flex flex-col gap-3">
						<div className="flex flex-col gap-2 rounded-xl border bg-card p-3">
							<div className="text-xs font-medium text-muted-foreground">Add Course</div>
							<input
								dir="auto"
								type="text"
								value={newCourseName}
								onChange={(e) => setNewCourseName(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") void addCourse();
								}}
								placeholder="نام درس (مثلاً هوش مصنوعی)"
								className="h-8 rounded-lg border bg-background px-2.5 text-xs outline-none focus:border-ring"
							/>
							<div className="flex items-center gap-1.5">
								<input
									dir="ltr"
									type="text"
									value={newCourseExam}
									onChange={(e) => setNewCourseExam(toAsciiDigits(e.target.value))}
									placeholder={`تاریخ امتحان (${formatJalaliNumeric()})`}
									title="تاریخ امتحان به شمسی (مثلاً 1405/10/15)"
									className="h-8 flex-1 rounded-lg border bg-background px-2 text-xs outline-none focus:border-ring"
								/>
								<button
									type="button"
									onClick={() => void addCourse()}
									className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground active:scale-[0.97]"
								>
									<PlusIcon className="size-3.5" />
									Add
								</button>
							</div>
						</div>

						<div className="flex flex-col gap-1.5">
							{termCourses.length === 0 ? (
								<div dir="auto" className="px-2 py-4 text-xs text-muted-foreground">
									هنوز درسی در این ترم ثبت نشده است.
								</div>
							) : (
								termCourses.map((course) => {
									const handoutsForCourse = state.handouts.filter((h) => h.courseId === course.id);
									const stats = courseCoverageStats(course, handoutsForCourse);
									const daysLeft = daysUntilExam(course.examDate);
									const isActive = activeCourse?.id === course.id;
									return (
										<div
											key={course.id}
											className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
												isActive ? "border-primary bg-accent" : "bg-card hover:bg-accent/50"
											}`}
										>
											<button
												type="button"
												dir="auto"
												onClick={() => setSelectedCourseId(course.id)}
												className="min-w-0 flex-1 text-start"
											>
												<div className="truncate font-prose text-sm font-medium">{course.name}</div>
												<div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
													<span>{handoutsForCourse.length} منابع</span>
													{stats.totalTopics > 0 && <span>· {toPersianDigits(stats.percent)}%</span>}
													{daysLeft !== null && daysLeft >= 0 && (
														<span className={daysLeft <= 5 ? "font-medium text-warning" : ""}>
															· {toPersianDigits(daysLeft)} روز تا امتحان
														</span>
													)}
												</div>
											</button>
											<button
												type="button"
												aria-label={`Delete ${course.name}`}
												onClick={() => void removeCourse(course.id)}
												className="rounded p-1 text-muted-foreground hover:bg-background hover:text-destructive"
											>
												<Trash2Icon className="size-3.5" />
											</button>
										</div>
									);
								})
							)}
						</div>
					</div>

					{/* Right: Selected course dashboard */}
					<div className="flex flex-col gap-4">
						{!activeCourse ? (
							<div dir="auto" className="rounded-xl border border-dashed bg-card/50 p-8 text-center font-prose text-sm text-muted-foreground">
								یک درس را از ستون کناری انتخاب یا اضافه کن.
							</div>
						) : (
							<>
								{/* Header & Action Buttons */}
								<div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
									<div className="flex flex-wrap items-start justify-between gap-3">
										<div dir="auto">
											<h2 className="font-prose text-lg font-semibold">{activeCourse.name}</h2>
											<div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
												<span>{toPersianDigits(courseHandouts.length)} منبع تحلیل‌شده</span>
												{activeCourse.examDate && (
													<span>· امتحان: {displayExamDate(activeCourse.examDate)}</span>
												)}
												{(() => {
													const d = daysUntilExam(activeCourse.examDate);
													if (d === null) return null;
													if (d < 0) return <span>· (برگزار شده)</span>;
													if (d === 0) return <span className="font-medium text-warning">· امتحان امروز است!</span>;
													return <span className="font-medium text-foreground">· {toPersianDigits(d)} روز مانده</span>;
												})()}
											</div>
										</div>
										<label dir="rtl" className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 font-prose text-xs text-muted-foreground hover:text-foreground">
											<input
												type="checkbox"
												checked={selfStudyFromZero}
												onChange={(e) => setSelfStudyFromZero(e.target.checked)}
												className="size-3.5 accent-primary"
											/>
											<span>شروع از صفر (بدون سنجش سطح)</span>
										</label>
									</div>

									{/* Progress bar */}
									{coverage.totalTopics > 0 && (
										<div dir="rtl" className="flex flex-col gap-1">
											<div className="flex items-center justify-between font-prose text-[11px] text-muted-foreground">
												<span>پوشش سرفصل‌های جزوه (روی هر سرفصل کلیک کن تا تسلطت ثبت شود)</span>
												<span>{toPersianDigits(coverage.masteredCount)} از {toPersianDigits(coverage.totalTopics)} ({toPersianDigits(coverage.percent)}%)</span>
											</div>
											<div className="h-1.5 w-full overflow-hidden rounded-full bg-background">
												<div
													className="h-full rounded-full bg-primary transition-all duration-300"
													style={{ width: `${coverage.percent}%` }}
												/>
											</div>
										</div>
									)}

									{/* Launch actions */}
									<div className="flex flex-wrap items-center gap-2 pt-1">
										<button
											type="button"
											disabled={starting}
											onClick={() => startSession("teach")}
											className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground active:scale-[0.97] disabled:opacity-50"
										>
											<BookOpenIcon className="size-3.5" />
											{selfStudyFromZero ? "Self-Study (From Zero)" : "Start Teaching"}
										</button>
										<button
											type="button"
											disabled={starting}
											onClick={() => startSession("practice")}
											className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent active:scale-[0.97] disabled:opacity-50"
										>
											<DumbbellIcon className="size-3.5" />
											Practice
										</button>
										<button
											type="button"
											disabled={starting}
											onClick={startExamMode}
											className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent active:scale-[0.97] disabled:opacity-50"
										>
											<ClipboardListIcon className="size-3.5" />
											Exam Mode (شبیه‌سازی)
										</button>
										<button
											type="button"
											disabled={starting}
											onClick={startCheatSheet}
											className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent active:scale-[0.97] disabled:opacity-50"
										>
											<ScrollTextIcon className="size-3.5" />
											Cheat-Sheet (ورق مرور)
										</button>
									</div>
								</div>

								{/* Per-course attached Skills */}
								{skills.length > 0 && (
									<div dir="rtl" className="flex flex-col gap-2 rounded-xl border bg-card p-3.5">
										<div className="flex items-center gap-1.5 font-prose text-xs font-medium text-muted-foreground">
											<SparklesIcon className="size-3.5" />
											<span>اسکیل‌های متصل به این درس (فقط در جلسات همین درس فعال می‌شوند):</span>
										</div>
										<div className="flex flex-wrap gap-1.5">
											{skills.map((s) => {
												const attached = (activeCourse.skillIds ?? []).includes(s.id);
												return (
													<button
														key={s.id}
														type="button"
														onClick={() => void toggleCourseSkill(s.id)}
														className={`rounded-lg border px-2.5 py-1 font-prose text-xs transition-colors active:scale-[0.97] ${
															attached
																? "border-primary bg-accent font-medium text-foreground"
																: "bg-background text-muted-foreground hover:text-foreground"
														}`}
													>
														{attached ? "✓ " : ""}{s.name}
													</button>
												);
											})}
										</div>
									</div>
								)}

								{/* Upload bar + Handouts & Past Papers */}
								<div className="flex flex-col gap-2.5">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div dir="rtl" className="font-prose text-xs font-medium text-muted-foreground">
											منابع درس (جزوه‌ها و نمونه‌سوال‌ها)
										</div>
										<div className="flex items-center gap-2">
											<div className="flex items-center rounded-lg border bg-card p-0.5 text-[11px]">
												<button
													type="button"
													onClick={() => setUploadKind("handout")}
													className={`rounded-md px-2 py-1 ${uploadKind === "handout" ? "bg-accent font-medium text-foreground" : "text-muted-foreground"}`}
												>
													جزوه
												</button>
												<button
													type="button"
													onClick={() => setUploadKind("past-paper")}
													className={`rounded-md px-2 py-1 ${uploadKind === "past-paper" ? "bg-accent font-medium text-foreground" : "text-muted-foreground"}`}
												>
													نمونه‌سوال
												</button>
											</div>
											<input
												ref={fileInputRef}
												type="file"
												multiple
												accept=".pdf,.md,.markdown,.txt"
												className="hidden"
												onChange={(e) => void uploadFiles(e.target.files)}
											/>
											<button
												type="button"
												disabled={uploading}
												onClick={() => fileInputRef.current?.click()}
												className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent active:scale-[0.97] disabled:opacity-50"
											>
												<UploadIcon className="size-3.5" />
												{uploading ? "Analyzing PDF…" : uploadKind === "past-paper" ? "Upload Past Paper" : "Upload Handouts"}
											</button>
										</div>
									</div>

									{courseHandouts.length === 0 ? (
										<div dir="auto" className="rounded-xl border border-dashed bg-card/40 p-6 text-center font-prose text-xs text-muted-foreground">
											هنوز جزوه یا نمونه‌سوالی آپلود نشده است.
										</div>
									) : (
										courseHandouts.map((h) => (
											<div key={h.id} className="flex flex-col gap-2 rounded-xl border bg-card p-4">
												<div className="flex items-start justify-between gap-3">
													<div dir="auto" className="min-w-0 flex-1">
														<div className="flex flex-wrap items-center gap-2">
															<FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
															<span className="truncate font-prose text-sm font-medium">{h.fileName}</span>
															<span className="shrink-0 rounded border px-1.5 py-0.5 text-[11px] text-muted-foreground">
																{h.kind === "past-paper" ? "نمونه‌سوال" : "جزوه"}
															</span>
															<span className="shrink-0 rounded bg-accent px-1.5 py-0.5 text-[11px] text-muted-foreground">
																{toPersianDigits(h.pageCount)} صفحه
															</span>
															{h.ocrPages > 0 && (
																<span className="shrink-0 rounded border px-1.5 py-0.5 text-[11px] text-muted-foreground">
																	{toPersianDigits(h.ocrPages)} OCR
																</span>
															)}
														</div>
														{h.notice && (
															<p className="mt-1 text-[11px] text-muted-foreground">{h.notice}</p>
														)}
													</div>
													<button
														type="button"
														aria-label={`Delete ${h.fileName}`}
														onClick={() => void removeHandout(h.id)}
														className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
													>
														<Trash2Icon className="size-3.5" />
													</button>
												</div>

												{h.topics.length > 0 && (
													<div dir="auto" className="flex flex-wrap gap-1.5 pt-1">
														{h.topics.slice(0, 14).map((topic) => {
															const done = masteredSet.has(topic);
															return (
																<div key={topic} className="inline-flex items-center overflow-hidden rounded-md border bg-background">
																	<button
																		type="button"
																		onClick={() => void toggleTopicMastered(topic)}
																		title={done ? "علامت‌گذاری به‌عنوان مرور نشده" : "علامت‌گذاری به‌عنوان مسلط"}
																		className={`px-1.5 py-0.5 text-[11px] transition-colors ${
																			done ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
																		}`}
																	>
																		<CheckCircle2Icon className="size-3" />
																	</button>
																	<button
																		type="button"
																		onClick={() => startSession("teach", topic)}
																		title="شروع تدریس همین مبحث"
																		className={`px-2 py-0.5 font-prose text-[11px] transition-colors hover:text-foreground ${
																			done ? "text-muted-foreground line-through" : "text-foreground/85"
																		}`}
																	>
																		{topic}
																	</button>
																</div>
															);
														})}
													</div>
												)}
											</div>
										))
									)}
								</div>

								{/* Mistake Log */}
								<div dir="rtl" className="flex flex-col gap-3 rounded-xl border bg-card p-4">
									<div className="flex items-center gap-1.5 font-prose text-xs font-semibold">
										<AlertTriangleIcon className="size-3.5 text-warning" />
										<span>دفترچهٔ اشتباهات و نقاط ضعف این درس (Mistake Log)</span>
									</div>
									<div className="flex flex-wrap gap-2">
										<input
											dir="auto"
											type="text"
											value={mistakeTopic}
											onChange={(e) => setMistakeTopic(e.target.value)}
											placeholder="مبحث (مثلاً الگوریتم A*)"
											className="h-8 w-44 rounded-lg border bg-background px-2.5 text-xs outline-none focus:border-ring"
										/>
										<input
											dir="auto"
											type="text"
											value={mistakeNote}
											onChange={(e) => setMistakeNote(e.target.value)}
											onKeyDown={(e) => {
												if (e.key === "Enter") void addMistake();
											}}
											placeholder="چه اشتباهی داشتی یا چه دام امتحانی‌ای باید یادت بماند؟"
											className="h-8 flex-1 rounded-lg border bg-background px-2.5 text-xs outline-none focus:border-ring"
										/>
										<button
											type="button"
											onClick={() => void addMistake()}
											className="inline-flex h-8 items-center gap-1 rounded-lg border bg-background px-3 text-xs hover:bg-accent active:scale-[0.97]"
										>
											<PlusIcon className="size-3.5" />
											ثبت اشتباه
										</button>
									</div>
									{courseMistakes.length > 0 && (
										<div className="flex flex-col gap-1.5">
											{courseMistakes.map((m) => (
												<div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
													<button
														type="button"
														onClick={() => void toggleMistake(m.id)}
														className="flex min-w-0 flex-1 items-center gap-2 text-start"
													>
														<CheckCircle2Icon className={`size-3.5 shrink-0 ${m.resolved ? "text-success" : "text-muted-foreground"}`} />
														<span className="shrink-0 rounded bg-accent px-1.5 py-0.5 font-prose text-[11px] text-muted-foreground">
															{m.topic}
														</span>
														<span className={`truncate font-prose text-xs ${m.resolved ? "text-muted-foreground line-through" : ""}`}>
															{m.note}
														</span>
													</button>
													<button
														type="button"
														onClick={() => void removeMistake(m.id)}
														className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
													>
														<Trash2Icon className="size-3.5" />
													</button>
												</div>
											))}
										</div>
									)}
								</div>
							</>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
