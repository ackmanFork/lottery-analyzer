import { describe, expect, it, beforeAll } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import * as db from "./db";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };

  return ctx;
}

function createPublicContext(): TrpcContext {
  return {
    user: undefined,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

describe("lottery API", () => {
  let testDrawId: number;

  it("should create a lottery draw", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.create({
      drawNumber: "2024001",
      drawDate: "2024-01-01",
      red1: 1,
      red2: 5,
      red3: 10,
      red4: 15,
      red5: 20,
      red6: 25,
      blue: 8,
    });

    expect(result).toBeDefined();
    expect(result.drawNumber).toBe("2024001");
    expect(result.red1).toBe(1);
    expect(result.blue).toBe(8);
    testDrawId = result.id;
  });

  it("should list lottery draws", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.list({
      sortBy: "date",
      order: "desc",
    });

    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
  });

  it("should get red ball frequency", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.redBallFrequency();

    expect(result).toBeDefined();
    expect(typeof result).toBe("object");
    // 检查是否包含1-33的号码
    expect(result[1]).toBeDefined();
    expect(result[33]).toBeDefined();
  });

  it("should get blue ball frequency", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.blueBallFrequency();

    expect(result).toBeDefined();
    expect(typeof result).toBe("object");
    // 检查是否包含1-16的号码
    expect(result[1]).toBeDefined();
    expect(result[16]).toBeDefined();
  });

  it("should get trend data", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.trend({ limit: 10 });

    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeLessThanOrEqual(10);
  });

  it("should update a lottery draw", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.update({
      id: testDrawId,
      blue: 10,
    });

    expect(result).toBeDefined();
    expect(result.blue).toBe(10);
  });

  it("should delete a lottery draw", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.delete({
      id: testDrawId,
    });

    expect(result.success).toBe(true);
  });
});
