// Every lesson on ohack.dev/learn. To add one: a folder under ./lessons/ with a
// starting program + levels, one row here, and a system prompt in the backend's
// `LESSONS` (api/learn/learn_service.py). The class passcode decides which
// lesson a student lands in (set when the class is added on /admin/learn), so slugs must match.
import { buildStarterProgram } from "./lessons/story/starter";
import { STORY_LEVELS } from "./lessons/story/levels";

export const LESSONS = {
  story: {
    slug: "story",
    title: "Funny Story Generator",
    eyebrow: "Python · about 45 minutes",
    summary:
      "Build a story generator in Python, one level at a time - then send your details to a real AI with an API call.",
    seoTitle: "Funny Story Generator - Learn Python in Your Browser | Opportunity Hack",
    seoDescription:
      "A hands-on Python lesson that runs in your browser: write a story generator, level up through variables, if/else and random, then make a real API call to an AI model. Built by Opportunity Hack volunteers for classroom workshops.",
    levels: STORY_LEVELS,
    buildStarter: buildStarterProgram,
    storyHeading: "Your AI-written story",
  },
};

export const LESSON_SLUGS = Object.keys(LESSONS);

export const getLesson = (slug) => LESSONS[slug] || null;
