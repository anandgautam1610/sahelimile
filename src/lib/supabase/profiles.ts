import type { SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseProfile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  organization: string | null;
  is_verified: boolean;
  liveness_score: number | null;
  verified_at: string | null;
  updated_at?: string | null;
}

export async function fetchUserProfile(
  supabase: SupabaseClient,
  userId: string
): Promise<SupabaseProfile | null> {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id,
      email: data.email || "",
      full_name: data.full_name ?? data.name ?? null,
      phone: data.phone ?? null,
      organization: data.organization ?? null,
      is_verified: data.is_verified === true,
      liveness_score:
        typeof data.liveness_score === "number" ? data.liveness_score : null,
      verified_at: data.verified_at ?? null,
      updated_at: data.updated_at ?? null,
    };
  } catch {
    return null;
  }
}

export async function upsertUserProfile(
  supabase: SupabaseClient,
  payload: {
    id: string;
    email: string;
    full_name: string;
    phone?: string | null;
    organization?: string | null;
    is_verified: boolean;
    liveness_score?: number | null;
    verified_at?: string | null;
  }
): Promise<{ ok: boolean; errorMessage?: string }> {
  const fullPayload = {
    id: payload.id,
    email: payload.email,
    full_name: payload.full_name,
    phone: payload.phone || null,
    organization: payload.organization || null,
    is_verified: payload.is_verified,
    liveness_score: payload.liveness_score ?? null,
    verified_at: payload.verified_at ?? null,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("profiles")
    .upsert(fullPayload, { onConflict: "id" });

  if (!error) {
    return { ok: true };
  }

  // Fallback to minimal schema columns if user's `profiles` table only defines core columns
  const minimalPayload = {
    id: payload.id,
    email: payload.email,
    full_name: payload.full_name,
    is_verified: payload.is_verified,
  };
  const retry = await supabase
    .from("profiles")
    .upsert(minimalPayload, { onConflict: "id" });

  if (!retry.error) {
    return { ok: true };
  }

  return {
    ok: false,
    errorMessage: retry.error.message || error.message,
  };
}
