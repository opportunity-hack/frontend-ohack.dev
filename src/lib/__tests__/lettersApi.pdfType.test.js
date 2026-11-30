import { asPdf } from "../lettersApi";

describe("asPdf", () => {
  it("relabels a PDF blob the server typed as JSON", () => {
    const wrong = new Blob(["%PDF-1.4"], { type: "application/json; charset=utf-8" });
    const fixed = asPdf(wrong);
    expect(fixed.type).toBe("application/pdf");
    expect(fixed.size).toBe(wrong.size);
  });

  it("returns a correctly typed blob unchanged", () => {
    const ok = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    expect(asPdf(ok)).toBe(ok);
  });

  it("passes non-blob data through", () => {
    expect(asPdf(null)).toBeNull();
  });
});
