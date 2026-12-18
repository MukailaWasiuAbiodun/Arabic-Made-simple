import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../../styles/ams-theme.css";
import "./Home.css";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import ArabWoman from "../../assets/images/ArabWoman.png";
import playIcon from "../../assets/icons/playIcon.png";
import InfoIcon from "../../assets/icons/InfoIcon.png";
import TitleCard from "../../components/TitleCards/TitleCard";
import { useAuth } from "../../context/AuthContext";
import { useUnlockPayment } from "../../hooks/useUnlockPayment";
import { videoService, type VideoCatalog } from "../../services/videoService";

// "Grammar" -> "grammar", "New videos" -> "new-videos" (navbar anchors)
const anchorOf = (name: string) => name.toLowerCase().replace(/\s+/g, "-");

const Home = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { priceLabel, startPayment, starting, error } = useUnlockPayment();

  const [catalog, setCatalog] = useState<VideoCatalog | null>(null);
  const [catalogError, setCatalogError] = useState("");

  useEffect(() => {
    let active = true;

    videoService
      .getCatalog()
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch((err) => {
        console.error(err);
        if (active) setCatalogError("Could not load the lessons. Refresh to try again.");
      });

    return () => {
      active = false;
    };
  }, []);

  // Everything except the free sample is locked until payment is confirmed.
  const locked = !user?.hasFullAccess;

  const sections = catalog?.sections ?? [];
  const newVideos = sections.find((s) => s.name === "New videos");
  const otherSections = sections.filter((s) => s.name !== "New videos");

  // Every lesson once (a lesson appears in its section AND in "New videos").
  const allVideos = Array.from(
    new Map(sections.flatMap((s) => s.videos).map((v) => [v.id, v])).values()
  );

  // Hero "Play Video": your free sample from S3, or the local file until you upload one.
  function playSample() {
    navigate(catalog?.sample ? `/player/${catalog.sample.id}` : "/player/sample");
  }

  function showMoreVideos() {
    document.getElementById("grammar")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="home">
      <Navbar
        newVideos={newVideos?.videos ?? []}
        allVideos={allVideos}
        onVideoClick={(video) =>
          video.locked ? startPayment() : navigate(`/player/${video.id}`)
        }
      />

      <div className="hero">
        <img src={ArabWoman} alt="hero" height={500} width={400} className="banner-img" />
        <div className="hero-caption">
          <h1>
            Welcome to Arabic Made Simple <br />
            ...for the Non-speakers
          </h1>
          <p>
            Discover the beauty of the Arabic language with our comprehensive courses and resources.
            Whether you're a beginner or looking to enhance your skills, we have something for everyone.
            Join our community and start your journey to fluency today!
          </p>

          <div className="hero-btns">
            {/* Free sample: always playable */}
            <button className="btn" onClick={playSample}>
              <img src={playIcon} alt="" />
              Play Video
            </button>
            <button className="btn dark-btn" onClick={showMoreVideos}>
              {" "}
              <img src={InfoIcon} alt="" />
              More Videos
            </button>

            {locked && (
              <button
                className="btn unlock-btn"
                onClick={startPayment}
                disabled={starting}
              >
                🔒 {starting
                  ? "Opening Paystack..."
                  : `Unlock All Videos${priceLabel ? ` – ${priceLabel}` : ""}`}
              </button>
            )}
          </div>

          {locked && (
            <p className="unlock-note">
              You're watching the free sample. Make a one-time payment to unlock every lesson.
            </p>
          )}

          {error && (
            <div className="unlock-error" role="alert">
              {error}
            </div>
          )}

          {newVideos && (
            <TitleCard
              title="New videos"
              anchorId="new-videos"
              videos={newVideos.videos}
              onLockedClick={startPayment}
            />
          )}
        </div>
      </div>

      <div className="more-cards">
        {catalogError && (
          <div className="unlock-error" role="alert">
            {catalogError}
          </div>
        )}

        {!catalog && !catalogError && <p className="loading-lessons">Loading lessons...</p>}

        {otherSections.map((section) => (
          <TitleCard
            key={section.name}
            title={section.name}
            anchorId={anchorOf(section.name)}
            videos={section.videos}
            onLockedClick={startPayment}
          />
        ))}
      </div>
      <Footer />
    </div>
  );
};

export default Home;
