"use server";

import {
	CreateLearning,
	GetAllLearnings,
} from "@/app/types";
import {
	createSupabaseClient,
	explainSupabaseError,
} from "../supabase";
import { ensureCurrentUser } from "./user.actions";

type OwnedRow = {
	id?: unknown;
	author?: unknown;
};

const asSearchText = (value?: string | string[]) => {
	if (typeof value === "string") return value.trim();
	if (Array.isArray(value) && typeof value[0] === "string") {
		return value[0].trim();
	}

	return "";
};

const escapePostgrestValue = (value: string) =>
	value.replace(/[,()%]/g, " ").trim();

const belongsToUser = (row: unknown, userId: string) => {
	if (!row || typeof row !== "object") return false;

	const learning = row as OwnedRow;

	return (
		typeof learning.id === "string" &&
		typeof learning.author === "string" &&
		learning.author === userId
	);
};

export const createLearning = async (
	formData: CreateLearning
) => {
	const author = await ensureCurrentUser();
	const supabase = createSupabaseClient();

	const { data, error } = await supabase
		.from("learnings")
		.insert({
			name: formData.name,
			subject: formData.subject,
			topic: formData.topic,
			voice: formData.voice,
			style: formData.style,
			duration: Number(formData.duration),
			author,
		})
		.select()
		.single();

	if (error || !data) {
		throw new Error(
			explainSupabaseError(
				error?.message || "Failed to create a learning"
			)
		);
	}

	return data;
};

export const getAllLearnings = async ({
	limit = 10,
	page = 1,
	subject,
	topic,
}: GetAllLearnings) => {
	const userId = await ensureCurrentUser();
	const supabase = createSupabaseClient();
	const subjectFilter = asSearchText(subject);
	const topicFilter = escapePostgrestValue(asSearchText(topic));

	let query = supabase
		.from("learnings")
		.select()
		.eq("author", userId)
		.not("author", "is", null);

	if (subjectFilter) {
		query = query.ilike("subject", `%${subjectFilter}%`);
	}

	if (topicFilter) {
		query = query.or(
			`and(author.eq.${userId},topic.ilike.%${topicFilter}%),and(author.eq.${userId},name.ilike.%${topicFilter}%)`
		);
	}

	query = query.range((page - 1) * limit, page * limit - 1);

	const { data: learnings, error } = await query;

	if (error) throw new Error(error.message);

	return (learnings ?? []).filter((row) =>
		belongsToUser(row, userId)
	);
};

export const getLearningById = async (id: string) => {
	const userId = await ensureCurrentUser();
	const supabase = createSupabaseClient();

	const { data, error } = await supabase
		.from("learnings")
		.select()
		.eq("id", id)
		.eq("author", userId)
		.not("author", "is", null)
		.maybeSingle();

	if (error) {
		throw new Error(
			error.message || "Failed to load learning"
		);
	}

	return belongsToUser(data, userId) ? data : null;
};

export const addToSessionHistory = async (
	learningId: string
) => {
	const userId = await ensureCurrentUser();
	const supabase = createSupabaseClient();

	const { data: learning, error: learningError } =
		await supabase
			.from("learnings")
			.select("id, author")
			.eq("id", learningId)
			.eq("author", userId)
			.maybeSingle();

	if (learningError) throw new Error(learningError.message);
	if (
		!learning ||
		typeof learning.id !== "string" ||
		learning.author !== userId
	) {
		throw new Error("Learning not found");
	}

	const { data, error } = await supabase
		.from("session_history")
		.insert({
			learning_id: learningId,
			user_id: userId,
		})
		.select();

	if (error) throw new Error(error.message);

	return data;
};

export const getUserSessions = async (limit = 10) => {
	const userId = await ensureCurrentUser();
	const supabase = createSupabaseClient();

	const { data: sessions, error } = await supabase
		.from("session_history")
		.select("learning_id, user_id, created_at")
		.eq("user_id", userId)
		.not("user_id", "is", null)
		.order("created_at", { ascending: false })
		.limit(limit);

	if (error) throw new Error(error.message);
	if (!sessions?.length) return [];

	const learningIds = [
		...new Set(
			sessions
				.filter((session) => session.user_id === userId)
				.map((session) => session.learning_id)
				.filter(
					(id): id is string => typeof id === "string" && id.length > 0
				)
		),
	];

	if (!learningIds.length) return [];

	const { data: learnings, error: learningsError } =
		await supabase
			.from("learnings")
			.select()
			.eq("author", userId)
			.not("author", "is", null)
			.in("id", learningIds);

	if (learningsError) throw new Error(learningsError.message);

	const learningsById = new Map(
		(learnings ?? [])
			.filter((row) => belongsToUser(row, userId))
			.map((row) => [row.id, row])
	);

	return sessions
		.map((session) => learningsById.get(session.learning_id))
		.filter((row) => belongsToUser(row, userId));
};

export const getRecentSessions = async (limit = 10) => {
	return getUserSessions(limit);
};
