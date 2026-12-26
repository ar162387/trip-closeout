import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { fromAnotherSite, keyFrom, planAllowed } = await import("./guard");
const request = (headers: Record<string, string>) => new Request("http://localhost:3000/api", { headers });
afterEach(() => vi.unstubAllEnvs());

describe("connecting to Claude", () => {
  it("blocks requests from other websites", () => {
    expect(fromAnotherSite(request({ host: "localhost:3000", origin: "https://other.example" }))).toBe(true);
    expect(fromAnotherSite(request({ host: "localhost:3000", origin: "http://localhost:3000" }))).toBe(false);
  });
  it("allows a Claude plan only in development on this computer", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(planAllowed(request({ host: "localhost:3000" }))).toBe(true);
    expect(planAllowed(request({ host: "demo.example" }))).toBe(false);
    vi.stubEnv("NODE_ENV", "production");
    expect(planAllowed(request({ host: "localhost:3000" }))).toBe(false);
  });
  it("ignores a missing or malformed key", () => {
    expect(keyFrom(request({}))).toBeNull();
    expect(keyFrom(request({ "x-claude-key": "has a space in it" }))).toBeNull();
    expect(keyFrom(request({ "x-claude-key": "test-key-12345" }))).toBe("test-key-12345");
  });
});
