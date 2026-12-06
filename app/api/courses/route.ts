import {
	addCourseMistake,
	createCourse,
	createTerm,
	deleteCourse,
	deleteCourseMistake,
	deleteHandout,
	deleteTerm,
	getCoursesState,
	toggleCourseMistake,
	toggleMasteredTopic,
	updateCourse,
} from "@/src/server";

export const dynamic = "force-dynamic";

export async function GET() {
	return Response.json(getCoursesState());
}

export async function POST(request: Request) {
	try {
		const body = (await request.json()) as
			| { action: "create-term"; name?: string }
			| { action: "create-course"; termId?: string; name?: string; examDate?: string; skillIds?: string[] }
			| { action: "toggle-topic"; courseId?: string; topic?: string }
			| { action: "add-mistake"; courseId?: string; topic?: string; note?: string }
			| { action: "toggle-mistake"; mistakeId?: string };

		if (body.action === "create-term") {
			if (!body.name) return Response.json({ error: "Term name is required." }, { status: 400 });
			const term = createTerm(body.name);
			return Response.json({ term }, { status: 201 });
		}
		if (body.action === "create-course") {
			if (!body.termId || !body.name) {
				return Response.json({ error: "termId and name are required." }, { status: 400 });
			}
			const course = createCourse({
				termId: body.termId,
				name: body.name,
				examDate: body.examDate,
				skillIds: body.skillIds,
			});
			return Response.json({ course }, { status: 201 });
		}
		if (body.action === "toggle-topic") {
			if (!body.courseId || !body.topic) {
				return Response.json({ error: "courseId and topic are required." }, { status: 400 });
			}
			const course = toggleMasteredTopic(body.courseId, body.topic);
			if (!course) return Response.json({ error: "Course not found." }, { status: 404 });
			return Response.json({ course });
		}
		if (body.action === "add-mistake") {
			if (!body.courseId || !body.note) {
				return Response.json({ error: "courseId and note are required." }, { status: 400 });
			}
			const mistake = addCourseMistake(body.courseId, body.topic ?? "", body.note);
			return Response.json({ mistake }, { status: 201 });
		}
		if (body.action === "toggle-mistake") {
			if (!body.mistakeId) return Response.json({ error: "mistakeId is required." }, { status: 400 });
			const mistake = toggleCourseMistake(body.mistakeId);
			if (!mistake) return Response.json({ error: "Mistake not found." }, { status: 404 });
			return Response.json({ mistake });
		}
		return Response.json({ error: "Invalid action." }, { status: 400 });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Failed to save.";
		return Response.json({ error: message }, { status: 400 });
	}
}

export async function PATCH(request: Request) {
	try {
		const body = (await request.json()) as {
			courseId?: string;
			name?: string;
			examDate?: string | null;
			skillIds?: string[];
			masteredTopics?: string[];
		};
		if (!body.courseId) return Response.json({ error: "courseId is required." }, { status: 400 });
		const course = updateCourse(body.courseId, {
			name: body.name,
			examDate: body.examDate,
			skillIds: body.skillIds,
			masteredTopics: body.masteredTopics,
		});
		if (!course) return Response.json({ error: "Course not found." }, { status: 404 });
		return Response.json({ course });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Failed to update course.";
		return Response.json({ error: message }, { status: 400 });
	}
}

export async function DELETE(request: Request) {
	const url = new URL(request.url);
	const termId = url.searchParams.get("termId");
	const courseId = url.searchParams.get("courseId");
	const handoutId = url.searchParams.get("handoutId");
	const mistakeId = url.searchParams.get("mistakeId");

	if (termId) {
		return deleteTerm(termId)
			? Response.json({ ok: true })
			: Response.json({ error: "Term not found." }, { status: 404 });
	}
	if (courseId) {
		return deleteCourse(courseId)
			? Response.json({ ok: true })
			: Response.json({ error: "Course not found." }, { status: 404 });
	}
	if (handoutId) {
		return deleteHandout(handoutId)
			? Response.json({ ok: true })
			: Response.json({ error: "Handout not found." }, { status: 404 });
	}
	if (mistakeId) {
		return deleteCourseMistake(mistakeId)
			? Response.json({ ok: true })
			: Response.json({ error: "Mistake not found." }, { status: 404 });
	}
	return Response.json({ error: "Specify termId, courseId, handoutId, or mistakeId." }, { status: 400 });
}
