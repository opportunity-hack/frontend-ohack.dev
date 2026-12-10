// Pure helpers for the teacher's live view (/admin/learn): who needs help
// first, what to call two students with the same first name, and who is
// working on which level. No React, no clock reads — `server_time` from the
// roster payload is the only "now", so the list can't disagree with the server.

export const ERROR_STREAK_ALERT = 3; // the same error this many runs in a row
export const STUCK_AFTER_SECONDS = 5 * 60; // no new level for this long

export const TIER = { HAND: 0, ERRORS: 1, STUCK: 2, WORKING: 3, AWAY: 4 };

const STATE_LABELS = {
  editing: "Writing code",
  running: "Running",
  answering: "Answering a question",
  error: "Has an error",
  idle: "Away",
};

const seconds = (later, earlier) => {
  const a = Date.parse(later);
  const b = Date.parse(earlier);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, Math.round((a - b) / 1000)) : null;
};

export function agoLabel(secs) {
  if (secs === null || secs === undefined) return "—";
  if (secs < 10) return "just now";
  if (secs < 90) return `${secs}s ago`;
  if (secs < 5400) return `${Math.round(secs / 60)} min ago`;
  return `${Math.round(secs / 3600)} h ago`;
}

/** "Ada", "Ada (2)" — numbered by join order when a first name repeats. */
function displayNames(students) {
  const seen = {};
  const totals = {};
  students.forEach((s) => {
    const key = String(s.first_name || "").trim().toLowerCase();
    totals[key] = (totals[key] || 0) + 1;
  });
  const names = {};
  students.forEach((s) => {
    const key = String(s.first_name || "").trim().toLowerCase();
    seen[key] = (seen[key] || 0) + 1;
    names[s.id] = totals[key] > 1 && seen[key] > 1 ? `${s.first_name} (${seen[key]})` : s.first_name;
  });
  return names;
}

function tierFor(student, stuckSeconds, totalLevels) {
  if (!student.active) return { tier: TIER.AWAY, reason: "" };
  if (student.help) return { tier: TIER.HAND, reason: "Raised hand" };
  if (student.error_streak >= ERROR_STREAK_ALERT) {
    return { tier: TIER.ERRORS, reason: `Same error ${student.error_streak} runs in a row` };
  }
  if (student.level < totalLevels && stuckSeconds >= STUCK_AFTER_SECONDS) {
    return { tier: TIER.STUCK, reason: `No new level for ${Math.round(stuckSeconds / 60)} min` };
  }
  return { tier: TIER.WORKING, reason: "" };
}

/**
 * The roster, ready to render: each student gets `name`, `tier`, `reason`,
 * `workingOn` ("Level 3" / "Finished"), `stateLabel`, `errorLabel`,
 * `seenLabel`, sorted so whoever needs help is on top.
 */
export function sortClassroom(roster) {
  if (!roster || !Array.isArray(roster.students)) return [];
  const totalLevels = roster.levels || 5;
  const byJoin = roster.students
    .slice()
    .sort((a, b) => String(a.joined_at || "").localeCompare(String(b.joined_at || "")) || String(a.id).localeCompare(String(b.id)));
  const names = displayNames(byJoin);
  const rows = byJoin.map((s) => {
    const sinceSeen = seconds(roster.server_time, s.last_seen);
    const stuck = (s.stuck_seconds || 0) + (sinceSeen || 0);
    const { tier, reason } = tierFor(s, stuck, totalLevels);
    const err = s.last_error;
    return {
      ...s,
      name: names[s.id] || "Student",
      tier,
      reason,
      stuckSeconds: stuck,
      workingOn: s.level >= totalLevels ? "Finished" : `Level ${s.level + 1}`,
      stateLabel: s.active ? STATE_LABELS[s.state] || "Writing code" : "Away",
      errorLabel: err ? `${err.type}${err.line ? ` line ${err.line}` : ""}` : "",
      seenLabel: agoLabel(sinceSeen),
    };
  });
  const within = (a, b) => {
    if (a.tier === TIER.ERRORS) return b.error_streak - a.error_streak;
    if (a.tier === TIER.STUCK) return b.stuckSeconds - a.stuckSeconds;
    return 0;
  };
  return rows.sort((a, b) => a.tier - b.tier || within(a, b) || a.name.localeCompare(b.name));
}

/** Columns for the level strip: active students by the level they're working on. */
export function levelColumns(rows, totalLevels) {
  const columns = Array.from({ length: totalLevels + 1 }, (_, i) => ({
    key: i,
    label: i < totalLevels ? `Level ${i + 1}` : "Finished",
    names: [],
  }));
  rows
    .filter((r) => r.tier !== TIER.AWAY)
    .forEach((r) => columns[Math.min(Math.max(r.level || 0, 0), totalLevels)].names.push(r.name));
  columns.forEach((c) => c.names.sort((a, b) => a.localeCompare(b)));
  return columns;
}

export const needsHelpCount = (rows) => rows.filter((r) => r.tier <= TIER.STUCK).length;
