import { earnedLevels, nextLevel, STORY_LEVELS } from "../lessons/story/levels";

const run = (names, ok = true) => ({ ok, names });

describe("story lesson levels", () => {
  test("Level 1 needs only a clean run that asked for the name", () => {
    expect(earnedLevels(STORY_LEVELS, run(["name"]), false)).toEqual([1]);
  });

  test("Level 2 needs all three of hometown, hobby and sidekick", () => {
    expect(earnedLevels(STORY_LEVELS, run(["name", "hometown", "hobby"]), false)).toEqual([1]);
    expect(earnedLevels(STORY_LEVELS, run(["name", "hometown", "hobby", "sidekick"]), false)).toEqual([1, 2]);
  });

  test("Level 4 needs either random variable", () => {
    expect(earnedLevels(STORY_LEVELS, run(["name", "theme", "twist"]), false)).toEqual([1, 3, 4]);
    expect(earnedLevels(STORY_LEVELS, run(["name", "ending"]), false)).toEqual([1, 4]);
  });

  test("a run that ended in an error earns nothing", () => {
    expect(earnedLevels(STORY_LEVELS, run(["name", "hometown", "hobby", "sidekick"], false), false)).toEqual([]);
    expect(earnedLevels(STORY_LEVELS, null, false)).toEqual([]);
  });

  test("Level 5 is earned only when a real story came back", () => {
    const all = ["name", "hometown", "hobby", "sidekick", "theme", "twist", "ai_story", "ask_ai"];
    expect(earnedLevels(STORY_LEVELS, run(all), false)).toEqual([1, 2, 3, 4]);
    expect(earnedLevels(STORY_LEVELS, run(all), true)).toEqual([1, 2, 3, 4, 5]);
  });

  test("nextLevel is the first one not yet earned", () => {
    expect(nextLevel(STORY_LEVELS, []).n).toBe(1);
    expect(nextLevel(STORY_LEVELS, [1, 3]).n).toBe(2);
    expect(nextLevel(STORY_LEVELS, [1, 2, 3, 4, 5])).toBeNull();
  });
});
