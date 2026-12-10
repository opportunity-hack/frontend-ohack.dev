import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import LevelUpCelebration from "../LevelUpCelebration";
import { STORY_LEVELS } from "../lessons/story/levels";

const mockConfetti = jest.fn(() => null);
jest.mock("next/dynamic", () => () => (props) => mockConfetti(props));

const setReducedMotion = (reduced) => {
  window.matchMedia = jest.fn().mockReturnValue({ matches: reduced });
};

const show = (n, props = {}) =>
  render(
    <LevelUpCelebration
      level={STORY_LEVELS[n - 1]}
      totalLevels={5}
      next={STORY_LEVELS[n] || null}
      onNext={jest.fn()}
      onClose={jest.fn()}
      {...props}
    />
  );

beforeEach(() => {
  mockConfetti.mockClear();
  setReducedMotion(false);
});

describe("LevelUpCelebration", () => {
  test("announces the level as a dialog with a big button to the next one", () => {
    const onNext = jest.fn();
    show(2, { onNext });
    const dialog = screen.getByRole("dialog", { name: "LEVEL 2 UNLOCKED!" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("THE STORY KNOWS YOU NOW!")).toBeInTheDocument();
    const go = screen.getByRole("button", { name: "Go to Level 3 →" });
    expect(go).toHaveFocus();
    fireEvent.click(go);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  test("each level is bigger than the last: more unicorns, more confetti", () => {
    const { unmount } = show(1);
    expect(document.querySelectorAll(".lvl-unicorn")).toHaveLength(1);
    const first = mockConfetti.mock.calls[mockConfetti.mock.calls.length - 1][0].numberOfPieces;
    unmount();
    show(4);
    expect(document.querySelectorAll(".lvl-unicorn")).toHaveLength(4);
    expect(mockConfetti.mock.calls[mockConfetti.mock.calls.length - 1][0].numberOfPieces).toBeGreaterThan(first);
  });

  test("the last level is the finale and shows the AI's story", () => {
    show(5, { story: "Ada and the talking javelina." });
    expect(screen.getByRole("dialog", { name: "LEVEL 5 COMPLETE!" })).toBeInTheDocument();
    expect(screen.getByText("Ada and the talking javelina.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "See my story →" })).toBeInTheDocument();
  });

  test("Escape, the quiet link and a click on the background all close it", () => {
    const onClose = jest.fn();
    show(1, { onClose });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Keep looking at my code" }));
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  test("with reduced motion there is no confetti, and the words are all still there", () => {
    setReducedMotion(true);
    show(3);
    expect(mockConfetti).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "LEVEL 3 UNLOCKED!" })).toBeInTheDocument();
    expect(document.querySelector("style").textContent).toContain("prefers-reduced-motion: reduce");
  });

  test("decorations are hidden from screen readers", () => {
    show(3);
    document
      .querySelectorAll(".lvl-unicorn, .lvl-glitter, .lvl-arc")
      .forEach((el) => expect(el).toHaveAttribute("aria-hidden", "true"));
  });
});
