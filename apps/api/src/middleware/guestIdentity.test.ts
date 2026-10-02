/** ゲスト識別子が偽装ヘッダーを信用せず、IPv6 のアドレス回転を束ねることを確認する。 */
import type { Request } from "express";
import { describe, expect, it } from "vitest";
import { guestIdentity } from "./guestIdentity.js";

describe("guestIdentity", () => {
  it("ignores a spoofed forwarding header and groups IPv6 addresses", () => {
    const request = {
      ip: "2001:db8:1234:5600::1",
      headers: { "x-forwarded-for": "198.51.100.99" },
      socket: { remoteAddress: "10.0.0.1" },
    } as unknown as Request;
    const otherDevice = {
      ...request,
      ip: "2001:db8:1234:56ff::2",
      headers: { "x-forwarded-for": "203.0.113.5" },
    } as unknown as Request;

    expect(guestIdentity(request)).toBe("guest:2001:db8:1234:5600::/56");
    expect(guestIdentity(otherDevice)).toBe(guestIdentity(request));
    expect(guestIdentity(request)).not.toContain("198.51.100.99");
  });
});
