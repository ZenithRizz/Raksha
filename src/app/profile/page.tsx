"use client";

import Link from "next/link";
import { ChangeEvent, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Profile, supabase } from "@/lib/supabase";
import { useAuthProfile } from "@/lib/useAuthProfile";

const MAX_AVATAR_BYTES = 2_000_000;
const MAX_AVATAR_DATA_URL = 1_400_000; // ~1 MB binary once base64-encoded

export default function ProfilePage() {
  const { ready: authReady, user, profile, setProfile } = useAuthProfile();

  if (!authReady) {
    return (
      <main className="auth-shell">
        <div className="auth-card">
          <span className="brand-mark" aria-hidden="true">R</span>
          <h1>Loading your profile…</h1>
        </div>
      </main>
    );
  }

  if (!user || !profile) {
    return (
      <main className="app-shell">
        <div className="ambient ambient-one" aria-hidden="true" />
        <div className="ambient ambient-two" aria-hidden="true" />
        <header className="topbar">
          <Link href="/" className="brand" aria-label="Go home">
            <span className="brand-mark" aria-hidden="true">R</span>
            <span><strong>raksha</strong><small>your calm in the chaos</small></span>
          </Link>
        </header>
        <div className="content-wrap profile-page">
          <section className="profile-card">
            <div className="eyebrow">PROFILE</div>
            <h1>Sign in to view your profile.</h1>
            <p className="lede">Your profile details and saved photo will appear here once you are signed in.</p>
            <Link href="/" className="primary-action" style={{ textDecoration: "none", display: "inline-flex", width: "auto" }}>
              Back to home <span aria-hidden="true">→</span>
            </Link>
          </section>
        </div>
      </main>
    );
  }

  return <ProfileEditor key={profile.id} user={user} profile={profile} onProfileChange={setProfile} />;
}

function ProfileEditor({
  user,
  profile,
  onProfileChange,
}: {
  user: User;
  profile: Profile;
  onProfileChange: (profile: Profile) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(profile.display_name ?? "");
  const [gender, setGender] = useState(profile.gender ?? "");
  const [age, setAge] = useState(profile.age?.toString() ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [storageConsent, setStorageConsent] = useState(profile.storage_consent);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const persist = async (patch: Partial<Omit<Profile, "id">>): Promise<string | null> => {
    if (!supabase) return "Supabase is not connected.";
    const next: Profile = { ...profile, ...patch, id: user.id };
    const { error: saveError } = await supabase.from("profiles").upsert(next);
    if (saveError) {
      return saveError.message.includes("avatar_url")
        ? "The profile table is missing the avatar field. Run the latest SQL migration in Supabase, then try again."
        : saveError.message;
    }
    onProfileChange(next);
    return null;
  };

  const saveProfile = async () => {
    const parsedAge = Number(age);
    if (!name.trim() || !Number.isInteger(parsedAge) || parsedAge < 13 || parsedAge > 120) {
      setError("Please add a valid name and age (13–120) before saving.");
      return;
    }
    if (avatarUrl && avatarUrl.length > MAX_AVATAR_DATA_URL) {
      setError("Please choose a smaller image for your profile photo.");
      return;
    }
    setSaving(true);
    setError("");
    setInfo("");
    const failure = await persist({
      display_name: name.trim(),
      gender: gender || null,
      age: parsedAge,
      storage_consent: storageConsent,
      avatar_url: avatarUrl || null,
    });
    setSaving(false);
    if (failure) {
      setError(failure);
      return;
    }
    setIsEditing(false);
    setInfo("Profile saved.");
  };

  const clearSavedHistory = async () => {
    if (!supabase) return;
    setError("");
    setInfo("");
    const { error: deleteError } = await supabase.from("usage_events").delete().eq("user_id", user.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setStorageConsent(false);
    // Persist the consent change directly so it can't race the form state.
    const failure = await persist({ storage_consent: false });
    if (failure) {
      setError(failure);
      return;
    }
    setInfo("Saved check history deleted and history keeping turned off.");
  };

  const handleAvatarUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file for your profile picture.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError("Please choose a photo smaller than 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAvatarUrl(String(reader.result));
      setError("");
    };
    reader.readAsDataURL(file);
  };

  const initials = profile.display_name
    ? profile.display_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()
    : "P";

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />
      <header className="topbar">
        <Link href="/" className="brand" aria-label="Raksha home">
          <span className="brand-mark" aria-hidden="true">R</span>
          <span><strong>raksha</strong><small>your calm in the chaos</small></span>
        </Link>
        <div className="top-actions">
          <Link href="/profile" className="avatar-link" aria-label="Open profile">
            <span className="avatar">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
              ) : (
                initials
              )}
            </span>
          </Link>
        </div>
      </header>

      <div className="content-wrap profile-page">
        <Link href="/" className="back-link">← Back to home</Link>

        <section className="profile-hero">
          <div className="profile-avatar-shell">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="Profile avatar" />
            ) : (
              <span>{initials}</span>
            )}
          </div>

          <div className="profile-meta">
            <div className="eyebrow">PROFILE</div>
            <h1>{profile.display_name}</h1>
            <p>
              {profile.age ? `${profile.age} years old` : "Age not shared"} ·{" "}
              {profile.gender ? profile.gender : "Prefer not to say"}
            </p>
            <div className="profile-actions">
              <button className="primary-action" onClick={() => setIsEditing((value) => !value)}>
                {isEditing ? "Cancel" : "Edit profile"} <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </section>

        <section className="profile-card">
          <div className="eyebrow">PERSONAL DETAILS</div>

          <div className="profile-field-grid">
            <label>
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} disabled={!isEditing} placeholder="Your name" autoComplete="name" />
            </label>

            <label>
              Gender
              <select value={gender} onChange={(event) => setGender(event.target.value)} disabled={!isEditing}>
                <option value="">Prefer not to say</option>
                <option value="woman">Woman</option>
                <option value="man">Man</option>
                <option value="nonbinary">Non-binary</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label>
              Age
              <input value={age} onChange={(event) => setAge(event.target.value.replace(/\D/g, ""))} disabled={!isEditing} inputMode="numeric" placeholder="Age" />
            </label>

            <label>
              Profile photo
              <label htmlFor="profile-avatar-upload" className="avatar-upload" style={{ cursor: isEditing ? "pointer" : "default" }}>
                <span>{avatarUrl ? "Change photo" : "Upload photo"}</span>
                <input id="profile-avatar-upload" type="file" accept="image/*" onChange={handleAvatarUpload} disabled={!isEditing} />
              </label>
            </label>

            <label className="consent-row">
              <input type="checkbox" checked={storageConsent} onChange={(event) => setStorageConsent(event.target.checked)} disabled={!isEditing} />
              <span>
                <strong>Keep my check history for 24 hours</strong>
                <small>After 24 hours, saved check history is removed automatically. You can delete it sooner from here.</small>
              </span>
            </label>
          </div>

          {isEditing && (
            <div className="profile-save-row">
              <small>Changes are saved to your Raksha profile.</small>
              <button className="primary-action" onClick={saveProfile} disabled={saving}>
                {saving ? "Saving…" : "Save changes"} <span aria-hidden="true">→</span>
              </button>
            </div>
          )}

          <div className="profile-save-row">
            <small>Remove stored checks now.</small>
            <button className="outline-action" onClick={clearSavedHistory}>Delete saved history</button>
          </div>

          {error && <p className="profile-error" role="alert">{error}</p>}
          {info && <p className="profile-info" role="status">{info}</p>}
        </section>
      </div>
    </main>
  );
}
