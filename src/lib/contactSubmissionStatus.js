// Contact submission statuses shared by the admin list, table and detail
// dialog. The backend may quarantine a submission as "spam" or flag it as
// "suspect" (content scoring); older submissions have no status at all and
// read as "new", and the spam fields are simply absent until the backend
// scoring ships. Nothing here decides what is spam: that is server-side,
// so the browser never blocks or warns a sender.

export const CONTACT_STATUS_OPTIONS = [
  { value: "new", label: "New", color: "warning" },
  // Suspect is the one that needs a human, so it gets the loud color.
  // Spam is already quarantined and stays quiet grey.
  { value: "suspect", label: "Suspect", color: "error" },
  { value: "responded", label: "Responded", color: "success" },
  { value: "spam", label: "Spam", color: "default" },
];

// The admin list opens on the inbox, not on everything: quarantined spam
// is out of the way, suspect stays visible because a person has to judge it.
export const CONTACT_INBOX_FILTER = "inbox";

export const contactStatus = (submission) => submission?.status || "new";

export const contactStatusOption = (status) =>
  CONTACT_STATUS_OPTIONS.find((option) => option.value === status) || null;

export const contactStatusColor = (status) =>
  contactStatusOption(status)?.color || "default";

export const contactStatusLabel = (status) =>
  contactStatusOption(status)?.label ||
  (status ? status.charAt(0).toUpperCase() + status.slice(1) : status);

/**
 * Does a submission belong in the admin list under `filter`?
 * "inbox" (the default) hides only quarantined spam, "all" shows every
 * submission, anything else is an exact status.
 */
export const matchesContactStatusFilter = (submission, filter) => {
  const status = contactStatus(submission);
  if (filter === "all") return true;
  if (filter === CONTACT_INBOX_FILTER) return status !== "spam";
  return status === filter;
};

/**
 * Status chips for the admin list: only statuses actually present, in a
 * stable order (known statuses first, then anything unexpected the backend
 * sends, so a new status is still reachable instead of silently hidden).
 */
export const contactStatusCounts = (submissions) => {
  const counts = {};
  (submissions || []).forEach((submission) => {
    const status = contactStatus(submission);
    counts[status] = (counts[status] || 0) + 1;
  });
  const known = CONTACT_STATUS_OPTIONS.map((option) => option.value);
  const ordered = [
    ...known.filter((status) => counts[status]),
    ...Object.keys(counts)
      .filter((status) => !known.includes(status))
      .sort(),
  ];
  return ordered.map((status) => ({ status, count: counts[status] }));
};

/**
 * Spam evidence to show an admin, or null when the backend sent none
 * (older submissions, or a backend that has not shipped scoring yet).
 * A score of 0 is real evidence, so presence is checked against null.
 */
export const contactSpamSignals = (submission) => {
  if (!submission) return null;
  const reasons = (
    Array.isArray(submission.spamReasons) ? submission.spamReasons : []
  )
    .map((reason) => (typeof reason === "string" ? reason : reason?.code || ""))
    .filter(Boolean);
  const spamScore = submission.spamScore ?? null;
  const recaptchaScore = submission.recaptchaScore ?? null;
  if (!reasons.length && spamScore === null && recaptchaScore === null) {
    return null;
  }
  return { reasons, spamScore, recaptchaScore };
};
