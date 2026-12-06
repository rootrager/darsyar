"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckIcon, ChevronDownIcon, RotateCcwIcon, SmileIcon } from "lucide-react";
import { VIBE_QUESTIONS, type LearnerVibeProfile } from "@/src/core";

const MOOD_QUESTION = VIBE_QUESTIONS.find((q) => q.key === "todayMood")!;
const CORE_QUESTIONS = VIBE_QUESTIONS.filter((q) => q.key !== "todayMood");

export function VibeCheckCard() {
	const [profile, setProfile] = useState<LearnerVibeProfile>({});
	const [expanded, setExpanded] = useState(false);
	const [savedToast, setSavedToast] = useState(false);

	const load = useCallback(async () => {
		try {
			const res = await fetch("/api/vibe");
			const data = (await res.json()) as { profile?: LearnerVibeProfile | null };
			if (data.profile) {
				setProfile(data.profile);
			} else {
				// First time: open the card so the student can personalize right away
				setExpanded(true);
			}
		} catch {
			// Ignore initial fetch error
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	const persist = async (next: LearnerVibeProfile) => {
		setProfile(next);
		const res = await fetch("/api/vibe", {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ profile: next }),
		});
		if (res.ok) {
			setSavedToast(true);
			window.setTimeout(() => setSavedToast(false), 1800);
		}
	};

	const reset = async () => {
		await fetch("/api/vibe", { method: "DELETE" });
		setProfile({});
		setExpanded(true);
	};

	const answeredCount = CORE_QUESTIONS.filter((q) => Boolean(profile[q.key])).length;

	return (
		<div dir="rtl" className="flex flex-col gap-3 rounded-xl border bg-card p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<button
					type="button"
					onClick={() => setExpanded((v) => !v)}
					className="flex items-center gap-2 text-start"
				>
					<SmileIcon className="size-4 text-muted-foreground" />
					<span className="font-prose text-sm font-semibold">شخصی‌سازی سبک معلم (Vibe Check)</span>
					<span className="rounded bg-accent px-1.5 py-0.5 text-[11px] text-muted-foreground">
						{answeredCount}/{CORE_QUESTIONS.length}
					</span>
					<ChevronDownIcon className={`size-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
				</button>
				<div className="flex items-center gap-2">
					{savedToast && (
						<span className="inline-flex items-center gap-1 text-[11px] text-success">
							<CheckIcon className="size-3" />
							ذخیره شد
						</span>
					)}
					{answeredCount > 0 && (
						<button
							type="button"
							onClick={() => void reset()}
							title="بازنشانی پروفایل"
							className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
						>
							<RotateCcwIcon className="size-3" />
							ریست
						</button>
					)}
				</div>
			</div>

			{/* Quick 1-click mood bar — always accessible */}
			<div className="flex flex-wrap items-center gap-2">
				<span className="font-prose text-xs text-muted-foreground">حس‌وحالِ امروز:</span>
				{MOOD_QUESTION.options.map((opt) => {
					const active = profile.todayMood === opt.value;
					return (
						<button
							key={opt.value}
							type="button"
							onClick={() => void persist({ ...profile, todayMood: opt.value as LearnerVibeProfile["todayMood"] })}
							className={`rounded-lg border px-2.5 py-1 font-prose text-xs transition-colors active:scale-[0.97] ${
								active
									? "border-primary bg-accent font-medium text-foreground"
									: "bg-background text-muted-foreground hover:border-border hover:text-foreground"
							}`}
						>
							{opt.label}
						</button>
					);
				})}
			</div>

			{/* Full 5-question personality quiz */}
			{expanded && (
				<div className="mt-1 flex flex-col gap-4 border-t pt-4">
					{CORE_QUESTIONS.map((q) => (
						<div key={q.key} className="flex flex-col gap-2">
							<div className="font-prose text-xs font-medium">{q.title}</div>
							<div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
								{q.options.map((opt) => {
									const selected = profile[q.key] === opt.value;
									return (
										<button
											key={opt.value}
											type="button"
											onClick={() => void persist({ ...profile, [q.key]: opt.value })}
											className={`flex flex-col items-start rounded-lg border px-3 py-2 text-start transition-colors active:scale-[0.98] ${
												selected
													? "border-primary bg-accent text-foreground"
													: "bg-background text-muted-foreground hover:bg-accent/40 hover:text-foreground"
											}`}
										>
											<span className="font-prose text-xs font-medium">{opt.label}</span>
											<span className="mt-0.5 font-prose text-[11px] opacity-80">{opt.hint}</span>
										</button>
									);
								})}
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
