import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

vi.mock("./_core/sdk", () => ({
  sdk: { authenticateRequest: vi.fn() },
}));
vi.mock("./db", () => ({
  getLotterySyncSettingByTaskUid: vi.fn(),
}));
vi.mock("./lotterySyncService", () => ({
  runLotterySync: vi.fn(),
}));
vi.mock("./lotteryDataService", () => ({
  clearLotteryDatasetCache: vi.fn(),
}));

import { sdk } from "./_core/sdk";
import * as db from "./db";
import { runLotterySync } from "./lotterySyncService";
import { clearLotteryDatasetCache } from "./lotteryDataService";
import { lotterySyncScheduledHandler } from "./lotterySyncScheduled";

function createResponse() {
  const state = { status: 200, body: undefined as unknown };
  const response = {
    status(code: number) {
      state.status = code;
      return response;
    },
    json(body: unknown) {
      state.body = body;
      return response;
    },
  } as unknown as Response;
  return { response, state };
}

function request() {
  return { originalUrl: "/api/scheduled/lottery-sync" } as Request;
}

const cronActor = {
  id: -1,
  openId: "cron_task",
  name: "Lottery Sync",
  email: null,
  loginMethod: null,
  role: "user" as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
  isCron: true,
  taskUid: "task-123",
};

describe("scheduled lottery sync handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATABASE_URL = "mysql://test";
  });

  it("rejects requests that cannot authenticate as platform cron", async () => {
    vi.mocked(sdk.authenticateRequest).mockRejectedValue(new Error("invalid"));
    const { response, state } = createResponse();

    await lotterySyncScheduledHandler(request(), response, vi.fn());

    expect(state.status).toBe(403);
    expect(state.body).toMatchObject({ error: "cron-only" });
  });

  it("rejects authenticated regular users", async () => {
    vi.mocked(sdk.authenticateRequest).mockResolvedValue({ ...cronActor, isCron: false, taskUid: undefined });
    const { response, state } = createResponse();

    await lotterySyncScheduledHandler(request(), response, vi.fn());

    expect(state.status).toBe(403);
  });

  it("skips an unbound task without retrying", async () => {
    vi.mocked(sdk.authenticateRequest).mockResolvedValue(cronActor);
    vi.mocked(db.getLotterySyncSettingByTaskUid).mockResolvedValue(null as never);
    const { response, state } = createResponse();

    await lotterySyncScheduledHandler(request(), response, vi.fn());

    expect(state.status).toBe(200);
    expect(state.body).toMatchObject({ ok: true, skipped: "orphan-task" });
    expect(runLotterySync).not.toHaveBeenCalled();
  });

  it("skips a disabled bound task", async () => {
    vi.mocked(sdk.authenticateRequest).mockResolvedValue(cronActor);
    vi.mocked(db.getLotterySyncSettingByTaskUid).mockResolvedValue({ enabled: 0 } as never);
    const { response, state } = createResponse();

    await lotterySyncScheduledHandler(request(), response, vi.fn());

    expect(state.body).toMatchObject({ ok: true, skipped: "schedule-disabled" });
    expect(runLotterySync).not.toHaveBeenCalled();
  });

  it("runs the shared idempotent incremental service for a bound task", async () => {
    vi.mocked(sdk.authenticateRequest).mockResolvedValue(cronActor);
    vi.mocked(db.getLotterySyncSettingByTaskUid).mockResolvedValue({ enabled: 1 } as never);
    vi.mocked(runLotterySync).mockResolvedValue({ runId: 7, status: "success" } as never);
    const { response, state } = createResponse();

    await lotterySyncScheduledHandler(request(), response, vi.fn());

    expect(state.status).toBe(200);
    expect(state.body).toMatchObject({ ok: true, taskUid: "task-123", result: { runId: 7 } });
    expect(runLotterySync).toHaveBeenCalledWith("incremental", "scheduled");
    expect(clearLotteryDatasetCache).toHaveBeenCalledOnce();
  });

  it("returns a safe 500 response while retaining task context when synchronization fails", async () => {
    vi.mocked(sdk.authenticateRequest).mockResolvedValue(cronActor);
    vi.mocked(db.getLotterySyncSettingByTaskUid).mockResolvedValue({ enabled: 1 } as never);
    vi.mocked(runLotterySync).mockRejectedValue(new Error("source unavailable"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { response, state } = createResponse();

    await lotterySyncScheduledHandler(request(), response, vi.fn());

    expect(state.status).toBe(500);
    expect(state.body).toMatchObject({
      error: "scheduled-sync-failed",
      context: { url: "/api/scheduled/lottery-sync", taskUid: "task-123" },
    });
    expect(JSON.stringify(state.body)).not.toContain("source unavailable");
    expect(errorSpy).toHaveBeenCalledOnce();
    errorSpy.mockRestore();
  });
});
