# =========================================================
#  MINI NAME IN A BOOK
#  Build your own story generator - just like the real one
#  volunteers built at Opportunity Hack: nameinabook.com
#
#  NO LOGIN NEEDED:
#    Python runs at kodewick.com/en/compiler/python/
#    The AI step runs at duck.ai (free, no account)
#
#  HOW TO USE THIS FILE:
#    Level 1: Just run it! Then read the code.
#    Level 2: Follow the TODOs to personalize it.
#    Level 3: Add story themes with if/elif.
#    Level 4: Make it generative with random!
#    Level 5: Turn your answers into a prompt for a real AI.
# =========================================================

import random

# ---------------------------------------------------------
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

# ---------------------------------------------------------
# LEVEL 5 - CALL A REAL AI
# ---------------------------------------------------------
# So far YOU wrote every rule. Now let's hand your details
# to an actual AI model and let it write the whole story.
#
# HOW IT WORKS NOW: there is no API key and no code that
# talks to the internet. Python builds the prompt and prints
# it. You copy it into Duck.ai (duck.ai - free, no account,
# no login) and the model writes your story there.
#
# THE BIG IDEA: everything you collected above - the name,
# hometown, hobby, sidekick, theme - becomes the PROMPT we
# hand to the AI. Same inputs, but now a real model writes a
# whole unique story instead of your fixed rules.
#
# If Duck.ai is blocked on the school network, that's fine:
# your rule-based story from Levels 1-3 above still works!

# Build the prompt from whatever the student actually entered.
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
)

print()
print("=========================================================")
print("YOUR PROMPT FOR THE AI - copy everything between the lines")
print("into Duck.ai (duck.ai) and press Enter:")
print("---------------------------------------------------------")
print(ai_prompt)
print("=========================================================")
print()

# TODO 5: Add one more detail to `details` (a favorite color?
#         a pet?) and run again. Watch how the story changes.

# ---------------------------------------------------------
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
# 4. Level 5 no longer sends your name to a server from code,
#    but you still paste it into Duck.ai yourself. Duck.ai
#    needs no account and keeps chats on your device only,
#    but the words still go to a model run by someone else.
#    Was that OK? What's different between that and typing
#    your name into a school-approved app?
# =========================================================
