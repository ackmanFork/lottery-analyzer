import axios from 'axios';
import * as cheerio from 'cheerio';

/**
 * 双色球数据抓取服务
 * 支持多数据源抓取，自动容错切换
 */

export interface FetchedLotteryData {
  drawNumber: string;
  drawDate: string;
  red1: number;
  red2: number;
  red3: number;
  red4: number;
  red5: number;
  red6: number;
  blue: number;
}

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
};

/**
 * 从多个数据源尝试抓取最新双色球开奖数据
 * 按优先级依次尝试，任一成功即返回
 */
export async function fetchLatestLotteryData(): Promise<FetchedLotteryData | null> {
  const fetchers = [
    fetchFromCwl,
    fetchFromLecai,
  ];

  for (const fetcher of fetchers) {
    try {
      const data = await fetcher();
      if (data && validateLotteryData(data)) {
        return data;
      }
    } catch (error) {
      console.warn(`[LotteryFetcher] Source failed:`, error instanceof Error ? error.message : error);
    }
  }

  console.error('[LotteryFetcher] All sources failed');
  return null;
}

/**
 * 批量抓取最近 N 期开奖数据
 */
export async function fetchRecentLotteryData(count: number = 30): Promise<FetchedLotteryData[]> {
  const fetchers = [
    () => fetchMultipleFrom500(count),
    () => fetchMultipleFromCwl(count),
  ];

  for (const fetcher of fetchers) {
    try {
      const results = await fetcher();
      if (results.length > 0) return results;
    } catch (error) {
      console.warn(
        '[LotteryFetcher] Batch source failed:',
        error instanceof Error ? error.message : error
      );
    }
  }

  console.error('[LotteryFetcher] All batch sources failed');
  return [];
}

/**
 * 数据源 1：中国福利彩票官网 JSON API
 */
async function fetchFromCwl(): Promise<FetchedLotteryData | null> {
  const url = 'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice';
  const params = {
    name: 'ssq',
    issueCount: '1',
  };

  const response = await axios.get(url, {
    params,
    headers: {
      ...HEADERS,
      Referer: 'https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/',
    },
    timeout: 10000,
  });

  const data = response.data;
  if (!data?.result || data.result.length === 0) {
    return null;
  }

  const item = data.result[0];
  const reds = item.red.split(',').map(Number);
  const blue = Number(item.blue);

  if (reds.length !== 6) return null;

  return {
    drawNumber: item.code,
    drawDate: item.date,
    red1: reds[0],
    red2: reds[1],
    red3: reds[2],
    red4: reds[3],
    red5: reds[4],
    red6: reds[5],
    blue,
  };
}

/**
 * 批量从中国福利彩票官网抓取
 */
async function fetchMultipleFromCwl(count: number): Promise<FetchedLotteryData[]> {
  const url = 'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice';
  const params = {
    name: 'ssq',
    issueCount: String(count),
  };

  const response = await axios.get(url, {
    params,
    headers: {
      ...HEADERS,
      Referer: 'https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/',
    },
    timeout: 15000,
  });

  const data = response.data;
  if (!data?.result || data.result.length === 0) {
    return [];
  }

  const results: FetchedLotteryData[] = [];
  for (const item of data.result) {
    try {
      const reds = item.red.split(',').map(Number);
      const blue = Number(item.blue);
      if (reds.length !== 6) continue;

      const entry: FetchedLotteryData = {
        drawNumber: item.code,
        drawDate: item.date,
        red1: reds[0],
        red2: reds[1],
        red3: reds[2],
        red4: reds[3],
        red5: reds[4],
        red6: reds[5],
        blue,
      };

      if (validateLotteryData(entry)) {
        results.push(entry);
      }
    } catch {
      continue;
    }
  }

  return results;
}

/**
 * 批量数据源 2：500 历史数据页。
 * 仅作为福彩官网接口受限时的公开数据降级源。
 */
