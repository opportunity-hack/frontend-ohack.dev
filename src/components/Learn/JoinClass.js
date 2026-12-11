import React, { useState } from "react";
import { joinClass, learnErrorCode, learnErrorMessage } from "../../lib/learnApi";
import { saveSession } from "./learnSession";

const fieldStyle = {
  width: "100%",
  padding: "12px 14px",
  fontSize: 17,
  fontFamily: "inherit",
  color: "var(--ink)",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 8,
};
const labelStyle = { display: "block", fontSize: 14.5, fontWeight: 600, marginBottom: 6 };

function joinFailureMessage(err) {
  const code = learnErrorCode(err);
  if (code === "disabled") return "This class activity is turned off right now. Ask your teacher.";
  if (!err || !err.status) {
    return "We couldn't reach the class server. Check the internet connection and try again.";
  }
  return learnErrorMessage(err, "That didn't work. Please try again.");
}

/**
 * "Join your class": first name + the passcode on the board. The passcode is
 * checked by the server (never in this page) and decides the class and lesson.
 */
export default function JoinClass({ onJoined, notice, heading = "Join your class" }) {
  const [firstName, setFirstName] = useState("");
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = firstName.trim().length > 0 && passcode.trim().length > 0 && !busy;

  const submit = async (event) => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError("");
    try {
      const result = await joinClass({ firstName: firstName.trim(), passcode });
      onJoined(saveSession(result));
    } catch (err) {
      setError(joinFailureMessage(err));
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="ohx-card"
      style={{ padding: "26px 28px", maxWidth: 460 }}
      aria-labelledby="learn-join-heading"
    >
      <h2 id="learn-join-heading" className="ohx-display" style={{ fontSize: 26, margin: 0 }}>
        {heading}
      </h2>
      {notice && (
        <p role="status" style={{ margin: "10px 0 0", fontSize: 15, color: "var(--brand)" }}>
          {notice}
        </p>
      )}
      <div style={{ marginTop: 18 }}>
        <label htmlFor="learn-first-name" style={labelStyle}>
          Your first name
        </label>
        <input
          id="learn-first-name"
          type="text"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          maxLength={30}
          autoComplete="off"
          autoCapitalize="words"
          style={fieldStyle}
        />
      </div>
      <div style={{ marginTop: 14 }}>
        <label htmlFor="learn-passcode" style={labelStyle}>
          Class passcode
        </label>
        <input
          id="learn-passcode"
          type="text"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          maxLength={200}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby="learn-passcode-help"
          style={fieldStyle}
        />
        <p id="learn-passcode-help" style={{ margin: "6px 0 0", fontSize: 13.5, color: "var(--muted)" }}>
          Your teacher will share it. Capital letters don't matter.
        </p>
      </div>
      {error && (
        <p role="alert" style={{ margin: "14px 0 0", fontSize: 15, color: "var(--danger)" }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        className="ohx-btn ohx-btn--primary"
        disabled={!ready}
        style={{ marginTop: 18, width: "100%", justifyContent: "center", opacity: ready ? 1 : 0.55 }}
      >
        {busy ? "Joining…" : "Join"}
      </button>
      <p style={{ margin: "16px 0 0", fontSize: 13.5, lineHeight: 1.5, color: "var(--muted)" }}>
        Your first name and the level you're on are shown to your teacher during class and deleted
        within a day. Your code and stories are never saved.
      </p>
      <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.5, color: "var(--muted)" }}>
        This passcode is shared with the class. It keeps casual visitors out; it is not a password.
      </p>
    </form>
  );
}
