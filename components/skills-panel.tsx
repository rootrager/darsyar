"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckIcon, PlusIcon, SearchIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import type { DiscoveredSkill, SkillEntry } from "@/src/core";
import { VibeCheckCard } from "@/components/vibe-check";

const CATEGORY_LABELS: Record<string, string> = {
	language: "زبان و لحن",
	math: "ریاضیات",
	cs: "علوم کامپیوتر",
	general: "دروس عمومی",
	custom: "سفارشی",
};

export function SkillsPanel() {
	const [skills, setSkills] = useState<SkillEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	// Discovery state
	const [query, setQuery] = useState("");
	const [searching, setSearching] = useState(false);
	const [results, setResults] = useState<DiscoveredSkill[]>([]);
	const [preview, setPreview] = useState<{
		sourceUrl: string;
		rawMarkdown: string;
		name: string;
		description: string;
	} | null>(null);

	// Custom SKILL.md form
	const [showCustom, setShowCustom] = useState(false);
	const [customMarkdown, setCustomMarkdown] = useState(
		"---\nname: My Course Skill\ndescription: Custom study instructions\ncategory: custom\n---\n\n- ",
	);

	const loadSkills = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const res = await fetch("/api/skills");
			const data = (await res.json()) as { skills?: SkillEntry[]; error?: string };
			if (!res.ok) throw new Error(data.error ?? "Failed to load skills");
			setSkills(data.skills ?? []);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Failed to load skills");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void loadSkills();
	}, [loadSkills]);

	const toggleSkill = async (skill: SkillEntry) => {
		const next = !skill.enabled;
		setSkills((prev) => prev.map((s) => (s.id === skill.id ? { ...s, enabled: next } : s)));
		const res = await fetch("/api/skills", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ id: skill.id, enabled: next }),
		});
		if (!res.ok) void loadSkills();
	};

	const removeSkill = async (id: string) => {
		const res = await fetch(`/api/skills?id=${encodeURIComponent(id)}`, { method: "DELETE" });
		if (res.ok) {
			setSkills((prev) => prev.filter((s) => s.id !== id));
		}
	};

	const runSearch = async () => {
		if (!query.trim()) return;
		setSearching(true);
		setError(null);
		setPreview(null);
		try {
			const res = await fetch(`/api/skills/discover?q=${encodeURIComponent(query.trim())}`);
			const data = (await res.json()) as { results?: DiscoveredSkill[]; error?: string };
			if (!res.ok) throw new Error(data.error ?? "Search failed");
			setResults(data.results ?? []);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Search failed");
		} finally {
			setSearching(false);
		}
	};

	const openPreview = async (item: DiscoveredSkill) => {
		setError(null);
		try {
			const res = await fetch("/api/skills/discover", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ rawUrl: item.rawUrl }),
			});
			const data = (await res.json()) as {
				rawMarkdown?: string;
				parsed?: { name: string; description: string };
				error?: string;
			};
			if (!res.ok || !data.rawMarkdown) throw new Error(data.error ?? "SKILL.md not found in repository root");
			setPreview({
				sourceUrl: item.htmlUrl,
				rawMarkdown: data.rawMarkdown,
				name: data.parsed?.name ?? item.name,
				description: data.parsed?.description ?? item.description,
			});
		} catch (e) {
			setError(e instanceof Error ? e.message : "Failed to load preview");
		}
	};

	const installRaw = async (rawMarkdown: string, sourceUrl?: string) => {
		setError(null);
		const res = await fetch("/api/skills", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ rawMarkdown, sourceUrl, enabled: true }),
		});
		const data = (await res.json()) as { error?: string };
		if (!res.ok) {
			setError(data.error ?? "Install failed");
			return;
		}
		setPreview(null);
		setShowCustom(false);
		await loadSkills();
	};

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-8">
			<div className="flex items-center justify-between gap-4">
				<div>
					<h1 className="flex items-center gap-2 font-title text-2xl tracking-tight">
						<SparklesIcon className="size-5 text-muted-foreground" />
						Learning Skills
					</h1>
					<p dir="auto" className="mt-1 font-prose text-sm text-muted-foreground">
						اسکیل‌های فعال به‌صورت خودکار به رفتار معلم و تمرین‌دهنده اضافه می‌شوند (مثل لحن فارسی طبیعی یا روش تدریس ریاضی و کامپیوتر).
					</p>
				</div>
				<button
					type="button"
					onClick={() => setShowCustom((v) => !v)}
					className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium transition-transform hover:bg-accent active:scale-[0.97]"
				>
					<PlusIcon className="size-3.5" />
					New SKILL.md
				</button>
			</div>

			{error && (
				<div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
					{error}
				</div>
			)}

			<VibeCheckCard />

			{showCustom && (
				<div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
					<div className="text-xs font-medium text-muted-foreground">Create custom SKILL.md</div>
					<textarea
						dir="auto"
						rows={8}
						value={customMarkdown}
						onChange={(e) => setCustomMarkdown(e.target.value)}
						className="w-full rounded-lg border bg-background p-3 font-mono text-xs outline-none focus:border-ring"
					/>
					<div className="flex justify-end gap-2">
						<button
							type="button"
							onClick={() => setShowCustom(false)}
							className="rounded-lg border px-3 py-1.5 text-xs hover:bg-accent"
						>
							Cancel
						</button>
						<button
							type="button"
							onClick={() => void installRaw(customMarkdown)}
							className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground active:scale-[0.97]"
						>
							Save & Enable
						</button>
					</div>
				</div>
			)}

			<div className="flex flex-col gap-2">
				{loading ? (
					<div className="py-6 text-center text-xs text-muted-foreground">Loading skills…</div>
				) : (
					skills.map((skill) => (
						<div
							key={skill.id}
							className="flex items-start justify-between gap-4 rounded-xl border bg-card px-4 py-3"
						>
							<div dir="auto" className="min-w-0 flex-1">
								<div className="flex flex-wrap items-center gap-2">
									<span className="font-prose text-sm font-semibold">{skill.name}</span>
									<span className="rounded bg-accent px-1.5 py-0.5 text-[11px] text-muted-foreground">
										{CATEGORY_LABELS[skill.category] ?? skill.category}
									</span>
									{skill.builtin && (
										<span className="rounded border px-1.5 py-0.5 text-[11px] text-muted-foreground">
											Built-in
										</span>
									)}
								</div>
								<p className="mt-1 font-prose text-xs text-muted-foreground">{skill.description}</p>
							</div>
							<div className="flex shrink-0 items-center gap-2">
								<button
									type="button"
									role="switch"
									aria-checked={skill.enabled}
									onClick={() => void toggleSkill(skill)}
									className={`inline-flex h-6 w-11 items-center rounded-full border transition-colors ${
										skill.enabled ? "border-primary bg-primary" : "border-border bg-background"
									}`}
								>
									<span
										className={`inline-block size-4 rounded-full transition-transform ${
											skill.enabled ? "translate-x-5 bg-primary-foreground" : "translate-x-1 bg-muted-foreground"
										}`}
									/>
								</button>
								{!skill.builtin && (
									<button
										type="button"
										aria-label={`Delete ${skill.name}`}
										onClick={() => void removeSkill(skill.id)}
										className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
									>
										<Trash2Icon className="size-3.5" />
									</button>
								)}
							</div>
						</div>
					))
				)}
			</div>

			<div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
				<div className="text-xs font-medium">Discover Agent Skills on GitHub</div>
				<div className="flex gap-2">
					<input
						dir="auto"
						type="text"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") void runSearch();
						}}
						placeholder="مثلاً: lahne-man یا linear-algebra یا algorithms..."
						className="h-9 flex-1 rounded-lg border bg-background px-3 text-xs outline-none focus:border-ring"
					/>
					<button
						type="button"
						disabled={searching}
						onClick={() => void runSearch()}
						className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 text-xs hover:bg-accent active:scale-[0.97] disabled:opacity-50"
					>
						<SearchIcon className="size-3.5" />
						{searching ? "Searching…" : "Search"}
					</button>
				</div>

				{preview && (
					<div className="flex flex-col gap-2 rounded-lg border bg-background p-3">
						<div className="flex items-center justify-between">
							<span className="text-xs font-semibold">Preview: {preview.name}</span>
							<button
								type="button"
								onClick={() => void installRaw(preview.rawMarkdown, preview.sourceUrl)}
								className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground active:scale-[0.97]"
							>
								<CheckIcon className="size-3" />
								Confirm & Install
							</button>
						</div>
						<pre dir="auto" className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-card p-2 font-mono text-[11px] text-muted-foreground">
							{preview.rawMarkdown}
						</pre>
					</div>
				)}

				{results.length > 0 && (
					<div className="flex flex-col gap-1.5">
						{results.map((item) => (
							<div key={item.repo} className="flex items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2">
								<div className="min-w-0 flex-1">
									<div className="truncate text-xs font-medium">{item.repo}</div>
									<div dir="auto" className="truncate text-[11px] text-muted-foreground">
										{item.description || item.htmlUrl}
									</div>
								</div>
								<button
									type="button"
									onClick={() => void openPreview(item)}
									className="shrink-0 rounded-md border px-2.5 py-1 text-[11px] hover:bg-accent"
								>
									Preview SKILL.md
								</button>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
