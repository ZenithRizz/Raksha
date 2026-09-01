"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Profile, supabase } from "@/lib/supabase";

const PROFILE_COLUMNS = "id, display_name, gender, age, storage_consent, onboarding_complete, avatar_url";

function fallbackProfile(user: User): Profile {
  const metaName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";
  return {
    id: user.id,
    display_name: metaName,
    gender: null,
    age: null,
    storage_consent: true,
    onboarding_complete: false,
    avatar_url: null,
  };
}

export type AuthProfileState = {
  ready: boolean;
  configured: boolean;
  user: User | null;
  profile: Profile | null;
  setProfile: (profile: Profile | null) => void;
  refresh: () => Promise<void>;
};

/**
 * Single source of truth for the signed-in user and their profile row.
 * Shared by the home screen and the profile screen so the auth/session
 * wiring lives in exactly one place.
 */
export function useAuthProfile(): AuthProfileState {
  const [ready, setReady] = useState(() => !supabase);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async (nextUser: User | null) => {
    setUser(nextUser);
    if (!supabase || !nextUser) {
      setProfile(null);
      setReady(true);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", nextUser.id)
      .maybeSingle();
    setProfile((data as Profile | null) ?? fallbackProfile(nextUser));
    setReady(true);
  }, []);

  const refresh = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    await loadProfile(data.session?.user ?? null);
  }, [loadProfile]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => loadProfile(data.session?.user ?? null));
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) =>
      loadProfile(session?.user ?? null),
    );
    return () => subscription.subscription.unsubscribe();
  }, [loadProfile]);

  return { ready, configured: Boolean(supabase), user, profile, setProfile, refresh };
}
