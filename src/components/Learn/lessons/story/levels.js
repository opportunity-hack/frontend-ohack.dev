// Levels for the Funny Story Generator lesson.
//
// A level is EARNED when the variables it teaches exist after a run that ended
// without an error (public/learn/runner.py reports the names — never values).
// Level 5 is earned when a real story came back from the AI.
//
// `marker` is text from the starting program; the level rail scrolls the
// editor to it. `hype` and `shout` feed the level-up celebration.

export const STORY_LEVELS = [
  {
    n: 1,
    title: "Run it",
    dare: "Press Run and type your name. That's it - you're a programmer.",
    marker: "LEVEL 1 - RUN IT",
    needs: { all: ["name"] },
    shout: "YOU RAN REAL PYTHON!",
    hype: "Your code asked a question, remembered the answer and wrote a story with it.",
    emoji: "🚀",
  },
  {
    n: 2,
    title: "Make it yours",
    dare: "Remove the # from the Level 2 lines so the story knows your city, hobby and best friend.",
    marker: "LEVEL 2 - MAKE IT YOURS",
    needs: { all: ["hometown", "hobby", "sidekick"] },
    shout: "THE STORY KNOWS YOU NOW!",
    hype: "Three new variables, three new facts. Nobody else has this exact story.",
    emoji: "🌈",
  },
  {
    n: 3,
    title: "Add rules",
    dare: "Turn on the Level 3 lines so the story changes with the theme you pick.",
    marker: "LEVEL 3 - THE",
    needs: { all: ["theme"] },
    shout: "YOUR CODE MAKES DECISIONS!",
    hype: "if / elif / else - you just taught your program to choose.",
    emoji: "🦄",
  },
  {
    n: 4,
    title: "Make it random",
    dare: "Turn on the Level 4 lines and run it twice. Is the story the same?",
    marker: "LEVEL 4 - MAKE IT GENERATIVE",
    needs: { any: ["twist", "ending"] },
    shout: "A NEW STORY EVERY TIME!",
    hype: "Random choices make it generative - even YOU can't predict the ending.",
    emoji: "🎲",
  },
  {
    n: 5,
    title: "Call a real AI",
    dare: "Remove the # from the TODO 5 lines. Your code will make a REAL API call.",
    marker: "LEVEL 5 - CALL A REAL AI",
    needs: { story: true },
    shout: "YOU CALLED A REAL AI!",
    hype: "Your Python sent a prompt across the internet and an AI model answered. That is exactly how real apps work.",
    emoji: "🏆",
  },
];

/**
 * Which levels this run earned.
 * @param {{ok: boolean, names: string[]}} report  from runner.py
 * @param {boolean} storyReturned  a real story came back during this run
 * @returns {number[]} level numbers, ascending
 */
export function earnedLevels(levels, report, storyReturned) {
  const names = new Set((report && report.names) || []);
  const clean = Boolean(report && report.ok);
  return levels
    .filter((level) => {
      const { all, any, story } = level.needs;
      if (story) return Boolean(storyReturned);
      if (!clean) return false;
      if (all) return all.every((n) => names.has(n));
      if (any) return any.some((n) => names.has(n));
      return false;
    })
    .map((level) => level.n);
}

/** The first level not yet earned (what the rail dares the student to try). */
export function nextLevel(levels, earned) {
  const done = new Set(earned);
  return levels.find((level) => !done.has(level.n)) || null;
}
