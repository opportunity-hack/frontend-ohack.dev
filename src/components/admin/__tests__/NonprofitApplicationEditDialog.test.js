/**
 * The admin edit dialog offers state as a dropdown, so a corrected state
 * always matches the exact values the table and backend know ("Arizona",
 * never a typed "AZ").
 */

import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import NonprofitApplicationEditDialog from "../NonprofitApplicationEditDialog";

const LEGACY_APPLICATION = {
  id: "app-legacy",
  name: "Alan Turing",
  email: "alan@example.org",
  organization: "Enigma Project",
  idea: "Break down volunteer shift planning.",
  isNonProfit: false,
};

describe("NonprofitApplicationEditDialog state field", () => {
  it("saves a state picked from the dropdown", async () => {
    const onSave = jest.fn();
    render(
      <NonprofitApplicationEditDialog
        open
        onClose={jest.fn()}
        application={LEGACY_APPLICATION}
        onSave={onSave}
      />,
    );

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "State" }));
    fireEvent.click(await screen.findByRole("option", { name: "Arizona" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ id: "app-legacy", state: "Arizona" }),
    );
  });
});
