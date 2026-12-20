import { describe, it, expect } from "vitest";
import { escapeHtml, safeHttpsUrl } from "./escape-html";

describe("escapeHtml", () => {
  it("escapes XSS payloads", () => {
    expect(escapeHtml(`<script>alert(1)</script>`)).toBe(
      "&lt;script&gt;alert(1)&lt;/script&gt;"
    );
    expect(escapeHtml(`<img onerror=alert(1) src=x>`)).toBe(
      "&lt;img onerror=alert(1) src=x&gt;"
    );
  });

  it("escapes quotes and ampersands", () => {
    expect(escapeHtml(`Tom & "Jerry" 'ok'`)).toBe(
      "Tom &amp; &quot;Jerry&quot; &#39;ok&#39;"
    );
  });

  it("returns empty string for nullish", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });
});

describe("safeHttpsUrl", () => {
  it("accepts https URLs", () => {
    expect(safeHttpsUrl("https://cdn.example.com/a.jpg")).toBe(
      "https://cdn.example.com/a.jpg"
    );
  });

  it("rejects javascript and data schemes", () => {
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpsUrl("data:text/html,<script>")).toBeNull();
    expect(safeHttpsUrl("http://insecure.example/a.jpg")).toBeNull();
  });

  it("rejects non-strings and empty", () => {
    expect(safeHttpsUrl(null)).toBeNull();
    expect(safeHttpsUrl("")).toBeNull();
    expect(safeHttpsUrl("not a url")).toBeNull();
  });
});
