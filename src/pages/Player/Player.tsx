import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import "../../styles/ams-theme.css";
import "./player.css";
import BackArrowIcon from "../../assets/icons/BackArrowIcon.png";
import { ApiRequestError } from "../../services/authService";
import { videoService } from "../../services/videoService";

// Used only until you upload a video and tick "Free sample" on the Admin page.
// Put the file at my-app/public/videos/sample.mp4, or set VITE_SAMPLE_VIDEO_URL in .env.
const LOCAL_SAMPLE_URL: string =
  import.meta.env.VITE_SAMPLE_VIDEO_URL || "/videos/sample.mp4";

interface PlayerState {
  name: string;
  section: string;
  published: string;
  url: string;
}

const Player = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();

  const isLocalSample = id === "sample";

  const [video, setVideo] = useState<PlayerState | null>(
    isLocalSample
      ? { name: "Free Sample Lesson", section: "Sample", published: "", url: LOCAL_SAMPLE_URL }
      : null
  );
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isLocalSample) return;

    let active = true;

    // The API only returns a link if this lesson is free or the user has paid.
    videoService
      .getPlayable(id)
      .then((data) => {
        if (!active) return;
        setVideo({
          name: data.title,
          section: data.section,
          published: data.createdAtUtc,
          url: data.url,
        });
      })
      .catch((err) => {
        if (!active) return;

        if (err instanceof ApiRequestError && err.status === 403) {
          setLocked(true);
          return;
        }

        console.error(err);
        setError(err instanceof Error ? err.message : "Could not load this lesson.");
      });

    return () => {
      active = false;
    };
  }, [id, isLocalSample]);

  // Not paid yet: back to the home page, where the unlock button is.
  if (locked) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="player">
      <img
        src={BackArrowIcon}
        alt="back"
        height={30}
        width={30}
        className="back-icon"
        onClick={() => {
          navigate(-1);
        }}
      />
      <div className="video-container">
        {video ? (
          <video
            key={video.url}
            controls
            autoPlay
            controlsList="nodownload"
            onContextMenu={(e) => e.preventDefault()}
            width="100%"
            height="100%"
          >
            <source src={video.url} />
          </video>
        ) : (
          <p style={{ color: "#b3b3b3" }}>{error || "Loading lesson..."}</p>
        )}
      </div>

      <div className="playerinfo">
        <p className="published"> {video?.published.slice(0, 10)}</p>
        <p className="name">{video?.name}</p>
        <p className="type">{video?.section}</p>
      </div>
    </div>
  );
};

export default Player;
