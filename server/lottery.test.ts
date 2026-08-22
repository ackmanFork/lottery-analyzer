import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { LotteryDraw } from "../drizzle/schema";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

// Mock 数据库存储
let mockDraws: LotteryDraw[] = [];
let nextId = 1;

// Mock db module
vi.mock("./db", () => ({
  getAllLotteryDraws: vi.fn(async () => mockDraws),
  getLotteryDrawsPaginated: vi.fn(async (_sortBy: string, _order: string, page: number, pageSize: number) => {
    const start = (page - 1) * pageSize;
    return {
      data: mockDraws.slice(start, start + pageSize),
      pagination: { page, pageSize, total: mockDraws.length, totalPages: Math.ceil(mockDraws.length / pageSize) },
    };
  }),
  getLotteryDrawById: vi.fn(async (id: number) => mockDraws.find((d) => d.id === id) ?? null),
  getLotteryDrawByNumber: vi.fn(async (num: string) => mockDraws.find((d) => d.drawNumber === num) ?? null),
  createLotteryDraw: vi.fn(async (draw: Partial<LotteryDraw>) => {
    const newDraw = {
      id: nextId++,
      drawNumber: draw.drawNumber ?? "",
      drawDate: draw.drawDate ?? new Date(),
      red1: draw.red1 ?? 0,
      red2: draw.red2 ?? 0,
      red3: draw.red3 ?? 0,
      red4: draw.red4 ?? 0,
      red5: draw.red5 ?? 0,
      red6: draw.red6 ?? 0,
      blue: draw.blue ?? 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as LotteryDraw;
    mockDraws.push(newDraw);
    return newDraw;
  }),
  updateLotteryDraw: vi.fn(async (id: number, data: Partial<LotteryDraw>) => {
    const idx = mockDraws.findIndex((d) => d.id === id);
    if (idx === -1) throw new Error("Not found");
    mockDraws[idx] = { ...mockDraws[idx], ...data } as LotteryDraw;
    return mockDraws[idx];
  }),
  deleteLotteryDraw: vi.fn(async (id: number) => {
    mockDraws = mockDraws.filter((d) => d.id !== id);
  }),
}));

vi.mock("./lotteryDataService", () => ({
  loadLotteryDataset: vi.fn(async () => ({
    draws: mockDraws.map((draw) => ({
      drawNumber: draw.drawNumber,
      drawDate: draw.drawDate.toISOString().slice(0, 10),
      red1: draw.red1,
      red2: draw.red2,
      red3: draw.red3,
      red4: draw.red4,
      red5: draw.red5,
      red6: draw.red6,
      blue: draw.blue,
    })),
    source: "database",
    sourceLabel: "测试数据库",
    fetchedAt: "2026-08-22T00:00:00.000Z",
    databaseRecords: mockDraws.length,
    sufficientForLongWindow: false,
  })),
}));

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
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as TrpcContext["res"],
  };
}

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as TrpcContext["res"],
  };
}

