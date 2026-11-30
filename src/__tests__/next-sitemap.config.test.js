/** @jest-environment node */
const path = require("path");

const cfg = require("../../next-sitemap.config.js");
const { isMatch } = require(
  path.join(process.cwd(), "node_modules/next-sitemap/dist/cjs/utils/matcher.js")
);

const isExcluded = (p) => isMatch([p], cfg.exclude);

describe("next-sitemap.config exclude", () => {
  it.each([
    "/admin/blog",
    "/admin/nonprofit/application",
    "/signup2",
    "/store/cart",
    "/cert",
    "/judge/overview",
    "/nonprofit/Tranquility Trail Animal Sanctuary",
    "/project/abc",
    "/hack/fall-2026/judging",
  ])("excludes %s", (p) => {
    expect(isExcluded(p)).toBe(true);
  });

  it.each(["/nonprofits", "/nonprofit-grants", "/projects", "/hack/2026_fall", "/about", "/"])(
    "keeps %s",
    (p) => {
      expect(isExcluded(p)).toBe(false);
    }
  );
});

describe("next-sitemap.config lastmod/robots", () => {
  it("disables autoLastmod", () => {
    expect(cfg.autoLastmod).toBe(false);
  });

  it("transform output has a loc but no lastmod", async () => {
    const result = await cfg.transform(cfg, "/about");
    expect(result.loc).toBe("/about");
    expect(result).not.toHaveProperty("lastmod");
  });
});

describe("next-sitemap.config transform priorities", () => {
  it.each([
    ["/", 1.0],
    ["/about", 1.0],
    ["/hack", 1.0],
  ])("gives %s priority %s", async (path, priority) => {
    const result = await cfg.transform(cfg, path);
    expect(result.priority).toBe(priority);
  });

  it("gives the host form the same priority as the other apply pages", async () => {
    const result = await cfg.transform(cfg, "/hack/request");
    expect(result.priority).toBe(0.8);
  });

  it("no longer gives the dead /hackathons listing top priority", async () => {
    const result = await cfg.transform(cfg, "/hackathons");
    expect(result.priority).not.toBe(1.0);
  });
});
