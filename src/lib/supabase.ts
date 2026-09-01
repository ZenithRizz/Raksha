import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = url && key ? createClient(url, key) : null;

export type Profile = {
  id: string;
  display_name: string;
  gender: string | null;
  age: number | null;
  storage_consent: boolean;
  onboarding_complete: boolean;
  avatar_url: string | null;
};
