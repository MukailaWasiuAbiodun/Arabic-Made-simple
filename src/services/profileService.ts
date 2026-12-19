import { getJson } from "./authService";

export interface ProfilePayment {
  reference: string;
  status: "Pending" | "Paid" | "Failed" | "NeedsReview";
  amountNaira: number;
  currency: string;
  createdAtUtc: string;
  paidAtUtc: string | null;
  channel: string | null;
}

export interface WatchedLesson {
  videoId: string;
  title: string;
  section: string;
  thumbnailUrl: string | null;
  // false = the lesson was unpublished after they watched it
  isAvailable: boolean;
  firstWatchedAtUtc: string;
  lastWatchedAtUtc: string;
  watchCount: number;
}

export interface Profile {
  account: {
    id: string;
    fullName: string;
    email: string;
    emailConfirmed: boolean;
    memberSinceUtc: string;
    isAdmin: boolean;
    signInMethods: string[];
  };
  access: {
    hasFullAccess: boolean;
    fullAccessSinceUtc: string | null;
  };
  activity: {
    lastLoginAtUtc: string | null;
    previousLoginAtUtc: string | null;
    loginCount: number;
  };
  payments: ProfilePayment[];
  watching: {
    lessonsWatched: number;
    totalViews: number;
    publishedLessons: number;
    bySection: { section: string; watched: number }[];
    history: WatchedLesson[];
  };
}

export const profileService = {
  get(): Promise<Profile> {
    return getJson<Profile>("/api/profile");
  },
};

// The API sends UTC times without a "Z"; add it so the browser converts
// them to the learner's local time correctly.
export function parseUtc(value: string | null | undefined): Date | null {
  if (!value) return null;
  const hasZone = /([zZ]|[+-]\d{2}:\d{2})$/.test(value);
  const date = new Date(hasZone ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: string | null | undefined): string {
  const date = parseUtc(value);
  return date
    ? date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
    : "-";
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parseUtc(value);
  return date
    ? date.toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "-";
}
