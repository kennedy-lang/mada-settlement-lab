import { describe, expect, it } from "vitest";
import { isAllowed } from "@/lib/proxy";

describe("liste blanche du proxy", () => {
  it.each([
    ["submissions"],
    ["submissions", "abc-123"],
    ["submissions", "abc-123", "errors"],
    ["records", "summary"],
    ["stats", "overview"],
    ["organizations"],
    ["audit", "events"],
    ["audit", "verify"],
    ["users", "me"],
    ["admin", "users"],
    ["admin", "organizations"],
  ])("autorise %s", (...segments) => {
    expect(isAllowed(segments)).toBe(true);
  });

  it.each([
    [[]],
    [["admin"]],
    [["admin", "settings"]],
    [["admin", "users", "extra"]],
    [["unknown"]],
    [["submissions", ".."]],
    [["submissions", "%2e%2e"]],
    [["submissions", "a.b"]],
    [["submissions", "a b"]],
    [["admin", "%2e%2e", "audit"]],
    [["login"]],
    [["session"]],
  ])("refuse %j", (segments) => {
    expect(isAllowed(segments)).toBe(false);
  });
});
