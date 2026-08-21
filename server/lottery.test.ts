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
  getRedBallFrequency: vi.fn(async () => {
    const frequency: Record<number, number> = {};
    for (let i = 1; i <= 33; i++) frequency[i] = 0;
    mockDraws.forEach((draw) => {
      [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6].forEach((n) => {
        frequency[n] = (frequency[n] || 0) + 1;
      });
    });
    return { frequency, totalDraws: mockDraws.length };
  }),
  getBlueBallFrequency: vi.fn(async () => {
    const frequency: Record<number, number> = {};
    for (let i = 1; i <= 16; i++) frequency[i] = 0;
    mockDraws.forEach((draw) => {
      frequency[draw.blue] = (frequency[draw.blue] || 0) + 1;
    });
    return { frequency, totalDraws: mockDraws.length };
  }),
  getNumberTrend: vi.fn(async (limit: number) => mockDraws.slice(0, limit)),
  getLotteryStats: vi.fn(async () => ({
    totalDraws: mockDraws.length,
    latestDraw: mockDraws[0] ?? null,
    dateRange: mockDraws.length > 0 ? { from: mockDraws[mockDraws.length - 1].drawDate, to: mockDraws[0].drawDate } : null,
  })),
  getMissingAnalysis: vi.fn(async () => ({ red: {}, blue: {}, drawCount: 0 })),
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
    expect(result.drawNumber).toBe("2024001");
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

  it("should get red ball frequency", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.redBallFrequency();

    expect(result).toBeDefined();
    expect(result.frequency).toBeDefined();
    expect(result.totalDraws).toBeDefined();
  });

  it("should get blue ball frequency", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.lottery.blueBallFrequency();

    expect(result).toBeDefined();
    expect(result.frequency).toBeDefined();
    expect(result.totalDraws).toBeDefined();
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
