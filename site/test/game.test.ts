import { LocalProgress } from "@cq/schemas";
import { describe, expect, it } from "vitest";
import {
  badgeList,
  badgesOf,
  bestStreakOf,
  type Catalog,
  isoWeek,
  levelOf,
  nextDemoOf,
  recordVisit,
  streakOf,
  XP,
  xpOf,
} from "../src/lib/game.ts";
import { emptyProgress } from "../src/lib/progress.ts";

const catalog: Catalog = {
  sections: [
    { id: "build", label: "Build", demoIds: ["hooks", "skills"] },
    { id: "config", label: "Configure", demoIds: ["memory"] },
    { id: "empty", label: "Empty", demoIds: [] },
  ],
  newest: "2.1.400",
};
const progress = (p: Partial<LocalProgress>): LocalProgress => ({ ...emptyProgress(), ...p });

describe("next example", () => {
  it("follows the sidebar order, finishing a started section first", () => {
    expect(nextDemoOf(progress({}), catalog)).toBe("hooks");
    expect(nextDemoOf(progress({ tried: ["hooks"] }), catalog)).toBe("skills");
    expect(nextDemoOf(progress({ tried: ["memory"] }), catalog)).toBe("hooks");
  });
  it("is undefined once every example is tried", () => {
    expect(nextDemoOf(progress({ tried: ["hooks", "skills", "memory"] }), catalog)).toBeUndefined();
  });
});

describe("xp", () => {
  it("counts reads, demos and completed sections", () => {
    const p = progress({ read: ["hooks", "2.1.400", "2.1.399"], tried: ["memory", "hooks"] });
    expect(xpOf(p, catalog)).toBe(XP.feature + 2 * XP.release + 2 * XP.demo + XP.section);
  });

  it("ignores tries of demos no longer published", () => {
    expect(xpOf(progress({ tried: ["gone"] }), catalog)).toBe(0);
  });
});

describe("levels", () => {
  it("climbs at fixed thresholds", () => {
    expect(levelOf(0)).toMatchObject({ number: 1, name: "Newcomer", next: 100 });
    expect(levelOf(99).number).toBe(1);
    expect(levelOf(100)).toMatchObject({ number: 2, name: "Explorer", min: 100, next: 300 });
    expect(levelOf(99_999)).toMatchObject({ number: 5, name: "Expert", next: undefined });
  });
});

describe("weeks", () => {
  it("uses ISO weeks", () => {
    expect(isoWeek(new Date("2026-12-19T12:00:00Z"))).toBe("2026-W51");
    expect(isoWeek(new Date("2027-01-01T00:00:00Z"))).toBe("2026-W53");
    expect(isoWeek(new Date("2024-12-30T00:00:00Z"))).toBe("2025-W01");
  });

  it("counts the current streak from this week or last week", () => {
    const now = new Date("2026-12-19T12:00:00Z");
    expect(streakOf(["2026-W49", "2026-W50", "2026-W51"], now)).toBe(3);
    expect(streakOf(["2026-W49", "2026-W50"], now)).toBe(2);
    expect(streakOf(["2026-W48", "2026-W49"], now)).toBe(0);
    expect(streakOf(["2026-W52", "2026-W53", "2027-W01"], new Date("2027-01-05T00:00:00Z"))).toBe(
      3,
    );
  });

  it("finds the best streak", () => {
    expect(bestStreakOf([])).toBe(0);
    expect(bestStreakOf(["2026-W01", "2026-W02", "2026-W05", "2026-W06", "2026-W07"])).toBe(3);
  });
});

describe("badges", () => {
  it("lists one badge per section with demos", () => {
    const ids = badgeList(catalog).map((b) => b.id);
    expect(ids).toEqual([
      "first-demo",
      "section-build",
      "section-config",
      "all-demos",
      "up-to-date",
      "streak-4",
      "streak-12",
    ]);
  });

  it("awards what the facts show", () => {
    expect(badgesOf(emptyProgress(), catalog).size).toBe(0);
    const p = progress({
      tried: ["hooks", "skills", "memory"],
      read: ["2.1.400"],
      weeks: ["2026-W01", "2026-W02", "2026-W03", "2026-W04"],
    });
    expect([...badgesOf(p, catalog)].sort()).toEqual(
      [
        "all-demos",
        "first-demo",
        "section-build",
        "section-config",
        "streak-4",
        "up-to-date",
      ].sort(),
    );
  });
});

describe("recordVisit", () => {
  const now = new Date("2026-12-19T12:00:00Z");

  it("records the week and the read once", () => {
    const once = recordVisit(emptyProgress(), { readId: "hooks", now });
    expect(once).toMatchObject({ read: ["hooks"], weeks: ["2026-W51"] });
    expect(recordVisit(once, { readId: "hooks", now })).toBe(once);
    expect(LocalProgress.safeParse(once).success).toBe(true);
  });

  it("keeps the last 52 weeks", () => {
    const weeks = Array.from({ length: 52 }, (_, i) => `2025-W${String(i + 1).padStart(2, "0")}`);
    const p = recordVisit(progress({ weeks }), { now });
    expect(p.weeks).toHaveLength(52);
    expect(p.weeks.at(-1)).toBe("2026-W51");
    expect(p.weeks[0]).toBe("2025-W02");
  });
});
