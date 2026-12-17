import "server-only";
import { publicEnv } from "@/lib/env";
import { enabledProvidersFromSettings, type OAuthProvider } from "./oauth";

/**
 * Social providers switched on in the Supabase dashboard, so a button only shows
 * once its provider works. Cached for five minutes; any failure shows no buttons.
 */
export async function getEnabledOAuthProviders(): Promise<OAuthProvider[]> {
  const env = publicEnv();
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return [];
    return enabledProvidersFromSettings(await res.json());
  } catch {
    return [];
  }
}
