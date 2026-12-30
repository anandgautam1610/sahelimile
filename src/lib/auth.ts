export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  gender: "female";
  verified: boolean;
  verifiedAt: string;
  verificationMethod: "face-ai";
  confidence?: number;
  avatarUrl?: string;
  organization?: string;
}

export const AUTH_STORAGE_KEY = "sahelimile_auth_user";

export function getStoredUser(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.verified && parsed.id) {
      return parsed;
    }
  } catch (err) {
    console.error("Error reading stored user auth:", err);
  }
  return null;
}

export function setStoredUser(user: UserProfile): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
  } catch (err) {
    console.error("Error saving stored user auth:", err);
  }
}

export function clearStoredUser(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch (err) {
    console.error("Error clearing stored user auth:", err);
  }
}