async function fetchMultipleFrom500(count: number): Promise<FetchedLotteryData[]> {
  const url = 'https://datachart.500.com/ssq/history/history.shtml';
  const response = await axios.get(url, {
    params: { limit: Math.min(Math.max(count, 30), 100) },
    headers: HEADERS,
    timeout: 12000,
    responseType: 'text',
  });

  const $ = cheerio.load(response.data);
  const results: FetchedLotteryData[] = [];
  const rows = $('#tdata tr').length > 0 ? $('#tdata tr') : $('table tbody tr');

  rows.each((_, row) => {
    if (results.length >= count) return false;
    const cells = $(row)
      .find('td')
      .map((__, cell) => $(cell).text().replace(/\s+/g, ' ').trim())
      .get();

    if (cells.length < 9 || !/^\d{5,7}$/.test(cells[0])) return;
    const reds = cells.slice(1, 7).map(Number);
    const blue = Number(cells[7]);
    const drawDate = cells.find((cell) => /^\d{4}-\d{2}-\d{2}$/.test(cell));
    if (!drawDate || reds.length !== 6) return;

    const entry: FetchedLotteryData = {
      drawNumber: cells[0],
      drawDate,
      red1: reds[0],
      red2: reds[1],
      red3: reds[2],
      red4: reds[3],
      red5: reds[4],
      red6: reds[5],
      blue,
    };

    if (validateLotteryData(entry)) results.push(entry);
  });

  return results;
}

/**
 * 数据源 3：乐彩网
 */
async function fetchFromLecai(): Promise<FetchedLotteryData | null> {
  const url = 'https://www.lecai.com/lottery/draw/ssq';

  const response = await axios.get(url, {
    headers: HEADERS,
    timeout: 10000,
  });

  const $ = cheerio.load(response.data);

  // 尝试解析页面中的开奖号码
  const redBalls: number[] = [];
  const drawInfo = { drawNumber: '', drawDate: '' };

  // 通用选择器尝试
  $('span.red, .ball_red, .red-ball, .ssq-red').each((_, el) => {
    const num = parseInt($(el).text().trim(), 10);
    if (!isNaN(num) && num >= 1 && num <= 33 && redBalls.length < 6) {
      redBalls.push(num);
    }
  });

  let blueBall = 0;
  $('span.blue, .ball_blue, .blue-ball, .ssq-blue').each((_, el) => {
    const num = parseInt($(el).text().trim(), 10);
    if (!isNaN(num) && num >= 1 && num <= 16 && blueBall === 0) {
      blueBall = num;
    }
  });

  // 尝试获取期号
  const issueText = $('.issue, .draw-issue, .qihao').first().text().trim();
  const issueMatch = issueText.match(/(\d{7})/);
  if (issueMatch) {
    drawInfo.drawNumber = issueMatch[1];
  }

  // 尝试获取日期
  const dateText = $('.date, .draw-date, .kjrq').first().text().trim();
  const dateMatch = dateText.match(/(\d{4}[-/]\d{2}[-/]\d{2})/);
  if (dateMatch) {
    drawInfo.drawDate = dateMatch[1].replace(/\//g, '-');
  }

  if (redBalls.length !== 6 || blueBall === 0 || !drawInfo.drawNumber) {
    return null;
  }

  return {
    drawNumber: drawInfo.drawNumber,
    drawDate: drawInfo.drawDate || new Date().toISOString().split('T')[0],
    red1: redBalls[0],
    red2: redBalls[1],
    red3: redBalls[2],
    red4: redBalls[3],
    red5: redBalls[4],
    red6: redBalls[5],
    blue: blueBall,
  };
}

/**
 * 校验抓取到的数据是否合法
 */
function validateLotteryData(data: FetchedLotteryData): boolean {
  const reds = [data.red1, data.red2, data.red3, data.red4, data.red5, data.red6];

  // 检查红球范围
  if (reds.some(n => n < 1 || n > 33 || !Number.isInteger(n))) return false;

  // 检查红球不重复
  if (new Set(reds).size !== 6) return false;

  // 检查蓝球范围
  if (data.blue < 1 || data.blue > 16 || !Number.isInteger(data.blue)) return false;

  // 检查期号非空
  if (!data.drawNumber || data.drawNumber.trim() === '') return false;

  return true;
}
