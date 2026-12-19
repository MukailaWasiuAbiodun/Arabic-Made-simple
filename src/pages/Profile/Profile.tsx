import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../../styles/ams-theme.css";
import "./profile.css";
import Navbar from "../../components/Navbar/Navbar";
import { useUnlockPayment } from "../../hooks/useUnlockPayment";
import {
  formatDate,
  formatDateTime,
  profileService,
  type Profile as ProfileData,
} from "../../services/profileService";

const STATUS_LABELS: Record<string, string> = {
  Paid: "Paid",
  Pending: "Pending",
  Failed: "Failed",
  NeedsReview: "Under review",
};

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

export default function Profile() {
  const navigate = useNavigate();
  const { priceLabel, startPayment, starting, error: payError } = useUnlockPayment();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    profileService
      .get()
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((err) => {
        console.error(err);
        if (active) setError("Could not load your profile. Refresh to try again.");
      });

    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="profile-page">
        <Navbar />
        <main className="profile-main">
          <div className="profile-error" role="alert">{error}</div>
        </main>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="profile-page">
        <Navbar />
        <main className="profile-main">
          <p className="profile-muted">Loading your profile...</p>
        </main>
      </div>
    );
  }

  const { account, access, activity, payments, watching } = profile;
  const progress =
    watching.publishedLessons > 0
      ? Math.round((watching.lessonsWatched / watching.publishedLessons) * 100)
      : 0;

  return (
    <div className="profile-page">
      <Navbar />

      <main className="profile-main">
        {/* ---------- Header ---------- */}
        <section className="profile-header">
          <div className="profile-avatar" aria-hidden="true">{initials(account.fullName)}</div>
          <div>
            <h1>{account.fullName}</h1>
            <p className="profile-muted">{account.email}</p>
            <div className="profile-tags">
              {access.hasFullAccess ? (
                <span className="profile-tag green">Full access</span>
              ) : (
                <span className="profile-tag">Free sample only</span>
              )}
              {account.isAdmin && <span className="profile-tag gold">Admin</span>}
            </div>
          </div>
        </section>

        {/* ---------- Summary stats ---------- */}
        <section className="profile-stats">
          <div className="profile-stat">
            <span className="profile-stat-value">{watching.lessonsWatched}</span>
            <span className="profile-stat-label">
              of {watching.publishedLessons} lessons watched
            </span>
          </div>
          <div className="profile-stat">
            <span className="profile-stat-value">{watching.totalViews}</span>
            <span className="profile-stat-label">total plays</span>
          </div>
          <div className="profile-stat">
            <span className="profile-stat-value">{activity.loginCount}</span>
            <span className="profile-stat-label">sign-ins</span>
          </div>
          <div className="profile-stat">
            <span className="profile-stat-value">{formatDate(account.memberSinceUtc)}</span>
            <span className="profile-stat-label">member since</span>
          </div>
        </section>

        <div className="profile-grid">
          {/* ---------- Account ---------- */}
          <section className="profile-card">
            <h2>Account</h2>
            <dl className="profile-list">
              <dt>Full name</dt>
              <dd>{account.fullName}</dd>
              <dt>Email</dt>
              <dd>
                {account.email}
                {account.emailConfirmed && <span className="profile-ok"> ✓ verified</span>}
              </dd>
              <dt>Registered</dt>
              <dd>{formatDateTime(account.memberSinceUtc)}</dd>
              <dt>Sign-in methods</dt>
              <dd>{account.signInMethods.join(", ") || "-"}</dd>
            </dl>
          </section>

          {/* ---------- Activity ---------- */}
          <section className="profile-card">
            <h2>Activity</h2>
            <dl className="profile-list">
              <dt>Signed in now since</dt>
              <dd>{formatDateTime(activity.lastLoginAtUtc)}</dd>
              <dt>Previous sign-in</dt>
              <dd>{activity.previousLoginAtUtc ? formatDateTime(activity.previousLoginAtUtc) : "This is your first"}</dd>
              <dt>Total sign-ins</dt>
              <dd>{activity.loginCount}</dd>
              <dt>Last lesson watched</dt>
              <dd>
                {watching.history[0]
                  ? `${watching.history[0].title} (${formatDate(watching.history[0].lastWatchedAtUtc)})`
                  : "None yet"}
              </dd>
            </dl>
          </section>

          {/* ---------- Access ---------- */}
          <section className="profile-card">
            <h2>Access</h2>
            {access.hasFullAccess ? (
              <dl className="profile-list">
                <dt>Status</dt>
                <dd className="profile-ok">All lessons unlocked</dd>
                <dt>Unlocked on</dt>
                <dd>{formatDateTime(access.fullAccessSinceUtc)}</dd>
                <dt>Type</dt>
                <dd>Lifetime (one-time payment)</dd>
              </dl>
            ) : (
              <>
                <p className="profile-muted">
                  You can watch the free sample. Unlock every lesson with a one-time payment.
                </p>
                <button
                  type="button"
                  className="profile-button"
                  onClick={startPayment}
                  disabled={starting}
                >
                  {starting ? "Opening Paystack..." : `🔒 Unlock all lessons${priceLabel ? ` – ${priceLabel}` : ""}`}
                </button>
                {payError && <div className="profile-error" role="alert">{payError}</div>}
              </>
            )}
          </section>

          {/* ---------- Progress by section ---------- */}
          <section className="profile-card">
            <h2>Progress</h2>
            <div className="profile-progress">
              <div className="profile-progress-bar">
                <span style={{ width: `${progress}%` }} />
              </div>
              <span className="profile-muted">{progress}% of all lessons watched</span>
            </div>
            <dl className="profile-list">
              {watching.bySection.map((s) => (
                <div key={s.section} className="profile-list-row">
                  <dt>{s.section}</dt>
                  <dd>{s.watched} watched</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        {/* ---------- Payments ---------- */}
        <section className="profile-card">
          <h2>Payments</h2>
          {payments.length === 0 ? (
            <p className="profile-muted">No payments yet.</p>
          ) : (
            <div className="profile-table-wrap">
              <table className="profile-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Method</th>
                    <th>Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.reference}>
                      <td>{formatDateTime(p.paidAtUtc ?? p.createdAtUtc)}</td>
                      <td>₦{p.amountNaira.toLocaleString("en-NG")}</td>
                      <td>
                        <span className={`profile-status ${p.status.toLowerCase()}`}>
                          {STATUS_LABELS[p.status] ?? p.status}
                        </span>
                      </td>
                      <td>{p.channel ?? "-"}</td>
                      <td className="profile-ref">{p.reference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ---------- Watch history ---------- */}
        <section className="profile-card">
          <h2>Lessons watched</h2>
          {watching.history.length === 0 ? (
            <p className="profile-muted">
              You haven't watched any lessons yet. <Link to="/">Start with the free sample</Link>.
            </p>
          ) : (
            <div className="profile-history">
              {watching.history.map((lesson) => (
                <button
                  type="button"
                  key={lesson.videoId}
                  className="profile-history-item"
                  disabled={!lesson.isAvailable}
                  onClick={() => navigate(`/player/${lesson.videoId}`)}
                  title={lesson.isAvailable ? "Watch again" : "This lesson is no longer available"}
                >
                  {lesson.thumbnailUrl ? (
                    <img src={lesson.thumbnailUrl} alt="" />
                  ) : (
                    <span className="profile-thumb" aria-hidden="true">▶</span>
                  )}
                  <span className="profile-history-text">
                    <strong>{lesson.title}</strong>
                    <span className="profile-muted">
                      {lesson.section} · watched {lesson.watchCount}× · last{" "}
                      {formatDateTime(lesson.lastWatchedAtUtc)}
                    </span>
                    <span className="profile-muted">
                      First watched {formatDate(lesson.firstWatchedAtUtc)}
                      {!lesson.isAvailable && " · no longer available"}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <p className="profile-back">
          <Link to="/">← Back to lessons</Link>
        </p>
      </main>
    </div>
  );
}
