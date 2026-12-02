/**
 * Guard: every static route under src/pages/admin/ is either in the admin
 * page registry (src/lib/adminPages.js — feeds the nav bar AND the dashboard)
 * or explicitly listed in UNLISTED_ADMIN_ROUTES. /admin/letters shipped
 * without a nav entry because there were two hand-kept lists; this fails the
 * build instead.
 */
const fs = require("fs");
const path = require("path");
const {
  ADMIN_DASHBOARD,
  ADMIN_NAV_GROUPS,
  ADMIN_PAGES,
  UNLISTED_ADMIN_ROUTES,
  findActiveAdminPage,
} = require("../../lib/adminPages");

const ADMIN_DIR = path.join(__dirname, "..", "..", "pages", "admin");

// Static routes only — a `[param]` file or folder is a detail page.
const staticRoutes = (dir, base) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith("[")) return [];
    if (entry.isDirectory()) {
      return staticRoutes(path.join(dir, entry.name), `${base}/${entry.name}`);
    }
    const match = entry.name.match(/^(.+)\.jsx?$/);
    if (!match) return [];
    return [match[1] === "index" ? base : `${base}/${match[1]}`];
  });

describe("admin page registry", () => {
  const routes = staticRoutes(ADMIN_DIR, "/admin");
  const registered = [ADMIN_DASHBOARD, ...ADMIN_PAGES].map((p) => p.path);

  it("lists every static admin route (or marks it unlisted)", () => {
    const known = new Set([...registered, ...UNLISTED_ADMIN_ROUTES]);
    expect(routes.filter((route) => !known.has(route))).toEqual([]);
  });

  it("only points at routes that exist", () => {
    const existing = new Set(routes);
    expect(
      [...registered, ...UNLISTED_ADMIN_ROUTES].filter((p) => !existing.has(p)),
    ).toEqual([]);
  });

  it("has no duplicate paths, and nothing both listed and unlisted", () => {
    const all = [...registered, ...UNLISTED_ADMIN_ROUTES];
    expect(new Set(all).size).toBe(all.length);
  });

  it("gives every page what the nav and the dashboard render", () => {
    ADMIN_PAGES.forEach((page) => {
      expect(page.label).toBeTruthy();
      expect(page.description).toBeTruthy();
      expect(page.Icon).toBeTruthy();
      expect(page.color).toBeTruthy();
    });
  });

  it("resolves the active page by longest matching path", () => {
    expect(findActiveAdminPage("/admin").page).toBe(ADMIN_DASHBOARD);
    expect(findActiveAdminPage("/admin/letters").page.label).toBe(
      "Participation Letters",
    );
    expect(findActiveAdminPage("/admin/letters").group.label).toBe("People");
    expect(findActiveAdminPage("/admin/nonprofit/application").page.label).toBe(
      "Nonprofit Applications",
    );
    expect(findActiveAdminPage("/admin/hackathons/[event_id]").page.label).toBe(
      "Hackathons",
    );
    expect(findActiveAdminPage("/admin/hearts")).toBeNull();
  });

  it("keeps the nav bar to one row of groups", () => {
    expect(ADMIN_NAV_GROUPS.length).toBeLessThanOrEqual(6);
  });
});
