import { vi } from "vitest";
import { getBoard } from "@/lib/api";

describe("api", () => {
  it("explains when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(getBoard()).rejects.toThrow("Could not reach the server");
    vi.unstubAllGlobals();
  });
});
