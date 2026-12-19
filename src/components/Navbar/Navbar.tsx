import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import "./navbar.css";
import "./notifications.css";
import logo from "../../assets/brand/ams-logo.svg";
import searchIcon from "../../assets/icons/search-icon-png-29-white.png";
import whitenotificationbell from "../../assets/icons/whitenotificationbell.png";
import profileImage from "../../assets/icons/profileImage.jpg";
import caretDownWhiteIcon from "../../assets/icons/caretDownWhiteIcon.png";
import { useAuth } from "../../context/AuthContext";
import { useNewVideoNotifications } from "../../hooks/useNewVideoNotifications";
import SearchBox from "../Search/SearchBox";
import type { VideoCard } from "../../services/videoService";

interface NavbarProps {
  // Latest uploads (the "New videos" row). The bell counts the ones not seen yet.
  newVideos?: VideoCard[];
  // Every lesson on the page, for the search box.
  allVideos?: VideoCard[];
  // What happens when a lesson in the bell list or search results is clicked.
  onVideoClick?: (video: VideoCard) => void;
}

// Bell and count badge styles are set here directly, so they always apply
// even if another stylesheet styles <button> elements.
const bellStyle: CSSProperties = {
  position: "relative",
  display: "flex",
  alignItems: "center",
  background: "transparent",
  border: "none",
  padding: 0,
  cursor: "pointer",
};

const badgeStyle: CSSProperties = {
  position: "absolute",
  top: -7,
  right: -9,
  minWidth: 18,
  height: 18,
  padding: "0 5px",
  borderRadius: 9,
  background: "#16a34a",
  color: "#fff",
  fontSize: 11,
  fontWeight: 700,
  lineHeight: "18px",
  textAlign: "center",
  boxShadow: "0 0 0 2px rgba(0, 0, 0, 0.6)",
};

// Scrolls to a row on the home page (ids set in Home.tsx).
function scrollToRow(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

const Navbar = ({ newVideos = [], allVideos = [], onVideoClick }: NavbarProps) => {
  const navRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const { unseen, markAllSeen } = useNewVideoNotifications(user?.id, newVideos);
  const [panelOpen, setPanelOpen] = useState(false);
  // What the open panel lists (kept after the count is cleared).
  const [panelVideos, setPanelVideos] = useState<VideoCard[]>([]);

  useEffect(() => {
    function handleScroll() {
      if (!navRef.current) return;

      if (window.scrollY >= 80) {
        navRef.current.classList.add("nav-dark");
      } else {
        navRef.current.classList.remove("nav-dark");
      }
    }

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close the bell panel when clicking anywhere else.
  useEffect(() => {
    if (!panelOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setPanelOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [panelOpen]);

  function toggleNotifications() {
    if (panelOpen) {
      setPanelOpen(false);
      return;
    }

    // Show what's new, then clear the count.
    setPanelVideos(unseen);
    setPanelOpen(true);
    markAllSeen();
  }

  function handleVideoClick(video: VideoCard) {
    setPanelOpen(false);
    if (onVideoClick) onVideoClick(video);
    else navigate(`/player/${video.id}`);
  }

  // Signs out through SecureAuthApi (replaces the old Firebase logout).
  async function handleSignOut() {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  }

  const count = unseen.length;

  return (
    <div className="navbar">
      <div ref={navRef} className="navbar-left">
        <img
          src={logo}
          alt="Arabic Made Simple"
          className="logo"
          // Round brand logo: fixed square size so older navbar.css sizes can't stretch it.
          style={{ width: 64, height: 64, objectFit: "contain", cursor: "pointer" }}
          onClick={() => navigate("/")}
        />
        <ul>
          <li onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Home</li>
          <li onClick={() => scrollToRow("grammar")}>Courses</li>
          <li onClick={() => scrollToRow("grammar")}>Grammar</li>
          <li onClick={() => scrollToRow("vocabulary")}>Vocabulary</li>
          <li onClick={() => scrollToRow("semantics")}>Semantics</li>
        </ul>
      </div>

      <div className="navbar-right">
        {/* Search every lesson on the site */}
        <SearchBox videos={allVideos} onSelect={handleVideoClick} iconSrc={searchIcon} />
        <p style={{ cursor: "pointer" }} onClick={() => scrollToRow("new-videos")}>
          New videos
        </p>

        <div className="notif-wrapper" ref={notifRef}>
          <button
            type="button"
            className="notif-bell"
            style={bellStyle}
            onClick={toggleNotifications}
            aria-label={count > 0 ? `${count} new lessons` : "Notifications"}
            title={count > 0 ? `${count} new lesson${count === 1 ? "" : "s"}` : "No new lessons"}
          >
            <img src={whitenotificationbell} alt="" className="icons" height={20} width={20} />
            {count > 0 && (
              <span className="notif-badge" style={badgeStyle}>
                {count > 9 ? "9+" : count}
              </span>
            )}
          </button>

          {panelOpen && (
            <div className="notif-panel" role="dialog" aria-label="New lessons">
              <h4>New lessons</h4>

              {panelVideos.length === 0 ? (
                <p className="notif-empty">You're all caught up. New uploads will show here.</p>
              ) : (
                panelVideos.map((video) => (
                  <button
                    type="button"
                    key={video.id}
                    className="notif-item"
                    onClick={() => handleVideoClick(video)}
                  >
                    {video.thumbnailUrl ? (
                      <img src={video.thumbnailUrl} alt="" />
                    ) : (
                      <span className="notif-thumb" aria-hidden="true" />
                    )}
                    <span className="notif-item-text">
                      <strong>
                        {video.locked ? "🔒 " : ""}
                        {video.title}
                      </strong>
                      <span>
                        {video.section} · {new Date(video.createdAtUtc).toLocaleDateString()}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="navbar-profile">
          <img
            src={profileImage}
            alt="My profile"
            title="My profile"
            className="profile"
            height={20}
            width={20}
            style={{ cursor: "pointer" }}
            onClick={() => navigate("/profile")}
          />
          <img src={caretDownWhiteIcon} alt="" className="caret" height={20} width={20} />
          <div className="dropdown">
            <p onClick={() => navigate("/profile")}>My Profile</p>
            {user?.isAdmin && (
              <p onClick={() => navigate("/admin")}>Manage Videos</p>
            )}
            <p onClick={handleSignOut}>Sign Out of AMS</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Navbar;
