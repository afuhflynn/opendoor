import { describe, expect, it } from "vitest";
import {
  assertSafeHttpUrl,
  inspectHttpUrl,
  isSafeHttpUrl,
  SsrfError,
} from "@/lib/research/ssrf";

describe("SSRF guard", () => {
  it("accepts ordinary public http(s) URLs", () => {
    expect(isSafeHttpUrl("https://example.com/fellowship")).toBe(true);
    expect(isSafeHttpUrl("http://opportunities.cameroon.org/2027")).toBe(true);
  });

  it("rejects non-http protocols", () => {
    expect(isSafeHttpUrl("ftp://example.com/file")).toBe(false);
    expect(isSafeHttpUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,hello")).toBe(false);
  });

  it("rejects localhost and loopback", () => {
    expect(isSafeHttpUrl("http://localhost:3000/admin")).toBe(false);
    expect(isSafeHttpUrl("http://127.0.0.1:8080")).toBe(false);
    expect(isSafeHttpUrl("http://[::1]/")).toBe(false);
  });

  it("rejects private and link-local ranges including cloud metadata", () => {
    expect(isSafeHttpUrl("http://10.0.0.5/")).toBe(false);
    expect(isSafeHttpUrl("http://172.16.4.2/")).toBe(false);
    expect(isSafeHttpUrl("http://192.168.1.1/")).toBe(false);
    expect(isSafeHttpUrl("http://169.254.169.254/latest/meta-data")).toBe(
      false,
    );
    expect(isSafeHttpUrl("http://[fc00::1]/")).toBe(false);
  });

  it("rejects malformed and over-long URLs", () => {
    expect(isSafeHttpUrl("not a url")).toBe(false);
    expect(isSafeHttpUrl("")).toBe(false);
    expect(isSafeHttpUrl(`https://example.com/${"a".repeat(2100)}`)).toBe(
      false,
    );
  });

  it("rejects embedded credentials", () => {
    expect(isSafeHttpUrl("https://user:pass@example.com/")).toBe(false);
  });

  it("returns a reason and throwing variant raises SsrfError", () => {
    const result = inspectHttpUrl("http://127.0.0.1/");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/internal|private/i);
    expect(() => assertSafeHttpUrl("file:///x")).toThrow(SsrfError);
  });
});