describe("lottery API", () => {
  beforeEach(() => {
    mockDraws = [];
    nextId = 1;
  });

  it("should create a lottery draw with valid data", async () => {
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
    expect(result.drawNumber).toBe("24001");
    expect(result.blue).toBe(8);
  });

  it("should reject duplicate red balls", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.lottery.create({
        drawNumber: "2024002",
        drawDate: "2024-01-02",
        red1: 1,
        red2: 1,
        red3: 10,
        red4: 15,
        red5: 20,
        red6: 25,
        blue: 8,
      })
    ).rejects.toThrow("6个红球号码不能重复");
  });

  it("should reject invalid draw number format", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.lottery.create({
        drawNumber: "abc",
        drawDate: "2024-01-01",
        red1: 1,
        red2: 5,
        red3: 10,
        red4: 15,
        red5: 20,
        red6: 25,
        blue: 8,
      })
    ).rejects.toThrow();
  });

  it("should reject invalid date format", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.lottery.create({
        drawNumber: "2024001",
        drawDate: "invalid-date",
        red1: 1,
        red2: 5,
        red3: 10,
        red4: 15,
        red5: 20,
        red6: 25,
        blue: 8,
      })
    ).rejects.toThrow();
  });

  it("should reject an impossible calendar date", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.lottery.create({
        drawNumber: "2024002",
        drawDate: "2024-02-30",
        red1: 1,
        red2: 5,
        red3: 10,
        red4: 15,
        red5: 20,
        red6: 25,
        blue: 8,
      })
    ).rejects.toThrow();
  });

  it("should auto-sort red balls in ascending order", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.create({
      drawNumber: "2024003",
      drawDate: "2024-01-03",
      red1: 25,
      red2: 1,
      red3: 15,
      red4: 10,
      red5: 5,
      red6: 20,
      blue: 8,
    });

    expect(result.red1).toBe(1);
    expect(result.red2).toBe(5);
    expect(result.red3).toBe(10);
    expect(result.red4).toBe(15);
    expect(result.red5).toBe(20);
    expect(result.red6).toBe(25);
  });

  it("should update a draw and preserve sorted red balls", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    await caller.lottery.create({
      drawNumber: "2024004",
      drawDate: "2024-01-04",
      red1: 1,
      red2: 5,
      red3: 10,
      red4: 15,
      red5: 20,
      red6: 25,
      blue: 8,
    });

    const result = await caller.lottery.update({ id: 1, red1: 18, drawDate: "2024-01-05" });

    expect([result.red1, result.red2, result.red3, result.red4, result.red5, result.red6]).toEqual([5, 10, 15, 18, 20, 25]);
    expect(result.drawDate.toISOString().slice(0, 10)).toBe("2024-01-05");
  });

  it("should reject a duplicate red ball during partial update", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    await caller.lottery.create({
      drawNumber: "2024005",
      drawDate: "2024-01-05",
      red1: 1,
      red2: 5,
      red3: 10,
      red4: 15,
      red5: 20,
      red6: 25,
      blue: 8,
    });

    await expect(caller.lottery.update({ id: 1, red1: 5 })).rejects.toThrow("6个红球号码不能重复");
  });

  it("should list lottery draws with pagination", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.list({
      sortBy: "date",
      order: "desc",
      page: 1,
      pageSize: 10,
    });

    expect(result).toBeDefined();
    expect(result.data).toBeDefined();
    expect(result.pagination).toBeDefined();
  });

  it("should provide unified analysis from the shared historical dataset", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.analysis({ trendLimit: 50 });

    expect(result.stats.totalDraws).toBe(0);
    expect(result.redFrequency.frequency[1]).toBe(0);
    expect(result.blueFrequency.frequency[1]).toBe(0);
    expect(result.trend).toEqual([]);
    expect(result.dataset.sourceLabel).toBe("测试数据库");
  });

  it("should delete a lottery draw", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Create first
    await caller.lottery.create({
      drawNumber: "2024010",
      drawDate: "2024-01-10",
      red1: 2,
      red2: 8,
      red3: 14,
      red4: 20,
      red5: 26,
      red6: 32,
      blue: 5,
    });

    const result = await caller.lottery.delete({ id: 1 });
    expect(result.success).toBe(true);
  });

  it("should reject unauthenticated update and delete", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.lottery.update({ id: 1, blue: 8 })).rejects.toThrow();
    await expect(caller.lottery.delete({ id: 1 })).rejects.toThrow();
  });

  it("should reject unauthenticated create", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.lottery.create({
        drawNumber: "2024099",
        drawDate: "2024-01-01",
        red1: 1,
        red2: 5,
        red3: 10,
        red4: 15,
        red5: 20,
        red6: 25,
        blue: 8,
      })
    ).rejects.toThrow();
  });
});
