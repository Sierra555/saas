import { auth } from "@clerk/nextjs/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;

const fetchWithoutCache: typeof fetch = (input, init) =>
	fetch(input, { ...init, cache: "no-store" });

const getClerkAccessToken = async () => {
	const session = await auth();

	try {
		return await session.getToken({ template: "supabase" });
	} catch {
		return await session.getToken();
	}
};

export const explainSupabaseError = (message: string) => {
	if (/row-level security|jwt|invalid claim/i.test(message)) {
		return "Database blocked the write. Add SUPABASE_SERVICE_ROLE_KEY to .env from Supabase → Settings → API → service_role, then restart the app.";
	}

	return message;
};

export const createSupabaseClient = () => {
	const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

	if (serviceRoleKey) {
		return createClient(supabaseUrl, serviceRoleKey, {
			auth: {
				autoRefreshToken: false,
				persistSession: false,
			},
			global: {
				fetch: fetchWithoutCache,
			},
		});
	}

	return createClient(
		supabaseUrl,
		process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
		{
			async accessToken() {
				return getClerkAccessToken();
			},
			global: {
				fetch: fetchWithoutCache,
			},
		}
	);
};
