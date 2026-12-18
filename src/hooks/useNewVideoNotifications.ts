import { useCallback, useEffect, useMemo, useState } from "react";
import type { VideoCard } from "../services/videoService";

// On a learner's very first visit, lessons from the last 7 days count as "new".
const FIRST_VISIT_WINDOW_DAYS = 7;

const storageKey = (userId: string) => `ams:videos-seen-at:${userId}`;

function readSeenAt(userId: string): number | null {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    return raw ? Number(raw) : null;
  } catch {
    return null; // storage blocked (private mode etc.)
  }
}

function writeSeenAt(userId: string, time: number) {
  try {
    window.localStorage.setItem(storageKey(userId), String(time));
  } catch {
    // ignore: the badge just won't remember between visits
  }
}

// Works out which uploaded lessons this learner hasn't seen yet.
// "Seen" = they opened the bell after the lesson was added. Remembered per
// user in this browser.
export function useNewVideoNotifications(userId: string | undefined, videos: VideoCard[]) {
  const [seenAt, setSeenAt] = useState<number | null>(null);

  useEffect(() => {
    if (!userId) return;

    const stored = readSeenAt(userId);
    setSeenAt(
      stored ?? Date.now() - FIRST_VISIT_WINDOW_DAYS * 24 * 60 * 60 * 1000
    );
  }, [userId]);

  const unseen = useMemo(() => {
    if (seenAt === null) return [];

    return videos
      .filter((v) => new Date(v.createdAtUtc).getTime() > seenAt)
      .sort(
        (a, b) => new Date(b.createdAtUtc).getTime() - new Date(a.createdAtUtc).getTime()
      );
  }, [videos, seenAt]);

  const markAllSeen = useCallback(() => {
    if (!userId) return;
    const now = Date.now();
    writeSeenAt(userId, now);
    setSeenAt(now);
  }, [userId]);

  return { unseen, markAllSeen };
}