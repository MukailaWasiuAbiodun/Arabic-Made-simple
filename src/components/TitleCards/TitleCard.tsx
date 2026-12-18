import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import "./TitleCard.css";
import type { VideoCard } from "../../services/videoService";

interface TitleCardProps {
  title: string;
  videos: VideoCard[];
  // Called when a locked card is clicked (starts the payment).
  onLockedClick?: () => void;
  // Used for the navbar links, e.g. "grammar" -> #grammar
  anchorId?: string;
}

// One horizontal row of your own lesson videos (replaces the TMDB rows).
const TitleCard = ({ title, videos, onLockedClick, anchorId }: TitleCardProps) => {
  const cardsRef = useRef<HTMLDivElement>(null);

  // Mouse wheel scrolls the row sideways.
  useEffect(() => {
    const el = cardsRef.current;
    if (!el) return;

    function handleWheel(event: WheelEvent) {
      if (!cardsRef.current) return;
      // Leave normal page scrolling alone when the row can't scroll.
      if (cardsRef.current.scrollWidth <= cardsRef.current.clientWidth) return;
      event.preventDefault();
      cardsRef.current.scrollLeft += event.deltaY;
    }

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  return (
    <div className="titlecards" id={anchorId}>
      <h2>{title}</h2>

      {videos.length === 0 ? (
        <p className="empty-row">New lessons are coming soon.</p>
      ) : (
        <div className="card-list" ref={cardsRef}>
          {videos.map((video) => {
            const image = video.thumbnailUrl ? (
              <img
                src={video.thumbnailUrl}
                height={80}
                width={80}
                className="card-image"
                alt={video.title}
                loading="lazy"
              />
            ) : (
              <div className="card-image card-placeholder" aria-hidden="true">
                ▶
              </div>
            );

            if (video.locked) {
              return (
                <button
                  type="button"
                  className="card locked"
                  key={video.id}
                  onClick={onLockedClick}
                  title="Unlock all videos to watch this"
                >
                  {image}
                  <span className="lock-badge" aria-hidden="true">🔒</span>
                  <p>{video.title}</p>
                </button>
              );
            }

            return (
              <Link to={`/player/${video.id}`} className="card" key={video.id}>
                {image}
                {video.isSample && <span className="free-badge">FREE</span>}
                <p>{video.title}</p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TitleCard;
