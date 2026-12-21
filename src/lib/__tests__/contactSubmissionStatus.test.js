/**
 * Admin contact list statuses. The rule that matters: the default inbox
 * hides only quarantined spam. Suspect stays visible, because a person
 * has to judge it, and a submission with no status (everything sent
 * before scoring) is still new.
 */
import {
  CONTACT_INBOX_FILTER,
  contactSpamSignals,
  contactStatusColor,
  contactStatusCounts,
  contactStatusLabel,
  matchesContactStatusFilter,
} from "../contactSubmissionStatus";

const submissions = [
  { id: "1", status: "new" },
  { id: "2" },
  { id: "3", status: "suspect" },
  { id: "4", status: "responded" },
  { id: "5", status: "spam" },
  { id: "6", status: "spam" },
];

const idsUnder = (filter) =>
  submissions
    .filter((sub) => matchesContactStatusFilter(sub, filter))
    .map((sub) => sub.id);

describe("matchesContactStatusFilter", () => {
  it("keeps suspect in the default inbox and hides only spam", () => {
    expect(idsUnder(CONTACT_INBOX_FILTER)).toEqual(["1", "2", "3", "4"]);
  });

  it("opens the quarantine on the spam filter", () => {
    expect(idsUnder("spam")).toEqual(["5", "6"]);
  });

  it("treats a missing status as new", () => {
    expect(idsUnder("new")).toEqual(["1", "2"]);
  });

  it("shows everything under all", () => {
    expect(idsUnder("all")).toHaveLength(6);
  });

  it("keeps an unknown backend status visible in the inbox", () => {
    expect(
      matchesContactStatusFilter({ status: "archived" }, CONTACT_INBOX_FILTER),
    ).toBe(true);
  });
});

describe("contactStatusCounts", () => {
  it("orders the chips and counts missing statuses as new", () => {
    expect(contactStatusCounts(submissions)).toEqual([
      { status: "new", count: 2 },
      { status: "suspect", count: 1 },
      { status: "responded", count: 1 },
      { status: "spam", count: 2 },
    ]);
  });

  it("shows no spam chip before the backend sends any", () => {
    expect(contactStatusCounts([{ status: "new" }, {}])).toEqual([
      { status: "new", count: 2 },
    ]);
    expect(contactStatusCounts([])).toEqual([]);
    expect(contactStatusCounts(undefined)).toEqual([]);
  });

  it("puts an unknown status last instead of dropping it", () => {
    expect(
      contactStatusCounts([{ status: "archived" }, { status: "spam" }]),
    ).toEqual([
      { status: "spam", count: 1 },
      { status: "archived", count: 1 },
    ]);
  });
});

describe("labels and colors", () => {
  it("makes suspect loud and spam quiet", () => {
    expect(contactStatusLabel("suspect")).toBe("Suspect");
    expect(contactStatusLabel("spam")).toBe("Spam");
    expect(contactStatusColor("suspect")).toBe("error");
    expect(contactStatusColor("spam")).toBe("default");
    expect(contactStatusColor("new")).toBe("warning");
    expect(contactStatusColor("responded")).toBe("success");
  });

  it("falls back cleanly for an unknown status", () => {
    expect(contactStatusLabel("archived")).toBe("Archived");
    expect(contactStatusColor("archived")).toBe("default");
  });
});

describe("contactSpamSignals", () => {
  it("returns null when the backend sent no evidence", () => {
    expect(contactSpamSignals({ status: "new" })).toBeNull();
    expect(contactSpamSignals({ spamReasons: [] })).toBeNull();
    expect(contactSpamSignals(null)).toBeNull();
  });

  it("keeps a score of 0, which is evidence too", () => {
    expect(contactSpamSignals({ spamScore: 0, recaptchaScore: 0 })).toEqual({
      reasons: [],
      spamScore: 0,
      recaptchaScore: 0,
    });
  });

  it("reads reason codes and drops junk", () => {
    expect(
      contactSpamSignals({
        spamScore: 8,
        recaptchaScore: 0.3,
        spamReasons: ["honeypot_filled", { code: "fast_submit" }, "", null],
      }),
    ).toEqual({
      reasons: ["honeypot_filled", "fast_submit"],
      spamScore: 8,
      recaptchaScore: 0.3,
    });
  });
});
