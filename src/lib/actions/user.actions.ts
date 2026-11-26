"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { connection } from "next/server";
import {
	createSupabaseClient,
	explainSupabaseError,
} from "../supabase";

export const ensureCurrentUser = async () => {
	await connection();

	const { userId } = await auth();
	const clerkUser = await currentUser();

	if (!userId || (clerkUser && clerkUser.id !== userId)) {
		throw new Error("Unauthorized");
	}

	const supabase = createSupabaseClient();
	const { error } = await supabase.from("users").upsert(
		{
			id: userId,
			email: clerkUser?.primaryEmailAddress?.emailAddress ?? null,
			first_name: clerkUser?.firstName ?? null,
			last_name: clerkUser?.lastName ?? null,
			image_url: clerkUser?.imageUrl ?? null,
			updated_at: new Date().toISOString(),
		},
		{ onConflict: "id" }
	);

	if (error) {
		throw new Error(explainSupabaseError(error.message));
	}

	return userId;
};
