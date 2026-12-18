import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { VideoCard } from "../../services/videoService";

interface SearchBoxProps {
  // Every lesson on the home page (all rows).
  videos: VideoCard[];
  // What happens when a result is chosen (play it, or start the payment if locked).
  onSelect: (video: VideoCard) => void;
  // The navbar's existing search icon.
  iconSrc: string;
}

const MAX_RESULTS = 8;

// Lower-case and strip accents / Arabic harakat (vowel marks), and unify
// alef/ta-marbuta/ya forms, so the same word matches however it is typed.
function normalize(text: string | null | undefined): string {
  return (text ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[\u0623\u0625\u0622]/g, "\u0627")
    .replace(/\u0629/g, "\u0647")
    .replace(/\u0649/g, "\u064A")
    .toLowerCase()
    .trim();
}

// Higher score = better match. 0 = no match.
function score(video: VideoCard, words: string[]): number {
  const title = normalize(video.title);
  const description = normalize(video.description);
  const section = normalize(video.section);

  let total = 0;
  for (const word of words) {
    if (title.startsWith(word)) total += 6;
    else if (title.includes(word)) total += 4;
    else if (section.includes(word)) total += 2;
    else if (description.includes(word)) total += 1;
    else return 0; // every word must match somewhere
  }
  return total;
}

export default function SearchBox({ videos, onSelect, iconSrc }: SearchBoxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];

    return videos
      .map((video) => ({ video, score: score(video, words) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RESULTS)
      .map((r) => r.video);
  }, [videos, query]);

  // Focus the box when it opens.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Close when clicking anywhere else.
  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        close();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  function close() {
    setOpen(false);
    setQuery("");
    setHighlight(0);
  }

  function choose(video: VideoCard) {
    close();
    onSelect(video);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight((h) => Math.min(h + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (event.key === "Enter" && results[highlight]) {
      event.preventDefault();
      choose(results[highlight]);
    }
  }

  return (
    <div ref={wrapperRef} style={styles.wrapper}>
      {open ? (
        <div style={styles.inputBox}>
          <img src={iconSrc} alt="" style={styles.inputIcon} />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlight(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search lessons..."
            aria-label="Search lessons"
            style={styles.input}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Search lessons"
          title="Search lessons"
          style={styles.iconButton}
        >
          <img src={iconSrc} alt="" style={styles.icon} />
        </button>
      )}

      {open && query.trim() !== "" && (
        <div style={styles.panel} role="listbox" aria-label="Search results">
          {results.length === 0 ? (
            <p style={styles.empty}>No lessons match "{query.trim()}".</p>
          ) : (
            results.map((video, index) => (
              <button
                type="button"
                key={video.id}
                role="option"
                aria-selected={index === highlight}
                onMouseEnter={() => setHighlight(index)}
                onClick={() => choose(video)}
                style={{
                  ...styles.result,
                  background: index === highlight ? "#262626" : "transparent",
                }}
              >
                {video.thumbnailUrl ? (
                  <img src={video.thumbnailUrl} alt="" style={styles.thumb} />
                ) : (
                  <span style={styles.thumb} aria-hidden="true" />
                )}
                <span style={styles.text}>
                  <strong style={styles.title}>
                    {video.locked ? "\u{1F512} " : ""}
                    {video.title}
                  </strong>
                  <span style={styles.meta}>
                    {video.section}
                    {video.isSample ? " \u00B7 Free" : ""}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// Styles are inline so other stylesheets (e.g. global <button>/<input> rules)
// can't change how the search box looks.
const styles: Record<string, CSSProperties> = {
  wrapper: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },
  iconButton: {
    display: "flex",
    alignItems: "center",
    background: "transparent",
    border: "none",
    padding: 0,
    margin: 0,
    width: "auto",
    cursor: "pointer",
  },
  icon: {
    width: 20,
    height: 20,
  },
  inputBox: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 10px",
    background: "rgba(0, 0, 0, 0.75)",
    border: "1px solid #e5e5e5",
    borderRadius: 4,
  },
  inputIcon: {
    width: 16,
    height: 16,
    flexShrink: 0,
  },
  input: {
    width: 200,
    background: "transparent",
    border: "none",
    outline: "none",
    color: "#fff",
    fontSize: 14,
    fontFamily: "inherit",
    padding: 0,
    margin: 0,
    height: "auto",
  },
  panel: {
    position: "absolute",
    top: "calc(100% + 10px)",
    right: 0,
    width: 320,
    maxHeight: 400,
    overflowY: "auto",
    background: "#191919",
    border: "1px solid #2a2a2a",
    borderRadius: 6,
    boxShadow: "0 10px 30px rgba(0, 0, 0, 0.6)",
    zIndex: 6,
    textAlign: "left",
  },
  empty: {
    padding: "16px 14px",
    margin: 0,
    color: "#8a8a8a",
    fontSize: 13,
  },
  result: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 14px",
    margin: 0,
    border: "none",
    borderBottom: "1px solid #222",
    borderRadius: 0,
    color: "#e5e5e5",
    textAlign: "left",
    cursor: "pointer",
    fontFamily: "inherit",
    fontSize: 13,
  },
  thumb: {
    width: 64,
    aspectRatio: "16 / 9",
    objectFit: "cover",
    borderRadius: 3,
    flexShrink: 0,
    background: "#2a2a2a",
    display: "block",
  },
  text: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    minWidth: 0,
  },
  title: {
    fontSize: 13,
    fontWeight: 500,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  meta: {
    fontSize: 11,
    color: "#8a8a8a",
  },
};
