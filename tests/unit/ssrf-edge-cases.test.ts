import { describe, expect, it } from "vitest";
import {
  assertSafeHttpUrl,
  inspectHttpUrl,
  isSafeHttpUrl,
  MAX_URL_LENGTH,
  SsrfError,
} from "@/lib/research/ssrf";

describe("SSRF guard boundaries", () => {
  it.each([
    "http://0.0.0.0/",
    "http://100.64.0.1/",
    "http://100.127.255.255/",
    "http://172.31.255.255/",
    "http://192.0.0.1/",
    "http://198.18.0.1/",
    "http://198.19.255.255/",
    "http://224.0.0.1/",
    "http://255.255.255.255/",
    "http://[::]/",
    "http://[fd12:3456::1]/",
    "http://[fe80::1]/",
  ])("rejects reserved address %s", (url) => {
    expect(isSafeHttpUrl(url)).toBe(false);
  });

  it.each([
    "http://100.63.255.255/",
    "http://100.128.0.1/",
    "http://172.15.255.255/",
    "http://172.32.0.1/",
    "http://198.17.0.1/",
    "http://198.20.0.1/",
    "http://223.255.255.255/",
    "https://[2606:4700:4700::1111]/",
  ])("accepts public address beside reserved ranges %s", (url) => {
    expect(isSafeHttpUrl(url)).toBe(true);
  });

  it.each([
    "http://2130706433/",
    "http://0x7f000001/",
    "http://127.1/",
    "http://LOCALHOST/",
    "http://metadata.google.internal/",
    "http://metadata/",
    "javascript:alert(1)",
  ])("rejects normalized local hosts and unsafe protocols %s", (url) => {
    expect(isSafeHttpUrl(url)).toBe(false);
  });

  it.fails("rejects IPv4-mapped IPv6 loopback (known gap)", () => {
    expect(isSafeHttpUrl("http://[::ffff:127.0.0.1]/")).toBe(false);
  });

  it.fails("rejects internal hostnames with a trailing dot (known gap)", () => {
    expect(isSafeHttpUrl("http://localhost./")).toBe(false);
  });

  it.each([
    null,
    undefined,
    42,
    {},
    [],
    "   ",
  ])("rejects non-string or blank input %j", (input) => {
    expect(inspectHttpUrl(input)).toEqual({
      ok: false,
      reason: "Enter a URL.",
    });
  });

  it("accepts the maximum URL length and rejects one character more", () => {
    const prefix = "https://example.com/";
    const url = prefix + "a".repeat(MAX_URL_LENGTH - prefix.length);
    expect(isSafeHttpUrl(url)).toBe(true);
    expect(isSafeHttpUrl(url.concat("a"))).toBe(false);
  });

  it("returns a parsed URL for trimmed input and exposes a stable error code", () => {
    expect(assertSafeHttpUrl("  https://example.com/path  ").href).toBe(
      "https://example.com/path",
    );
    const error = new SsrfError("blocked");
    expect(error).toMatchObject({
      name: "SsrfError",
      code: "SSRF_BLOCKED",
      message: "blocked",
    });
    expect(isSafeHttpUrl("https://:password@example.com/")).toBe(false);
  });
});
