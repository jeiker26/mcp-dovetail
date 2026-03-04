import { getApiToken, buildAuthHeader } from "../auth/token.js";

describe("getApiToken", () => {
  const original = process.env["DOVETAIL_API_TOKEN"];

  afterEach(() => {
    if (original === undefined) {
      delete process.env["DOVETAIL_API_TOKEN"];
    } else {
      process.env["DOVETAIL_API_TOKEN"] = original;
    }
  });

  it("returns the token when set", () => {
    process.env["DOVETAIL_API_TOKEN"] = "test-token-123";
    expect(getApiToken()).toBe("test-token-123");
  });

  it("trims whitespace from token", () => {
    process.env["DOVETAIL_API_TOKEN"] = "  trimmed-token  ";
    expect(getApiToken()).toBe("trimmed-token");
  });

  it("throws when env var is missing", () => {
    delete process.env["DOVETAIL_API_TOKEN"];
    expect(() => getApiToken()).toThrow("DOVETAIL_API_TOKEN");
  });

  it("throws when env var is empty string", () => {
    process.env["DOVETAIL_API_TOKEN"] = "";
    expect(() => getApiToken()).toThrow("DOVETAIL_API_TOKEN");
  });
});

describe("buildAuthHeader", () => {
  it("builds correct Authorization header", () => {
    const headers = buildAuthHeader("my-token");
    expect(headers["Authorization"]).toBe("Bearer my-token");
    expect(headers["Content-Type"]).toBe("application/json");
  });
});
