// The Funny Story Generator starting program ("Mini Name in a Book").
//
// LEVELS_1_TO_4 and PROMPT_BUILDER are copied byte for byte from the lesson file
// Greg teaches from (__fixtures__/mini-name-in-a-book-updated.py, lines 20-97 and
// 117-134); starter.test.js fails if they drift. Only the header note, Level 5
// and ethics question 4 differ, because here Level 5 makes a real API call
// instead of printing a prompt to paste into a chat site.
//
// String.raw keeps Python's backslashes exactly as written.

export const STARTER_HEADER = String.raw`# =========================================================
#  MINI NAME IN A BOOK
#  Build your own story generator - just like the real one
#  volunteers built at Opportunity Hack: nameinabook.com
#
#  NO LOGIN NEEDED:
#    Python runs right here in your browser.
#    Level 5 makes a real API call to an AI model.
#
#  HOW TO USE THIS FILE:
#    Level 1: Just run it! Then read the code.
#    Level 2: Follow the TODOs to personalize it.
#    Level 3: Add story themes with if/elif.
#    Level 4: Make it generative with random!
#    Level 5: Send your answers to a real AI with an API call.
# =========================================================

import random
import requests
`;

export const LEVELS_1_TO_4 = String.raw`# ---------------------------------------------------------
# LEVEL 1 - RUN IT  (just press Run, then read this code)
# ---------------------------------------------------------
# input() asks a question and saves the answer in a variable.
# An f-string (the f before the quotes) drops variables
# right into the story using {curly_braces}.

name = input("What is your name? ")

print()
print(f"Once upon a time, {name} discovered a mysterious door")
print(f"behind the school library. On the door, in glowing")
print(f"letters, was one word: {name.upper()}.")
print()

# ---------------------------------------------------------
# LEVEL 2 - MAKE IT YOURS
# ---------------------------------------------------------
# TODO 1: Uncomment these lines (remove the #) and run again.
# TODO 2: Add ONE MORE variable of your own (favorite food?
#         a pet? a superpower?) and work it into the story.

# hometown = input("What city are you from? ")
# hobby = input("What do you love doing? ")
# sidekick = input("Who is your best friend? ")

# print(f"Everyone in {hometown} knew {name} was the best")
# print(f"at {hobby}. But no one - not even {sidekick} -")
# print(f"knew what was waiting behind that door...")
# print()

# ---------------------------------------------------------
# LEVEL 3 - THE "MODEL": input -> rules -> output
# ---------------------------------------------------------
# The real Name in a Book uses an AI model to write stories.
# Before AI, programmers used RULES like these. Uncomment
# and add your own theme!
#
# TODO 3: Add a fourth theme (forest? volcano? candy world?)

# theme = input("Pick a theme - space, ocean, or desert: ").lower()

# if theme == "space":
#     print(f"{name} opened the door and floated into the stars,")
#     print(f"where a friendly comet needed help finding home.")
# elif theme == "ocean":
#     print(f"{name} opened the door and dove into a coral city,")
#     print(f"where the sea turtles had lost their map.")
# elif theme == "desert":
#     print(f"{name} opened the door onto warm Arizona sand,")
#     print(f"where a saguaro cactus whispered an ancient secret.")
# else:
#     print(f"{name} opened the door... and it led right back")
#     print(f"to the library. Some doors need the magic word!")

# ---------------------------------------------------------
# LEVEL 4 - MAKE IT GENERATIVE
# ---------------------------------------------------------
# AI models are exciting because the output is DIFFERENT
# every time. random.choice() gives you a tiny taste of that.
# Run it twice - do you get the same story?
#
# TODO 4: Add your own list of plot twists.

# twist = random.choice([
#     "a talking javelina appeared with a treasure map",
#     "the ground turned into a giant trampoline",
#     "every book in the library began to sing",
# ])

# ending = random.choice([
#     "and that was only the beginning.",
#     "and nothing was ever boring again.",
#     f"and {name} became a legend.",
# ])

# print(f"Suddenly, {twist} - {ending}")
`;

export const PROMPT_BUILDER = String.raw`# Build the prompt from whatever the student actually entered.
# try/except NameError means: if you skipped a level, we just
# leave that detail out instead of crashing.
details = [f"the hero is named {name}"]
try: details.append(f"they are from {hometown}")
except NameError: pass
try: details.append(f"they love {hobby}")
except NameError: pass
try: details.append(f"their best friend is {sidekick}")
except NameError: pass
try: details.append(f"the story is set in a {theme} world")
except NameError: pass

ai_prompt = (
    "Write a short, exciting story for kids (about 6 sentences) "
    "using these details: " + ", ".join(details) + ". "
    "Make it fun and age-appropriate."
)`;

const LEVEL_5_INTRO = String.raw`# ---------------------------------------------------------
# LEVEL 5 - CALL A REAL AI
# ---------------------------------------------------------
# So far YOU wrote every rule. Now let's hand your details
# to an actual AI model and let it write the whole story.
#
# HOW IT WORKS: requests.post() sends your prompt over the
# internet to an API - a server that answers code, not
# people. The server hands your prompt to an AI model and
# sends the story back. This is a REAL API call, the same
# kind real apps make.
#
# THE BIG IDEA: everything you collected above - the name,
# hometown, hobby, sidekick, theme - becomes the PROMPT we
# hand to the AI. Same inputs, but now a real model writes a
# whole unique story instead of your fixed rules.
#
# If the AI is busy or the network blocks it, that's fine:
# your rule-based story from Levels 1-3 above still works!
`;

const ASK_AI = String.raw`def ask_ai(prompt):
    try:
        resp = requests.post(API_URL, json={"prompt": prompt}, timeout=30)
        resp.raise_for_status()
        return resp.json()["story"]
    except Exception:
        return None  # network blocked or server busy - that's OK!
`;

const LEVEL_5_TODO = String.raw`# TODO 5: Remove the # from the six lines below, then press
#         Run. Your code will make a REAL API call!

# print("Sending this prompt to the AI:")
# print(ai_prompt)
# print("Asking the AI to write YOUR story...")
# ai_story = ask_ai(ai_prompt)
# print("--- Your AI-generated story ---")
# print(ai_story or "(AI unavailable right now - try again!)")

# TODO 6: Add one more detail to the details list (a color?
#         a pet?) and run again. Watch how the story changes.
`;

const ETHICS = String.raw`# ---------------------------------------------------------
# THINK ABOUT IT (AI Ethics - talk with your neighbor)
# ---------------------------------------------------------
# 1. You just collected someone's NAME. The real site is used
#    by kids. Where should that data be stored? Who should
#    see it?
# 2. Read your story templates. Do they assume things about
#    the reader? How would you make sure EVERY kid can see
#    themselves in the story? That's why Name in a Book exists.
# 3. Your Level 3 rules can only tell stories YOU wrote.
#    What can an AI model do that rules can't? What could
#    go WRONG when an AI writes stories for kids?
# 4. Level 5 sent your NAME to a server on the internet you
#    don't control. Was that OK? What's different between
#    that and typing your name into a school-approved app?
# =========================================================
`;

/**
 * The full starting program. `apiUrl` is the real endpoint the student's
 * requests.post() call goes to (it differs between test and production).
 */
export function buildStarterProgram({ apiUrl }) {
  return [
    STARTER_HEADER,
    LEVELS_1_TO_4,
    LEVEL_5_INTRO,
    `API_URL = "${apiUrl}"`,
    "",
    ASK_AI,
    PROMPT_BUILDER,
    "",
    LEVEL_5_TODO,
    ETHICS,
  ].join("\n");
}
