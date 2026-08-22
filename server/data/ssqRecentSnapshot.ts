import type { FetchedLotteryData } from "../lotteryFetcher";

/**
 * 双色球近期真实开奖只读快照。
 * Source: https://datachart.500.com/ssq/history/history.shtml
 * Retrieved: 2026-08-22
 *
 * 仅在数据库与两个在线数据源均不可用时作为产品降级，不参与写库，
 * 页面会明确标注“内置真实数据快照”。
 */
export const SSQ_RECENT_REAL_SNAPSHOT: FetchedLotteryData[] = [
  { drawNumber: "26096", drawDate: "2026-08-20", red1: 1, red2: 4, red3: 16, red4: 22, red5: 26, red6: 31, blue: 4 },
  { drawNumber: "26095", drawDate: "2026-08-18", red1: 4, red2: 6, red3: 14, red4: 21, red5: 22, red6: 33, blue: 16 },
  { drawNumber: "26094", drawDate: "2026-08-16", red1: 6, red2: 13, red3: 15, red4: 17, red5: 24, red6: 25, blue: 1 },
  { drawNumber: "26093", drawDate: "2026-08-13", red1: 5, red2: 8, red3: 15, red4: 20, red5: 21, red6: 24, blue: 9 },
  { drawNumber: "26092", drawDate: "2026-08-11", red1: 9, red2: 11, red3: 12, red4: 25, red5: 30, red6: 33, blue: 11 },
  { drawNumber: "26091", drawDate: "2026-08-09", red1: 2, red2: 13, red3: 14, red4: 16, red5: 20, red6: 24, blue: 5 },
  { drawNumber: "26090", drawDate: "2026-08-06", red1: 2, red2: 4, red3: 15, red4: 23, red5: 25, red6: 27, blue: 3 },
  { drawNumber: "26089", drawDate: "2026-08-04", red1: 5, red2: 18, red3: 23, red4: 24, red5: 27, red6: 33, blue: 3 },
  { drawNumber: "26088", drawDate: "2026-08-02", red1: 6, red2: 7, red3: 11, red4: 18, red5: 22, red6: 33, blue: 5 },
  { drawNumber: "26087", drawDate: "2026-07-30", red1: 4, red2: 6, red3: 10, red4: 18, red5: 23, red6: 31, blue: 11 },
  { drawNumber: "26086", drawDate: "2026-07-28", red1: 2, red2: 5, red3: 14, red4: 25, red5: 30, red6: 32, blue: 5 },
  { drawNumber: "26085", drawDate: "2026-07-26", red1: 6, red2: 9, red3: 13, red4: 17, red5: 24, red6: 28, blue: 15 },
  { drawNumber: "26084", drawDate: "2026-07-23", red1: 1, red2: 5, red3: 6, red4: 10, red5: 12, red6: 16, blue: 5 },
  { drawNumber: "26083", drawDate: "2026-07-21", red1: 7, red2: 14, red3: 15, red4: 23, red5: 28, red6: 33, blue: 3 },
  { drawNumber: "26082", drawDate: "2026-07-19", red1: 5, red2: 7, red3: 10, red4: 14, red5: 21, red6: 28, blue: 4 },
  { drawNumber: "26081", drawDate: "2026-07-16", red1: 6, red2: 10, red3: 12, red4: 15, red5: 24, red6: 27, blue: 12 },
  { drawNumber: "26080", drawDate: "2026-07-14", red1: 4, red2: 5, red3: 11, red4: 19, red5: 27, red6: 32, blue: 1 },
  { drawNumber: "26079", drawDate: "2026-07-12", red1: 1, red2: 11, red3: 17, red4: 22, red5: 24, red6: 29, blue: 4 },
  { drawNumber: "26078", drawDate: "2026-07-09", red1: 7, red2: 11, red3: 14, red4: 16, red5: 27, red6: 28, blue: 6 },
  { drawNumber: "26077", drawDate: "2026-07-07", red1: 1, red2: 4, red3: 5, red4: 14, red5: 18, red6: 25, blue: 4 },
  { drawNumber: "26076", drawDate: "2026-07-05", red1: 1, red2: 3, red3: 19, red4: 20, red5: 24, red6: 25, blue: 7 },
  { drawNumber: "26075", drawDate: "2026-07-02", red1: 8, red2: 12, red3: 18, red4: 21, red5: 24, red6: 30, blue: 1 },
  { drawNumber: "26074", drawDate: "2026-06-30", red1: 2, red2: 23, red3: 24, red4: 26, red5: 28, red6: 32, blue: 4 },
  { drawNumber: "26073", drawDate: "2026-06-28", red1: 9, red2: 10, red3: 13, red4: 16, red5: 19, red6: 21, blue: 8 },
  { drawNumber: "26072", drawDate: "2026-06-25", red1: 7, red2: 8, red3: 12, red4: 15, red5: 17, red6: 21, blue: 1 },
  { drawNumber: "26071", drawDate: "2026-06-23", red1: 3, red2: 8, red3: 19, red4: 25, red5: 31, red6: 33, blue: 5 },
  { drawNumber: "26070", drawDate: "2026-06-21", red1: 3, red2: 6, red3: 8, red4: 14, red5: 26, red6: 27, blue: 8 },
  { drawNumber: "26069", drawDate: "2026-06-18", red1: 12, red2: 14, red3: 16, red4: 17, red5: 18, red6: 32, blue: 8 },
  { drawNumber: "26068", drawDate: "2026-06-16", red1: 3, red2: 5, red3: 16, red4: 18, red5: 29, red6: 32, blue: 4 },
  { drawNumber: "26067", drawDate: "2026-06-14", red1: 4, red2: 19, red3: 27, red4: 29, red5: 30, red6: 32, blue: 13 },
];
