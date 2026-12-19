import { readFileSync } from "node:fs";
import { LOCAL_PROGRESS_KEY, LocalProgress, emptyProgress as schemaEmpty } from "@cq/schemas";
import { describe, expect, it } from "vitest";
import {
  emptyProgress,
  markTried,
  nextTheme,
  PROGRESS_KEY,
  parseProgress,
  resetProgress,
} from "../src/lib/progress.ts";

describe("progress", () => {
  it("stays in step with the LocalProgress schema", () => {
    expect(PROGRESS_KEY).toBe(LOCAL_PROGRESS_KEY);
    expect(emptyProgress()).toEqual(schemaEmpty());
    const stored = JSON.stringify({
      v: 2,
      tried: ["hooks"],
      read: ["hooks", "2.1.300"],
      weeks: ["2026-W50", "2026-W51"],
      theme: "dark",
    });
    expect(LocalProgress.parse(parseProgress(stored))).toEqual(JSON.parse(stored));
  });

  it("is the key and version the early theme script reads", () => {
    const script = readFileSync(new URL("../public/theme.js", import.meta.url), "utf8");
    expect(script).toContain(`"${LOCAL_PROGRESS_KEY}"`);
    expect(script).toContain(`saved.v === ${emptyProgress().v}`);
  });

  it("migrates version 1, dropping quiz answers", () => {
    const v1 = JSON.stringify({ v: 1, tried: ["hooks"], quiz: { hooks: true }, theme: "dark" });
    expect(parseProgress(v1)).toEqual({ ...emptyProgress(), tried: ["hooks"], theme: "dark" });
  });

  it("starts fresh on unreadable data or another version", () => {
    for (const text of [
      null,
      "",
      "{",
      "[]",
      '"x"',
      JSON.stringify({ v: 3, tried: [] }),
      JSON.stringify({ v: 2, tried: "hooks" }),
    ]) {
      expect(parseProgress(text)).toEqual(emptyProgress());
    }
  });

  it("drops entries that are not valid", () => {
    const text = JSON.stringify({
      v: 2,
      tried: ["hooks", "hooks", "<script>", 3],
      read: ["2.1.300", "Bad Id", "skills", null],
      weeks: ["2026-W51", "2026-W50", "W51", "2026-W51"],
      theme: "pink",
    });
    const parsed = parseProgress(text);
    expect(parsed).toEqual({
      v: 2,
      tried: ["hooks"],
      read: ["2.1.300", "skills"],
      weeks: ["2026-W50", "2026-W51"],
      theme: "system",
    });
    expect(LocalProgress.safeParse(parsed).success).toBe(true);
  });

  it("records each try once", () => {
    const p = markTried(markTried(emptyProgress(), "hooks"), "hooks");
    expect(p.tried).toEqual(["hooks"]);
  });

  it("resets everything but the theme", () => {
    const p = { ...markTried(emptyProgress(), "hooks"), read: ["hooks"], theme: "dark" as const };
    expect(resetProgress(p)).toEqual({ ...emptyProgress(), theme: "dark" });
  });

  it("cycles themes", () => {
    expect(["system", "light", "dark"].map((t) => nextTheme(t as "system"))).toEqual([
      "light",
      "dark",
      "system",
    ]);
  });
});
