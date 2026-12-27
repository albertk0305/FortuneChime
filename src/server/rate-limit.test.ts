import { expect, it } from "vitest";
import { groupIp } from "./rate-limit.ts";

it("IPv6는 앞 64비트가 같으면 하나로 센다", () => {
  expect(groupIp("2001:db8:1:2:3:4:5:6")).toBe("2001:db8:1:2");
  expect(groupIp("2001:0DB8:1:2::9")).toBe("2001:db8:1:2");
  expect(groupIp("2001:db8::1")).toBe("2001:db8:0:0");
  expect(groupIp("::1")).toBe("0:0:0:0");
  expect(groupIp("::ffff:192.0.2.1")).toBe("192.0.2.1");
  expect(groupIp("192.0.2.1")).toBe("192.0.2.1");
});
