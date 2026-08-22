import axios from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getLotterySourceCatalog, probeLotterySources } from "./lotteryFetcher";

const archiveLine = "2024001 2024-01-01 01 02 03 04 05 06 07";
const archivePayload = Array.from({ length: 1001 }, () => archiveLine).join("\n");
const fiveHundredHtml = `
  <table id="tdata"><tr>
    <td>24001</td><td>01</td><td>02</td><td>03</td><td>04</td><td>05</td><td>06</td><td>07</td><td>2024-01-01</td>
  </tr></table>`;
const cwlPayload = { result: [{ code: "24002", date: "2024-01-03", red: "01,02,03,04,05,06", blue: "08" }] };

afterEach(() => vi.restoreAllMocks());

describe("lottery fetcher source registry", () => {
  it("publishes source capabilities without exposing transport details", () => {
    expect(getLotterySourceCatalog()).toEqual([
      { id: "archive_17500", label: "17500 全量历史文本", modes: ["full"] },
      { id: "five_hundred", label: "500 历史数据页", modes: ["full", "incremental"] },
      { id: "cwl", label: "中国福利彩票开奖接口", modes: ["incremental"] },
    ]);
  });

  it("reports independent source health from adapter-level requests", async () => {
    vi.spyOn(axios, "get").mockImplementation(async (url) => {
      const urlText = String(url);
      if (urlText.includes("17500")) return { data: archivePayload } as never;
      if (urlText.includes("500.com")) return { data: fiveHundredHtml } as never;
      if (urlText.includes("cwl.gov.cn")) return { data: cwlPayload } as never;
      throw new Error("unexpected endpoint");
    });

    const health = await probeLotterySources(true);

    expect(health).toHaveLength(3);
    expect(health.map((source) => source.status)).toEqual(["healthy", "healthy", "healthy"]);
    expect(health[0]).toMatchObject({ id: "archive_17500", validRecords: 1001, error: null });
    expect(health[1]).toMatchObject({ id: "five_hundred", validRecords: 1, error: null });
    expect(health[2]).toMatchObject({ id: "cwl", validRecords: 1, error: null });
  });

  it("isolates a failed source rather than failing the entire diagnostic", async () => {
    vi.spyOn(axios, "get").mockImplementation(async (url) => {
      const urlText = String(url);
      if (urlText.includes("17500")) return { data: archivePayload } as never;
      if (urlText.includes("500.com")) return { data: fiveHundredHtml } as never;
      if (urlText.includes("cwl.gov.cn")) throw new Error("temporary upstream failure");
      throw new Error("unexpected endpoint");
    });

    const health = await probeLotterySources(true);
    const cwl = health.find((source) => source.id === "cwl");

    expect(cwl).toMatchObject({ status: "degraded", validRecords: 0 });
    expect(cwl?.error).toContain("temporary upstream failure");
    expect(health.filter((source) => source.status === "healthy")).toHaveLength(2);
  });
});
