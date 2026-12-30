import { describe, it, expect } from "vitest";
import { initialLocale } from "./index";

describe("initialLocale", () => {
  it("prefers the saved language everywhere", () => {
    expect(initialLocale("fr", "/overlay", "en-US")).toBe("fr");
  });

  it("follows the browser language on overlay routes", () => {
    expect(initialLocale(null, "/overlay", "ja-JP")).toBe("ja");
    expect(initialLocale(null, "/overlay/some-id", "en-US")).toBe("en");
    expect(initialLocale(null, "/overlay", "nl-NL")).toBe("en");
  });

  it("keeps German as the default outside the overlay", () => {
    expect(initialLocale(null, "/", "en-US")).toBe("de");
    expect(initialLocale(null, "/overlay-editor", "en-US")).toBe("de");
  });
});
