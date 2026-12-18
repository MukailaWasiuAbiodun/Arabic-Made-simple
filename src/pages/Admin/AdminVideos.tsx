import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import "../../styles/ams-theme.css";
import "./adminVideos.css";
import { useAuth } from "../../context/AuthContext";
import {
  SECTIONS,
  videoService,
  type AdminVideo,
  type VideoDetails,
} from "../../services/videoService";

const emptyDetails: VideoDetails = {
  title: "",
  description: "",
  section: "Grammar",
  isSample: false,
  isPublished: true,
  sortOrder: 0,
};

const VIDEO_TYPES = ["video/mp4", "video/webm"];
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function AdminVideos() {
  const { user } = useAuth();

  const [videos, setVideos] = useState<AdminVideo[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [details, setDetails] = useState<VideoDetails>(emptyDetails);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  const [uploading, setUploading] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progress, setProgress] = useState(0);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDetails, setEditDetails] = useState<VideoDetails>(emptyDetails);

  async function loadVideos() {
    setLoadingList(true);
    try {
      setVideos(await videoService.adminList());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load videos.");
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    if (user?.isAdmin) loadVideos();
  }, [user?.isAdmin]);

  if (!user?.isAdmin) {
    return <Navigate to="/" replace />;
  }

  async function handleUpload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!videoFile) {
      setError("Choose a video file.");
      return;
    }
    if (!VIDEO_TYPES.includes(videoFile.type)) {
      setError("The video must be an MP4 or WebM file.");
      return;
    }
    if (thumbFile && !IMAGE_TYPES.includes(thumbFile.type)) {
      setError("The thumbnail must be a JPG, PNG or WebP image.");
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      await videoService.adminUpload(details, videoFile, thumbFile, (label, percent) => {
        setProgressLabel(label);
        setProgress(percent);
      });

      setMessage(`"${details.title}" was uploaded.`);
      setDetails({ ...emptyDetails, section: details.section });
      setVideoFile(null);
      setThumbFile(null);
      setFileInputKey((k) => k + 1); // clears the file pickers
      await loadVideos();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      setProgressLabel("");
    }
  }

  function startEdit(video: AdminVideo) {
    setEditingId(video.id);
    setEditDetails({
      title: video.title,
      description: video.description ?? "",
      section: video.section,
      isSample: video.isSample,
      isPublished: video.isPublished,
      sortOrder: video.sortOrder,
    });
  }

  async function saveEdit(id: string) {
    setError("");
    setMessage("");
    try {
      await videoService.adminUpdate(id, editDetails);
      setEditingId(null);
      setMessage("Lesson updated.");
      await loadVideos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    }
  }

  async function handleDelete(video: AdminVideo) {
    if (!window.confirm(`Delete "${video.title}"? The video file is removed from storage too.`)) {
      return;
    }

    setError("");
    setMessage("");
    try {
      await videoService.adminDelete(video.id);
      setMessage(`"${video.title}" was deleted.`);
      await loadVideos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the lesson.");
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <h1>Manage Videos</h1>
        <Link to="/">← Back to lessons</Link>
      </header>

      {message && <div className="admin-success" role="status">{message}</div>}
      {error && <div className="admin-error" role="alert">{error}</div>}

      {/* ---------- Upload ---------- */}
      <section className="admin-card">
        <h2>Upload a new lesson</h2>

        <form onSubmit={handleUpload} className="admin-form">
          <label>
            Title
            <input
              value={details.title}
              onChange={(e) => setDetails({ ...details, title: e.target.value })}
              placeholder="e.g. Lesson 1 – The Arabic alphabet"
              required
              minLength={2}
              maxLength={150}
            />
          </label>

          <label>
            Description (optional)
            <textarea
              value={details.description}
              onChange={(e) => setDetails({ ...details, description: e.target.value })}
              maxLength={1000}
              rows={3}
            />
          </label>

          <div className="admin-row">
            <label>
              Section
              <select
                value={details.section}
                onChange={(e) => setDetails({ ...details, section: e.target.value })}
              >
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>

            <label>
              Order in row
              <input
                type="number"
                min={0}
                max={10000}
                value={details.sortOrder}
                onChange={(e) => setDetails({ ...details, sortOrder: Number(e.target.value) })}
              />
            </label>
          </div>

          <label key={`video-${fileInputKey}`}>
            Video file (MP4 or WebM)
            <input
              type="file"
              accept="video/mp4,video/webm"
              onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
              required
            />
          </label>

          <label key={`thumb-${fileInputKey}`}>
            Thumbnail image (optional, 16:9 JPG/PNG/WebP)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setThumbFile(e.target.files?.[0] ?? null)}
            />
          </label>

          <div className="admin-checks">
            <label className="check">
              <input
                type="checkbox"
                checked={details.isPublished}
                onChange={(e) => setDetails({ ...details, isPublished: e.target.checked })}
              />
              Publish now
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={details.isSample}
                onChange={(e) => setDetails({ ...details, isSample: e.target.checked })}
              />
              Free sample (hero "Play Video" — replaces the current sample)
            </label>
          </div>

          {uploading && (
            <div className="admin-progress">
              <span>{progressLabel} {progress}%</span>
              <progress value={progress} max={100} />
            </div>
          )}

          <button type="submit" disabled={uploading}>
            {uploading ? "Uploading... keep this page open" : "Upload lesson"}
          </button>
        </form>
      </section>

      {/* ---------- List ---------- */}
      <section className="admin-card">
        <h2>All lessons ({videos.length})</h2>

        {loadingList ? (
          <p className="muted">Loading...</p>
        ) : videos.length === 0 ? (
          <p className="muted">No lessons yet. Upload your first one above.</p>
        ) : (
          <div className="admin-list">
            {videos.map((video) =>
              editingId === video.id ? (
                <div className="admin-item editing" key={video.id}>
                  <input
                    value={editDetails.title}
                    onChange={(e) => setEditDetails({ ...editDetails, title: e.target.value })}
                  />
                  <textarea
                    value={editDetails.description}
                    rows={2}
                    onChange={(e) => setEditDetails({ ...editDetails, description: e.target.value })}
                  />
                  <div className="admin-row">
                    <select
                      value={editDetails.section}
                      onChange={(e) => setEditDetails({ ...editDetails, section: e.target.value })}
                    >
                      {SECTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={editDetails.sortOrder}
                      onChange={(e) =>
                        setEditDetails({ ...editDetails, sortOrder: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="admin-checks">
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={editDetails.isPublished}
                        onChange={(e) =>
                          setEditDetails({ ...editDetails, isPublished: e.target.checked })
                        }
                      />
                      Published
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={editDetails.isSample}
                        onChange={(e) =>
                          setEditDetails({ ...editDetails, isSample: e.target.checked })
                        }
                      />
                      Free sample
                    </label>
                  </div>
                  <div className="admin-actions">
                    <button type="button" onClick={() => saveEdit(video.id)}>Save</button>
                    <button type="button" className="secondary" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="admin-item" key={video.id}>
                  {video.thumbnailUrl ? (
                    <img src={video.thumbnailUrl} alt="" />
                  ) : (
                    <div className="thumb-placeholder">▶</div>
                  )}
                  <div className="admin-item-info">
                    <strong>{video.title}</strong>
                    <span className="muted">
                      {video.section} · order {video.sortOrder} ·{" "}
                      {new Date(video.createdAtUtc).toLocaleDateString()}
                    </span>
                    <span>
                      {video.isPublished ? (
                        <em className="tag ok">Published</em>
                      ) : (
                        <em className="tag">Hidden</em>
                      )}
                      {video.isSample && <em className="tag sample">Free sample</em>}
                    </span>
                  </div>
                  <div className="admin-actions">
                    <Link to={`/player/${video.id}`}>Watch</Link>
                    <button type="button" className="secondary" onClick={() => startEdit(video)}>
                      Edit
                    </button>
                    <button type="button" className="danger" onClick={() => handleDelete(video)}>
                      Delete
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </section>
    </main>
  );
}
