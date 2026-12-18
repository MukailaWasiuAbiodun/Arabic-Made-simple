import { getJson, sendProtectedRequest } from "./authService";

// ---------- Learner side ----------

export interface VideoCard {
  id: string;
  title: string;
  description: string | null;
  section: string;
  thumbnailUrl: string | null;
  isSample: boolean;
  // true = shown with a lock; clicking starts the payment
  locked: boolean;
  createdAtUtc: string;
}

export interface VideoSection {
  name: string;
  videos: VideoCard[];
}

export interface VideoCatalog {
  hasFullAccess: boolean;
  sample: VideoCard | null;
  sections: VideoSection[];
}

export interface PlayableVideo {
  id: string;
  title: string;
  description: string | null;
  section: string;
  createdAtUtc: string;
  // short-lived signed S3 link
  url: string;
}

// ---------- Admin side ----------

export const SECTIONS = ["Grammar", "Vocabulary", "Semantics"] as const;

export interface AdminVideo {
  id: string;
  title: string;
  description: string | null;
  section: string;
  isSample: boolean;
  isPublished: boolean;
  sortOrder: number;
  createdAtUtc: string;
  thumbnailUrl: string | null;
}

interface UploadLinks {
  videoKey: string;
  videoUploadUrl: string;
  thumbnailKey: string | null;
  thumbnailUploadUrl: string | null;
}

export interface VideoDetails {
  title: string;
  description: string;
  section: string;
  isSample: boolean;
  isPublished: boolean;
  sortOrder: number;
}

// Uploads one file straight to S3 with the signed link, reporting progress (0-100).
function uploadToS3(
  url: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    // Must match the type the link was signed for.
    xhr.setRequestHeader("Content-Type", file.type);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Upload to storage failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () =>
      reject(
        new Error(
          "Upload to storage failed. Check the S3 bucket's CORS settings and your connection."
        )
      );

    xhr.send(file);
  });
}

export const videoService = {
  getCatalog(): Promise<VideoCatalog> {
    return getJson<VideoCatalog>("/api/videos");
  },

  getPlayable(id: string): Promise<PlayableVideo> {
    return getJson<PlayableVideo>(`/api/videos/${encodeURIComponent(id)}/play`);
  },

  // ----- admin -----

  adminList(): Promise<AdminVideo[]> {
    return getJson<AdminVideo[]>("/api/admin/videos");
  },

  // Gets upload links, uploads the files to S3, then saves the lesson.
  async adminUpload(
    details: VideoDetails,
    video: File,
    thumbnail: File | null,
    onProgress: (label: string, percent: number) => void
  ): Promise<void> {
    const links = await sendProtectedRequest<UploadLinks>(
      "POST",
      "/api/admin/videos/upload-links",
      {
        videoContentType: video.type,
        thumbnailContentType: thumbnail ? thumbnail.type : null,
      }
    );

    if (thumbnail && links.thumbnailUploadUrl) {
      await uploadToS3(links.thumbnailUploadUrl, thumbnail, (p) =>
        onProgress("Uploading thumbnail", p)
      );
    }

    await uploadToS3(links.videoUploadUrl, video, (p) =>
      onProgress("Uploading video", p)
    );

    onProgress("Saving lesson", 100);

    await sendProtectedRequest("POST", "/api/admin/videos", {
      ...details,
      videoKey: links.videoKey,
      thumbnailKey: links.thumbnailKey,
    });
  },

  adminUpdate(id: string, details: VideoDetails): Promise<unknown> {
    return sendProtectedRequest("PUT", `/api/admin/videos/${encodeURIComponent(id)}`, details);
  },

  adminDelete(id: string): Promise<unknown> {
    return sendProtectedRequest("DELETE", `/api/admin/videos/${encodeURIComponent(id)}`);
  },
};
