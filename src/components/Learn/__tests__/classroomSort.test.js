import {
  agoLabel,
  levelColumns,
  needsHelpCount,
  sortClassroom,
  TIER,
} from "../admin/classroomSort";

const NOW = "2026-12-11T18:00:00+00:00";
const ago = (secs) => new Date(Date.parse(NOW) - secs * 1000).toISOString();
const student = (id, over = {}) => ({
  id,
  first_name: id,
  level: 1,
  state: "editing",
  last_error: null,
  error_streak: 0,
  runs: 1,
  stories: 0,
  help: false,
  stuck_seconds: 10,
  joined_at: ago(600),
  last_seen: ago(5),
  active: true,
  ...over,
});
const roster = (students) => ({ server_time: NOW, levels: 5, students });

describe("sortClassroom", () => {
  test("whoever needs help is on top: hand, repeated error, stuck, working, away", () => {
    const rows = sortClassroom(
      roster([
        student("Working"),
        student("Away", { active: false, last_seen: ago(400), help: true }),
        student("Stuck", { stuck_seconds: 400 }),
        student("Errors", { error_streak: 4, state: "error", last_error: { type: "NameError", line: 9 } }),
        student("Hand", { help: true }),
      ])
    );
    expect(rows.map((r) => r.name)).toEqual(["Hand", "Errors", "Stuck", "Working", "Away"]);
    expect(rows.map((r) => r.tier)).toEqual([TIER.HAND, TIER.ERRORS, TIER.STUCK, TIER.WORKING, TIER.AWAY]);
    expect(rows[1].reason).toBe("Same error 4 runs in a row");
    expect(rows[1].errorLabel).toBe("NameError line 9");
    expect(rows[2].reason).toBe("No new level for 7 min");
    expect(needsHelpCount(rows)).toBe(3);
  });

  test("a raised hand from someone who left does not count as needing help", () => {
    const [row] = sortClassroom(roster([student("Gone", { active: false, help: true })]));
    expect(row.tier).toBe(TIER.AWAY);
    expect(row.stateLabel).toBe("Away");
  });

  test("time since the last heartbeat counts toward being stuck", () => {
    const [row] = sortClassroom(roster([student("Quiet", { stuck_seconds: 280, last_seen: ago(30) })]));
    expect(row.tier).toBe(TIER.STUCK);
  });

  test("someone who finished every level is never 'stuck'", () => {
    const [row] = sortClassroom(roster([student("Done", { level: 5, stuck_seconds: 3000 })]));
    expect(row.tier).toBe(TIER.WORKING);
    expect(row.workingOn).toBe("Finished");
  });

  test("two students with the same first name get a number, by join order", () => {
    const rows = sortClassroom(
      roster([
        student("b", { first_name: "Ada", joined_at: ago(100) }),
        student("a", { first_name: "ada", joined_at: ago(300) }),
        student("c", { first_name: "Bo" }),
      ])
    );
    expect(rows.map((r) => r.name).sort()).toEqual(["Ada (2)", "Bo", "ada"]);
  });

  test("working on = the level after the highest one earned", () => {
    const [row] = sortClassroom(roster([student("New", { level: 0 })]));
    expect(row.workingOn).toBe("Level 1");
    expect(row.stateLabel).toBe("Writing code");
  });

  test("tolerates an empty or missing roster", () => {
    expect(sortClassroom(null)).toEqual([]);
    expect(sortClassroom({ students: [] })).toEqual([]);
  });
});

describe("levelColumns", () => {
  test("groups ACTIVE students by the level they are working on", () => {
    const rows = sortClassroom(
      roster([
        student("Zed", { level: 0 }),
        student("Amy", { level: 0 }),
        student("Cy", { level: 4 }),
        student("Fin", { level: 5 }),
        student("Left", { level: 2, active: false }),
      ])
    );
    const columns = levelColumns(rows, 5);
    expect(columns.map((c) => c.label)).toEqual(["Level 1", "Level 2", "Level 3", "Level 4", "Level 5", "Finished"]);
    expect(columns[0].names).toEqual(["Amy", "Zed"]);
    expect(columns[4].names).toEqual(["Cy"]);
    expect(columns[5].names).toEqual(["Fin"]);
    expect(columns[2].names).toEqual([]);
  });
});

test("agoLabel", () => {
  expect(agoLabel(3)).toBe("just now");
  expect(agoLabel(45)).toBe("45s ago");
  expect(agoLabel(600)).toBe("10 min ago");
  expect(agoLabel(null)).toBe("—");
});
