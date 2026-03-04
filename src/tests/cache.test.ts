import { Cache } from "../cache/cache.js";

describe("Cache", () => {
  it("stores and retrieves a value", () => {
    const cache = new Cache<string>(1000);
    cache.set("key", "value");
    expect(cache.get("key")).toBe("value");
  });

  it("returns undefined for missing keys", () => {
    const cache = new Cache<string>(1000);
    expect(cache.get("missing")).toBeUndefined();
  });

  it("expires entries after TTL", async () => {
    const cache = new Cache<string>(50); // 50ms TTL
    cache.set("key", "value");
    await new Promise((r) => setTimeout(r, 100));
    expect(cache.get("key")).toBeUndefined();
  });

  it("respects per-entry TTL override", async () => {
    const cache = new Cache<string>(5000);
    cache.set("short", "value", 50);
    await new Promise((r) => setTimeout(r, 100));
    expect(cache.get("short")).toBeUndefined();
  });

  it("deletes entries explicitly", () => {
    const cache = new Cache<string>(1000);
    cache.set("key", "value");
    cache.delete("key");
    expect(cache.get("key")).toBeUndefined();
  });

  it("prunes expired entries", async () => {
    const cache = new Cache<string>(50);
    cache.set("a", "1");
    cache.set("b", "2");
    await new Promise((r) => setTimeout(r, 100));
    cache.prune();
    // After prune, store should be empty — verify via get returning undefined
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBeUndefined();
  });
});
