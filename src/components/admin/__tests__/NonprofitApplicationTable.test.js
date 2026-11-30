/**
 * Tests for the State column on the admin nonprofit applications table.
 *
 * Organizers need the applicant's state at a glance: half of Opportunity
 * Hack's effort goes to Arizona nonprofits.
 */

import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import NonprofitApplicationTable from "../NonprofitApplicationTable";

const theme = createTheme();

const APPLICATIONS = [
  {
    id: "app-az",
    name: "Ada Lovelace",
    email: "ada@example.org",
    organization: "Analytical Engines Inc",
    idea: "Build a scheduling tool for our volunteers.",
    isNonProfit: true,
    state: "Arizona",
    timestamp: "2026-11-28T10:00:00",
  },
  {
    id: "app-ca",
    name: "Grace Hopper",
    email: "grace@example.org",
    organization: "Compilers United",
    idea: "Track donated computers.",
    isNonProfit: true,
    state: "California",
    timestamp: "2026-11-27T10:00:00",
  },
  {
    id: "app-legacy",
    name: "Alan Turing",
    email: "alan@example.org",
    organization: "Enigma Project",
    idea: "Break down volunteer shift planning.",
    isNonProfit: false,
    // Legacy rows submitted before the state field existed carry no state.
    timestamp: "2026-10-01T10:00:00",
  },
];

const renderTable = () =>
  render(
    <ThemeProvider theme={theme}>
      <NonprofitApplicationTable
        applications={APPLICATIONS}
        orderBy="timestamp"
        order="desc"
        onRequestSort={jest.fn()}
        onEditApplication={jest.fn()}
      />
    </ThemeProvider>
  );

describe("NonprofitApplicationTable state column", () => {
  it("shows each application's state, with a dash for legacy rows", () => {
    renderTable();

    expect(
      screen.getByRole("columnheader", { name: "State" })
    ).toBeInTheDocument();
    expect(screen.getByText("Arizona")).toBeInTheDocument();
    expect(screen.getByText("California")).toBeInTheDocument();
    // The legacy row has no state; its cell shows a dash.
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });
});
