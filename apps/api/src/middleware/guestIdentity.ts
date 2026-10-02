/** ゲスト向けレート制限に使う識別子を、Express が解決した接続元 IP から作る。 */
import type { Request } from "express";
import { ipKeyGenerator } from "express-rate-limit";

/** Use Express's proxy-aware IP; group IPv6 addresses to limit address rotation. */
export function guestIdentity(req: Request): string {
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  return "guest:" + ipKeyGenerator(ip);
}
