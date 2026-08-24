"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import productDataset from "@/public/data/etf-products.json";
import type { KeywordSeries } from "@/app/lib/trends.server";
import styles from "./MarketingDeck.module.css";

type Workspace = "national" | "cathay";
type SourceMode = "real" | "mixed" | "mock";
type CsvRow = Record<string, string>;
type RegionValue = number | "<1" | null;

type ZScoreRow = {
  keyword: string;
  sourceType: string;
  category: string;
  historicalMean: number | null;
  mean2026: number | null;
  recentMean: number | null;
  z2026: number | null;
  recentZ: number | null;
  zStatus: string;
  stage: string;
  group: string;
  attribute: string;
  sourceFile: string;
};

type RegionalRow = {
  keyword: string;
  category: string;
  analysisGroup: string;
  subgroup: string;
  journey: string;
  entityType: string;
  groupKey: string;
  availableCount: number;
  coverage: string;
  topCity: string;
  topInterest: RegionValue;
  bottomCity: string;
  bottomInterest: RegionValue;
  spread: number | null;
  quality: string;
  regions: Record<string, RegionValue>;
  zScore?: ZScoreRow;
};

type CathayKeyword = {
  keyword: string;
  code: string;
  name: string;
  officialCategory: string;
  marketingCategory: string;
  facet: string;
  stage: string;
  priority: string;
  topCity: string;
  topInterest: RegionValue;
  bottomCity: string;
  bottomInterest: RegionValue;
  spread: number | null;
  availableCount: number;
  regionalStatus: string;
  regions: Record<string, RegionValue>;
};

type ProductMetric = {
  code: string;
  aum: number | null;
  aumMom: number | null;
  netSubscription: number | null;
  beneficiariesMom: number | null;
  recurringInvestmentMom: number | null;
};

type ProductDataset = {
  updatedAt: string;
  products: ProductMetric[];
};

type TrendResource = {
  key: string;
  status: "ready" | "missing" | "error";
  series?: KeywordSeries;
};

const CATEGORY_ORDER = ["高股息", "市值", "主動", "債券", "產業"];
const CATEGORY_SLUG: Record<string, string> = {
  高股息: "high_dividend_etf",
  市值: "market_cap_etf",
  主動: "active_etf",
  債券: "bond_etf",
  產業: "sector_etf",
};
const CATEGORY_ACCENTS: Record<string, string> = {
  高股息: "#df8725",
  市值: "#4e83b7",
  主動: "#58a942",
  債券: "#786eb0",
  產業: "#b65e54",
};
const STAGE_ORDER = [
  "01 探索／理解主題",
  "02 尋找／研究標的",
  "03 評估／比較",
  "04 購買／持有",
];
const FACET_ORDER = [
  "商品／代號",
  "績效／報酬",
  "配息／收益",
  "成分／持股",
  "費用／成本",
  "比較／推薦",
  "購買／持有",
  "事件／議題",
];
const CITIES = ["台北市", "新北市", "桃園市", "台中市", "台南市", "高雄市"];
const CITY_POSITIONS: Record<string, { x: number; y: number }> = {
  台北市: { x: 166, y: 37 },
  新北市: { x: 146, y: 55 },
  桃園市: { x: 121, y: 70 },
  台中市: { x: 86, y: 124 },
  台南市: { x: 48, y: 225 },
  高雄市: { x: 56, y: 266 },
};
// Natural Earth 1:50m Taiwan coastline, projected into this SVG viewBox.
const TAIWAN_OUTLINE = "M113.93 259.40L108.71 270.19L104.54 281.59L102.85 292.35L102.94 303.45L101.75 313.47L99.69 323.38L91.51 320.52L87.07 313.43L86.05 301.79L80.11 287.72L77.89 283.69L69.34 275.82L61.57 271.90L55.55 266.10L56.34 266.57L51.89 258.75L48.52 250.43L41.54 226.78L39.14 221.07L35.92 215.85L35.00 210.70L36.10 204.97L39.11 196.40L40.94 187.76L39.46 176.03L40.03 164.41L42.29 159.24L81.97 88.45L92.74 73.38L99.36 65.99L104.89 57.65L110.16 47.10L116.62 37.46L121.23 34.49L144.00 25.83L151.09 17.57L156.78 15.00L163.24 15.14L167.40 19.09L171.11 23.77L175.01 26.30L185.09 30.87L189.50 35.28L191.51 42.89L185.37 50.11L182.33 56.62L181.76 63.81L182.85 73.55L182.99 83.31L175.32 106.23L167.09 120.51L164.87 127.62L162.37 145.27L157.54 163.00L153.42 185.46L146.70 208.60L142.89 218.28L138.14 227.55L126.78 245.05L113.93 259.40Z";
const EMPTY_REGIONS = Object.fromEntries(CITIES.map((city) => [city, null])) as Record<string, RegionValue>;
const SOURCE_PRIORITY: Record<string, number> = { ETF類別: 4, 產品清單: 3, 業務清單: 2, 補充清單: 1 };
const metricsDataset = productDataset as ProductDataset;
const metricByCode = new Map(metricsDataset.products.map((item) => [item.code, item]));

function parseCsv(text: string): CsvRow[] {
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.length > 0)) matrix.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell.length || row.length) {
    row.push(cell);
    matrix.push(row);
  }
  const headers = (matrix.shift() ?? []).map((value, index) =>
    index === 0 ? value.replace(/^\uFEFF/, "").trim() : value.trim(),
  );
  return matrix.map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? "").trim()])),
  );
}

function parseNumber(value: string | undefined): number | null {
  if (!value?.trim()) return null;
  const parsed = Number(value.replace(/,/g, "").replace(/%$/, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function parseRegionValue(value: string | undefined): RegionValue {
  if (!value?.trim()) return null;
  if (value.trim() === "<1") return "<1";
  const parsed = parseNumber(value);
  if (parsed === null) return null;
  return parsed === 0.5 ? "<1" : parsed;
}

function parseRegions(row: CsvRow) {
  return Object.fromEntries(CITIES.map((city) => [city, parseRegionValue(row[city])])) as Record<string, RegionValue>;
}

function regionNumeric(value: RegionValue): number | null {
  return value === "<1" ? 0.5 : value;
}

function formatRegion(value: RegionValue | undefined) {
  if (value === null || value === undefined) return "—";
  return value === "<1" ? "<1" : value.toLocaleString("zh-TW", { maximumFractionDigits: 1 });
}

function formatScore(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
}

function formatMean(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("zh-TW", { maximumFractionDigits: 1 });
}

function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return `${value >= 0 ? "+" : ""}${(value * 100).toFixed(1)}%`;
}

function formatAum(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return `${(value / 100_000_000).toLocaleString("zh-TW", { maximumFractionDigits: 1 })} 億`;
}

function formatNet(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return `${value >= 0 ? "+" : ""}${(value / 100_000_000).toLocaleString("zh-TW", { maximumFractionDigits: 1 })} 億`;
}

function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function exactKey(keyword: string, category: string) {
  return `${category}\u0000${keyword}`;
}

function dedupeZScores(rows: ZScoreRow[]) {
  const deduped = new Map<string, ZScoreRow>();
  rows.forEach((row) => {
    if (!CATEGORY_ORDER.includes(row.category)) return;
    const key = exactKey(row.keyword, row.category);
    const current = deduped.get(key);
    const rowRank = (row.recentZ === null ? 0 : 100) + (SOURCE_PRIORITY[row.sourceType] ?? 0);
    const currentRank = current ? (current.recentZ === null ? 0 : 100) + (SOURCE_PRIORITY[current.sourceType] ?? 0) : -1;
    if (!current || rowRank > currentRank) deduped.set(key, row);
  });
  return [...deduped.values()];
}

function statusFor(score: number | null | undefined) {
  if (score === null || score === undefined) return "資料不足";
  if (score >= 2) return "強勢升溫";
  if (score >= 1) return "近期升溫";
  if (score <= -1) return "降溫";
  return "觀察中";
}

function stageDescription(stage: string) {
  if (stage.startsWith("01")) return "理解 ETF、主題與基本風險";
  if (stage.startsWith("02")) return "尋找代號、品牌與可研究標的";
  if (stage.startsWith("03")) return "比較績效、收益、成本與持股";
  return "處理購買、定期定額與持有管理";
}

function facetAdvice(facet: string) {
  if (facet === "配息／收益") return "優先補齊配息機制、時間、殖利率與收益來源的說明。";
  if (facet === "績效／報酬") return "整理不同期間績效與風險情境，避免只呈現單一報酬數字。";
  if (facet === "費用／成本") return "用一頁比較經理費、保管費與長期持有成本。";
  if (facet === "比較／推薦") return "製作適合誰、與替代商品差異及選擇條件的比較內容。";
  if (facet === "購買／持有") return "降低操作門檻，讓 CTA、通路與定期定額步驟清楚可見。";
  if (facet === "成分／持股") return "強化成分股、產業集中度與換股邏輯的解釋。";
  if (facet === "事件／議題") return "採快製、具時效性的素材，並設定下線或複檢日期。";
  return "用商品定位、代號與核心特色建立清楚的搜尋承接頁。";
}

async function fetchCsv(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`無法載入 ${path}`);
  return parseCsv(await response.text());
}

function topCityFromRegions(regions: Record<string, RegionValue>) {
  return CITIES.reduce<string | null>((best, city) => {
    const value = regionNumeric(regions[city]);
    if (value === null) return best;
    if (best === null || value > (regionNumeric(regions[best]) ?? -1)) return city;
    return best;
  }, null);
}

function TaiwanMap({ values, selectedCity, onSelect }: {
  values: Record<string, RegionValue>;
  selectedCity: string;
  onSelect: (city: string) => void;
}) {
  return (
    <div className={styles.mapWrap}>
      <svg className={styles.map} viewBox="0 0 220 340" role="img" aria-label="六都 Regional Interest 地圖">
        <defs>
          <linearGradient id="taiwan-land" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f7fbf5" />
            <stop offset="0.58" stopColor="#eaf5e6" />
            <stop offset="1" stopColor="#dcefd7" />
          </linearGradient>
        </defs>
        <path className={styles.islandShadow} d={TAIWAN_OUTLINE} transform="translate(4 6)" />
        <path className={styles.island} d={TAIWAN_OUTLINE} />
        <path className={styles.mountainSpine} d="M164 42C145 68 124 97 108 128C90 162 76 201 73 239C71 264 78 287 91 306" aria-hidden="true" />
        <g className={styles.offshoreIslands} aria-hidden="true">
          <path d="M30 174c5-4 11-2 12 3 1 4-3 8-8 8-6 0-8-7-4-11Z" />
          <path d="M18 188c4-3 9-1 9 3 0 4-3 6-7 6-5 0-6-6-2-9Z" />
          <path d="M37 196c3-2 7 0 7 4-1 3-4 5-7 4-4-1-4-6 0-8Z" />
        </g>
        {CITIES.map((city) => {
          const position = CITY_POSITIONS[city];
          const value = values[city];
          const numericValue = regionNumeric(value);
          const radius = numericValue === null ? 12 : 12 + numericValue / 14;
          return (
            <g key={city} className={`${styles.mapDot} ${selectedCity === city ? styles.mapDotActive : ""}`} role="button" tabIndex={0} aria-label={`${city}：${value === null ? "資料不足" : formatRegion(value)}`} onClick={() => onSelect(city)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onSelect(city); }}>
              <circle cx={position.x} cy={position.y} r={radius} data-missing={value === null} />
              <text x={position.x} y={position.y + 4}>{formatRegion(value)}</text>
            </g>
          );
        })}
      </svg>
      <div className={styles.mapLegend}>
        <span><i className={styles.legendHigh} />高</span><span><i className={styles.legendMid} />中</span><span><i className={styles.legendLow} />低／&lt;1</span><span><i className={styles.legendMissing} />資料不足</span>
      </div>
    </div>
  );
}

function CityBars({ values, selectedCity, onSelect, compact = false }: {
  values: Record<string, RegionValue>;
  selectedCity: string;
  onSelect: (city: string) => void;
  compact?: boolean;
}) {
  return (
    <div className={compact ? styles.cityBarsCompact : styles.cityBars}>
      {CITIES.map((city) => {
        const value = values[city];
        return <button key={city} className={selectedCity === city ? styles.cityBarActive : ""} onClick={() => onSelect(city)}><span>{city}</span><i><em style={{ width: `${regionNumeric(value) ?? 0}%` }} /></i><b>{formatRegion(value)}</b></button>;
      })}
    </div>
  );
}

function DataBadge({ source }: { source: SourceMode }) {
  const label = source === "real" ? "正式資料" : source === "mixed" ? "正式＋示意" : "示意資料";
  return <span className={`${styles.dataBadge} ${styles[`dataBadge${source}`]}`}>{label}</span>;
}

function CoverageBadge({ count, quality }: { count: number; quality?: string }) {
  const state = count >= 6 ? "complete" : count >= 3 ? "partial" : "insufficient";
  return <span className={`${styles.coverageBadge} ${styles[`coverage${state}`]}`}>{count}/6 都{quality ? ` · ${quality}` : ""}</span>;
}

function TrendMiniChart({ series }: { series: KeywordSeries }) {
  const points = series.points.slice(-26);
  const validValues = points.flatMap((point) => point.value === null ? [] : [point.value]);
  if (validValues.length < 2) return <div className={styles.drawerEmpty}>週頻資料點不足，暫不繪製趨勢。</div>;
  const max = Math.max(...validValues, 1);
  const width = 520;
  const height = 150;
  const coordinates = points.flatMap((point, index) => {
    if (point.value === null) return [];
    const x = points.length === 1 ? 0 : (index / (points.length - 1)) * width;
    const y = height - (point.value / max) * (height - 16) - 8;
    return [`${x},${y}`];
  });
  return (
    <div className={styles.trendChart}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${series.keyword} 最近 26 週搜尋趨勢`}><line x1="0" y1={height - 8} x2={width} y2={height - 8} /><polyline points={coordinates.join(" ")} /></svg>
      <div><span>{points[0]?.date}</span><span>{points.at(-1)?.date}</span></div>
    </div>
  );
}

export default function MarketingDeck({ onToast }: { onToast: (message: string) => void }) {
  const [workspace, setWorkspace] = useState<Workspace>("national");
  const [zScoreRows, setZScoreRows] = useState<ZScoreRow[]>([]);
  const [regionalRows, setRegionalRows] = useState<RegionalRow[]>([]);
  const [cathayRows, setCathayRows] = useState<CathayKeyword[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [category, setCategory] = useState("高股息");
  const [threshold, setThreshold] = useState(1);
  const [selectedGroup, setSelectedGroup] = useState("全部分析群組");
  const [selectedKeyword, setSelectedKeyword] = useState("");
  const [selectedCity, setSelectedCity] = useState("台北市");
  const [drawerGroup, setDrawerGroup] = useState<string | null>(null);
  const [drawerKeyword, setDrawerKeyword] = useState("");
  const [trendResource, setTrendResource] = useState<TrendResource | null>(null);
  const [productCategory, setProductCategory] = useState("全部");
  const [selectedProductCode, setSelectedProductCode] = useState("00878");
  const [selectedFacet, setSelectedFacet] = useState("");
  const [selectedProductKeyword, setSelectedProductKeyword] = useState("");
  const [selectedProductCity, setSelectedProductCity] = useState("台北市");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchCsv("/data/marketing-zscore-master.csv"),
      fetchCsv("/data/marketing-regional-master.csv"),
      fetchCsv("/data/marketing-cathay-regional-keywords.csv"),
    ])
      .then(([zCsv, regionalCsv, cathayCsv]) => {
        if (cancelled) return;
        const parsedZRows = dedupeZScores(zCsv.map((row) => ({
          keyword: row.Keyword,
          sourceType: row["來源類型"],
          category: row["ETF類別"],
          historicalMean: parseNumber(row["Historical Mean"]),
          mean2026: parseNumber(row["2026 Mean"]),
          recentMean: parseNumber(row["近3月Mean"]),
          z2026: parseNumber(row.Z_2026),
          recentZ: parseNumber(row.Recent_Z),
          zStatus: row["Z-score狀態"],
          stage: row["需求階段"],
          group: row["共同群組"],
          attribute: row["品牌／商品屬性"],
          sourceFile: row["來源檔案"],
        })));
        const zByExactKey = new Map(parsedZRows.map((row) => [exactKey(row.keyword, row.category), row]));
        const parsedRegionalRows = regionalCsv.map((row) => {
          const regions = parseRegions(row);
          const result: RegionalRow = {
            keyword: row.keyword,
            category: row["ETF類別"],
            analysisGroup: row["共同分析群組"],
            subgroup: row["主題子群"],
            journey: row["搜尋旅程"],
            entityType: row["實體類型"],
            groupKey: row["Group Key"],
            availableCount: parseNumber(row["可用地區數"]) ?? CITIES.filter((city) => regions[city] !== null).length,
            coverage: row["資料覆蓋率"],
            topCity: row["最高地區"],
            topInterest: parseRegionValue(row["最高Interest"]),
            bottomCity: row["最低地區"],
            bottomInterest: parseRegionValue(row["最低Interest"]),
            spread: parseNumber(row["地區差異"]),
            quality: row["資料品質"],
            regions,
            zScore: zByExactKey.get(exactKey(row.keyword, row["ETF類別"])),
          };
          return result;
        });
        const parsedCathayRows = cathayCsv.map((row) => {
          const regions = parseRegions(row);
          const result: CathayKeyword = {
            keyword: row["要爬的關鍵字"],
            code: row["ETF代號"],
            name: row["ETF名稱"],
            officialCategory: row["國泰官方類型"],
            marketingCategory: row["行銷分類"],
            facet: row["判讀面向"],
            stage: row["三階段"],
            priority: row["優先級"],
            topCity: row["最高地區"],
            topInterest: parseRegionValue(row["最高Interest"]),
            bottomCity: row["最低地區"],
            bottomInterest: parseRegionValue(row["最低Interest"]),
            spread: parseNumber(row["地區差異"]),
            availableCount: parseNumber(row["可用地區數"]) ?? CITIES.filter((city) => regions[city] !== null).length,
            regionalStatus: row["Regional資料狀態"],
            regions,
          };
          return result;
        });
        setZScoreRows(parsedZRows);
        setRegionalRows(parsedRegionalRows);
        setCathayRows(parsedCathayRows);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);

  const categoryZRows = useMemo(
    () => zScoreRows.filter((row) => row.category === category && row.recentZ !== null),
    [zScoreRows, category],
  );
  const joinedRegionalRows = useMemo(
    () => regionalRows.filter((row) => row.category === category && row.zScore?.recentZ !== null),
    [regionalRows, category],
  );
  const exactRegionalByKeyword = useMemo(
    () => new Map(joinedRegionalRows.map((row) => [row.keyword, row])),
    [joinedRegionalRows],
  );

  const categorySummaries = useMemo(() => CATEGORY_ORDER.map((item) => {
    const rows = zScoreRows.filter((row) => row.category === item && row.recentZ !== null);
    const topRows = [...rows].sort((a, b) => (b.recentZ ?? -Infinity) - (a.recentZ ?? -Infinity)).slice(0, 5);
    const groupScores = new Map<string, number[]>();
    rows.forEach((row) => groupScores.set(row.group, [...(groupScores.get(row.group) ?? []), row.recentZ as number]));
    const topGroup = [...groupScores.entries()]
      .map(([group, scores]) => ({ group, score: scores.reduce((sum, score) => sum + score, 0) / scores.length }))
      .sort((a, b) => b.score - a.score)[0];
    return {
      category: item,
      score: topRows.length ? topRows.reduce((sum, row) => sum + (row.recentZ ?? 0), 0) / topRows.length : null,
      bestGroup: topGroup?.group ?? "資料不足",
      validCount: rows.length,
    };
  }), [zScoreRows]);

  const groupSummaries = useMemo(() => {
    const grouped = new Map<string, ZScoreRow[]>();
    categoryZRows.forEach((row) => grouped.set(row.group, [...(grouped.get(row.group) ?? []), row]));
    return [...grouped.entries()].map(([group, rows]) => {
      const sorted = [...rows].sort((a, b) => (b.recentZ ?? -Infinity) - (a.recentZ ?? -Infinity));
      const thresholdRows = rows.filter((row) => (row.recentZ ?? -Infinity) >= threshold);
      const regionalCount = thresholdRows.filter((row) => (exactRegionalByKeyword.get(row.keyword)?.availableCount ?? 0) >= 3).length;
      return {
        group,
        score: rows.reduce((sum, row) => sum + (row.recentZ ?? 0), 0) / rows.length,
        count: rows.length,
        thresholdCount: thresholdRows.length,
        regionalCount,
        topKeyword: sorted[0]?.keyword ?? "—",
      };
    }).sort((a, b) => b.score - a.score);
  }, [categoryZRows, exactRegionalByKeyword, threshold]);

  const groupOptions = useMemo(() => ["全部分析群組", ...groupSummaries.map((item) => item.group)], [groupSummaries]);
  const filteredNationalRows = useMemo(() => joinedRegionalRows
    .filter((row) => row.availableCount >= 3)
    .filter((row) => (row.zScore?.recentZ ?? -Infinity) >= threshold)
    .filter((row) => selectedGroup === "全部分析群組" || row.zScore?.group === selectedGroup)
    .sort((a, b) => (b.zScore?.recentZ ?? -Infinity) - (a.zScore?.recentZ ?? -Infinity)),
  [joinedRegionalRows, selectedGroup, threshold]);
  const activeNationalRow = filteredNationalRows.find((row) => row.keyword === selectedKeyword) ?? filteredNationalRows[0];
  const nationalRegions = activeNationalRow?.regions ?? EMPTY_REGIONS;
  const nationalTopCity = activeNationalRow?.topCity || topCityFromRegions(nationalRegions) || "—";

  const stageSummaries = useMemo(() => STAGE_ORDER.map((stage) => {
    const rows = categoryZRows.filter((row) => row.stage === stage);
    const warmRows = rows.filter((row) => (row.recentZ ?? -Infinity) >= threshold)
      .sort((a, b) => (b.recentZ ?? -Infinity) - (a.recentZ ?? -Infinity));
    return {
      stage,
      count: rows.length,
      warmCount: warmRows.length,
      score: warmRows.length ? warmRows.reduce((sum, row) => sum + (row.recentZ ?? 0), 0) / warmRows.length : null,
      topRows: warmRows.slice(0, 3),
    };
  }), [categoryZRows, threshold]);

  const safeNationalCount = joinedRegionalRows.filter((row) => row.availableCount >= 3).length;
  const uniqueKeywordCount = useMemo(() => new Set(zScoreRows.map((row) => row.keyword)).size, [zScoreRows]);
  const drawerRows = useMemo(() => drawerGroup ? categoryZRows.filter((row) => row.group === drawerGroup).sort((a, b) => (b.recentZ ?? -Infinity) - (a.recentZ ?? -Infinity)) : [], [categoryZRows, drawerGroup]);
  const activeDrawerRow = drawerRows.find((row) => row.keyword === drawerKeyword) ?? drawerRows[0];
  const drawerRegional = activeDrawerRow ? exactRegionalByKeyword.get(activeDrawerRow.keyword) : undefined;
  const trendKey = activeDrawerRow ? `${CATEGORY_SLUG[category]}\u0000${activeDrawerRow.keyword}` : "";
  const activeTrend = trendResource?.key === trendKey ? trendResource : null;

  useEffect(() => {
    if (!trendKey || !activeDrawerRow) return;
    let cancelled = false;
    fetch(`/api/keyword-trend?category=${encodeURIComponent(CATEGORY_SLUG[category])}&keyword=${encodeURIComponent(activeDrawerRow.keyword)}`)
      .then(async (response) => {
        if (cancelled) return;
        if (response.status === 404) {
          setTrendResource({ key: trendKey, status: "missing" });
          return;
        }
        if (!response.ok) throw new Error("trend request failed");
        setTrendResource({ key: trendKey, status: "ready", series: await response.json() as KeywordSeries });
      })
      .catch(() => { if (!cancelled) setTrendResource({ key: trendKey, status: "error" }); });
    return () => { cancelled = true; };
  }, [activeDrawerRow, category, trendKey]);

  useEffect(() => {
    if (!drawerGroup) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setDrawerGroup(null); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [drawerGroup]);

  const products = useMemo(() => {
    const productMap = new Map<string, CathayKeyword>();
    cathayRows.forEach((row) => { if (!productMap.has(row.code)) productMap.set(row.code, row); });
    return [...productMap.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [cathayRows]);
  const productCategories = useMemo(() => ["全部", ...Array.from(new Set(products.map((item) => item.marketingCategory)))], [products]);
  const filteredProducts = useMemo(() => products.filter((item) => productCategory === "全部" || item.marketingCategory === productCategory), [products, productCategory]);
  const activeProduct = filteredProducts.find((item) => item.code === selectedProductCode) ?? filteredProducts[0] ?? products[0];
  const productRows = useMemo(() => cathayRows.filter((row) => row.code === activeProduct?.code), [cathayRows, activeProduct?.code]);
  const productMetric = activeProduct ? metricByCode.get(activeProduct.code) : undefined;
  const facetSummaries = useMemo(() => FACET_ORDER.map((facet) => {
    const rows = productRows.filter((row) => row.facet === facet).sort((a, b) => b.availableCount - a.availableCount);
    return { facet, rows, available: rows.filter((row) => row.availableCount >= 3).length, partial: rows.filter((row) => row.availableCount > 0).length };
  }).filter((item) => item.rows.length > 0), [productRows]);
  const activeFacet = facetSummaries.some((item) => item.facet === selectedFacet) ? selectedFacet : facetSummaries.find((item) => item.available > 0)?.facet ?? facetSummaries[0]?.facet ?? "";
  const activeFacetRows = facetSummaries.find((item) => item.facet === activeFacet)?.rows ?? [];
  const activeProductKeyword = activeFacetRows.find((row) => row.keyword === selectedProductKeyword) ?? activeFacetRows.find((row) => row.availableCount >= 3) ?? activeFacetRows.find((row) => row.availableCount > 0) ?? activeFacetRows[0];
  const productRegions = activeProductKeyword?.regions ?? EMPTY_REGIONS;
  const productTopCity = activeProductKeyword?.topCity || topCityFromRegions(productRegions) || "—";
  const cityEvidence = useMemo(() => productRows
    .map((row) => ({ row, value: row.regions[selectedProductCity] }))
    .filter((item) => regionNumeric(item.value) !== null)
    .sort((a, b) => (regionNumeric(b.value) ?? -1) - (regionNumeric(a.value) ?? -1))
    .slice(0, 5), [productRows, selectedProductCity]);
  const cityTopFacet = cityEvidence[0]?.row.facet ?? "暫無可用面向";
  const productsWithRegional = useMemo(() => new Set(cathayRows.filter((row) => row.availableCount >= 3).map((row) => row.code)).size, [cathayRows]);

  const mockBeneficiaries = activeProduct ? 6_000 + (stableHash(activeProduct.code) % 58_000) : 0;
  const mockDca = activeProduct ? 18 + (stableHash(`${activeProduct.code}-dca`) % 1_380) : 0;
  const mockDividendFrequency = ["月配", "季配", "半年配", "年配"][activeProduct ? stableHash(activeProduct.code) % 4 : 0];
  const mockAum = activeProduct ? (10 + stableHash(`${activeProduct.code}-aum`) % 2_500) * 100_000_000 : 0;
  const mockAumMom = activeProduct ? ((stableHash(`${activeProduct.code}-aum-mom`) % 241) - 120) / 1_000 : 0;
  const mockBeneficiariesMom = activeProduct ? ((stableHash(`${activeProduct.code}-benef-mom`) % 251) - 100) / 1_000 : 0;
  const mockRecurringMom = activeProduct ? ((stableHash(`${activeProduct.code}-dca-mom`) % 351) - 150) / 1_000 : 0;
  const mockNetSubscription = activeProduct ? ((stableHash(`${activeProduct.code}-net`) % 401) - 200) * 10_000_000 : 0;
  const displayedAum = productMetric?.aum ?? mockAum;
  const displayedAumMom = productMetric?.aumMom ?? mockAumMom;
  const displayedBeneficiariesMom = productMetric?.beneficiariesMom ?? mockBeneficiariesMom;
  const displayedRecurringMom = productMetric?.recurringInvestmentMom ?? mockRecurringMom;
  const displayedNetSubscription = productMetric?.netSubscription ?? mockNetSubscription;

  if (loadError) {
    return <section className={styles.errorState}><span>資料載入失敗</span><h1>行銷分析主檔暫時無法讀取</h1><p>請確認三份 marketing CSV 已部署至 public/data；其他分頁不受影響。</p></section>;
  }
  if (loading) return <section className={styles.loadingState}><span />正在整合 Z-score 與 Regional 資料…</section>;

  return (
    <div className={styles.dashboard}>
      <div className={styles.workspaceTabs} role="tablist" aria-label="行銷分析工作台">
        <button role="tab" aria-selected={workspace === "national"} className={workspace === "national" ? styles.workspaceTabActive : ""} onClick={() => setWorkspace("national")}>全台關鍵字雷達</button>
        <button role="tab" aria-selected={workspace === "cathay"} className={workspace === "cathay" ? styles.workspaceTabActive : ""} onClick={() => setWorkspace("cathay")}>國泰 ETF 區域雷達</button>
      </div>

      {workspace === "national" ? (
        <>
          <section className={styles.heroCard}>
            <div>
              <span className={styles.sectionNo}>01｜全台近期需求雷達</span>
              <h1>從升溫關鍵字找到地區內容機會</h1>
              <p>Recent_Z 用來判斷需求是否升溫，Regional Interest 用來判斷同一關鍵字的六都差異；兩種指標分開呈現，只有可安全匹配且至少三都有資料的關鍵字才進入地圖排行。</p>
            </div>
            <div className={styles.heroMeta}>
              <span><b>{uniqueKeywordCount.toLocaleString("zh-TW")}</b> 可分類 Z-score 關鍵字</span>
              <span><b>{regionalRows.length.toLocaleString("zh-TW")}</b> Regional 關鍵字</span>
              <span><b>{safeNationalCount}</b> {category} 可用交集</span>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <div><span className={styles.sectionNo}>02｜五類 ETF 機會總覽</span><h2>各類近期最強的共同群組</h2></div>
              <div className={styles.sourceLegend}><DataBadge source="real" />Recent_Z 主檔；類別色只作辨識，橘、綠維持主要操作色</div>
            </div>
            <div className={styles.categoryGrid}>
              {categorySummaries.map((item) => (
                <button key={item.category} className={`${styles.categoryCard} ${category === item.category ? styles.categoryCardActive : ""}`} style={{ borderTopColor: CATEGORY_ACCENTS[item.category] } as CSSProperties} onClick={() => { setCategory(item.category); setSelectedGroup("全部分析群組"); setSelectedKeyword(""); setDrawerGroup(null); }}>
                  <span>{item.category} ETF</span><strong>{item.bestGroup}</strong><small>前五升溫詞平均 {formatScore(item.score)}</small><span className={styles.cardCount}>{item.validCount} 個有效詞</span>
                </button>
              ))}
            </div>
          </section>

          <div className={styles.twoColumn}>
            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}><div><span className={styles.sectionNo}>03｜共同分析群組</span><h2>{category}｜點擊查看群組明細</h2></div></div>
              <div className={styles.groupList}>
                {groupSummaries.map((item, index) => (
                  <button key={item.group} className={`${styles.groupRow} ${selectedGroup === item.group ? styles.groupRowActive : ""}`} onClick={() => { setSelectedGroup(item.group); setSelectedKeyword(""); setDrawerGroup(item.group); setDrawerKeyword(item.topKeyword); }}>
                    <span className={styles.rank}>{String(index + 1).padStart(2, "0")}</span>
                    <span className={styles.groupName}><b>{item.group}</b><small>{item.thresholdCount}/{item.count} 個達門檻｜{item.regionalCount} 個可看地區</small></span>
                    <i><span style={{ width: `${Math.max(4, Math.min(100, ((item.score + 1) / 4) * 100))}%` }} /></i>
                    <strong>{formatScore(item.score)}</strong><span className={styles.openHint}>明細 ›</span>
                  </button>
                ))}
              </div>
            </section>

            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}><div><span className={styles.sectionNo}>04｜投資人需求四階段</span><h2>{category}｜需求落在哪一階段？</h2></div></div>
              <div className={styles.stageFlow}>
                {stageSummaries.map((item, index) => (
                  <article className={styles.stageCard} key={item.stage}>
                    <span>STEP {index + 1}</span><h3>{item.stage.replace(/^\d+\s/, "")}</h3>
                    <div className={styles.stageScore}>{formatScore(item.score)}</div>
                    <p>{stageDescription(item.stage)}</p>
                    <div className={styles.stageKeywords}>{item.topRows.map((row) => <button key={row.keyword} onClick={() => { setDrawerGroup(row.group); setDrawerKeyword(row.keyword); }}>{row.keyword}</button>)}</div>
                    <small>{item.warmCount}/{item.count} 個詞達目前門檻</small>
                  </article>
                ))}
              </div>
              <div className={styles.diagnosis}><b>使用方式：</b>先用升溫階段決定內容題型，再開啟群組明細確認歷史基準、近期均值與是否有週頻曲線；沒有週頻序列時不以假曲線補值。</div>
            </section>
          </div>

          <section className={`${styles.sectionCard} ${styles.filterPanel}`}>
            <div className={styles.sectionHeader}>
              <div><span className={styles.sectionNo}>05｜篩選與資料涵蓋率</span><h2>先定義要觀察的訊號</h2></div>
              <span className={styles.updatePill}>附件整合主檔 · 缺值不補 0</span>
            </div>
            <div className={styles.filterGrid}>
              <label>ETF 類別
                <select value={category} onChange={(event) => { setCategory(event.target.value); setSelectedGroup("全部分析群組"); setSelectedKeyword(""); setDrawerGroup(null); }}>
                  {CATEGORY_ORDER.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label>共同群組
                <select value={groupOptions.includes(selectedGroup) ? selectedGroup : "全部分析群組"} onChange={(event) => { setSelectedGroup(event.target.value); setSelectedKeyword(""); }}>
                  {groupOptions.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <div className={styles.thresholdField}>
                <span>Recent_Z 門檻 <b>≥ {threshold.toFixed(1)}</b></span>
                <input type="range" min="-1" max="2" step="0.5" value={threshold} onChange={(event) => { setThreshold(Number(event.target.value)); setSelectedKeyword(""); }} />
                <div>{[-1, 1, 2].map((value) => <button key={value} className={threshold === value ? styles.thresholdActive : ""} onClick={() => { setThreshold(value); setSelectedKeyword(""); }}>≥ {value}</button>)}</div>
              </div>
              <label>可上地圖關鍵字
                <select value={activeNationalRow?.keyword ?? ""} disabled={!activeNationalRow} onChange={(event) => setSelectedKeyword(event.target.value)}>
                  {filteredNationalRows.map((row) => <option key={row.keyword} value={row.keyword}>{row.keyword}｜Z {formatScore(row.zScore?.recentZ)}｜{row.availableCount}/6 都</option>)}
                  {!filteredNationalRows.length && <option value="">目前條件無可用資料</option>}
                </select>
              </label>
            </div>
            <div className={styles.coverageStrip}>
              <span><b>{categoryZRows.length}</b> 有效 Recent_Z</span><span><b>{joinedRegionalRows.length}</b> 正確類別匹配</span><span><b>{safeNationalCount}</b> 至少三都有資料</span><span><b>{filteredNationalRows.length}</b> 符合目前篩選</span>
            </div>
          </section>

          <div className={styles.mapColumns}>
            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}><div><span className={styles.sectionNo}>06｜六都 Regional Interest</span><h2>{activeNationalRow?.keyword ?? "目前條件無可用關鍵字"}</h2></div>{activeNationalRow && <CoverageBadge count={activeNationalRow.availableCount} quality={activeNationalRow.quality} />}</div>
              {activeNationalRow ? <TaiwanMap values={nationalRegions} selectedCity={selectedCity} onSelect={setSelectedCity} /> : <div className={styles.emptyMap}><span>沒有符合條件的地區資料</span><p>可降低 Recent_Z 門檻或切換共同群組。資料不足不會以假值補上。</p></div>}
              <p className={styles.dataNote}>地圖只比較同一關鍵字在六都的相對 Interest。原始資料的「&lt;1」保留顯示；空白代表資料不足，不等於 0。</p>
            </section>

            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}><div><span className={styles.sectionNo}>07｜需求 × 地區解讀</span><h2>{activeNationalRow?.zScore?.group ?? "等待篩選"}</h2></div><DataBadge source="real" /></div>
              <div className={styles.regionKpis}>
                <div><span>Recent_Z</span><b>{formatScore(activeNationalRow?.zScore?.recentZ)}</b><small>{statusFor(activeNationalRow?.zScore?.recentZ)}</small></div>
                <div><span>近 3 月 Mean</span><b>{formatMean(activeNationalRow?.zScore?.recentMean)}</b><small>需求強度，不是地區值</small></div>
                <div><span>最高地區</span><b>{nationalTopCity}</b><small>Interest {formatRegion(activeNationalRow?.topInterest)}</small></div>
                <div><span>資料涵蓋</span><b>{activeNationalRow ? `${activeNationalRow.availableCount}/6 都` : "—"}</b><small>{activeNationalRow?.coverage || "資料不足"}</small></div>
              </div>
              <CityBars values={nationalRegions} selectedCity={selectedCity} onSelect={setSelectedCity} />
              {activeNationalRow && <div className={styles.insightBox}><span>區域行銷提示</span><p>「{activeNationalRow.keyword}」近期為 <b>{statusFor(activeNationalRow.zScore?.recentZ)}</b>，六都中以 <b>{nationalTopCity}</b> 相對最高；目前選取 <b>{selectedCity}</b>（Interest {formatRegion(nationalRegions[selectedCity])}）。可依「{activeNationalRow.zScore?.group}」規劃素材，但不可把 Interest 當成搜尋量。</p><button onClick={() => onToast(`已將「${activeNationalRow.keyword} × ${selectedCity}」加入行銷行動`)}>＋ 加入本週行動</button></div>}
            </section>
          </div>
        </>
      ) : (
        <>
          <section className={styles.heroCard}>
            <div><span className={styles.sectionNo}>01｜國泰 ETF 區域雷達</span><h1>從單一商品看懂六都搜尋需求</h1><p>41 檔國泰 ETF 依八大搜尋面向整理，Regional Interest 直接取自已抓取附件；預設優先顯示至少三都有資料的關鍵字，缺值與低於 1 的值如實保留。</p></div>
            <div className={styles.heroMeta}><span><b>{products.length}</b> 檔 ETF</span><span><b>{cathayRows.length.toLocaleString("zh-TW")}</b> 商品關鍵字</span><span><b>{productsWithRegional}</b> 檔有三都資料</span></div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}><div><span className={styles.sectionNo}>02｜選擇國泰 ETF</span><h2>商品選擇</h2></div><span className={styles.updatePill}>商品指標更新 {metricsDataset.updatedAt}</span></div>
            <div className={styles.productFilters}>{productCategories.map((item) => <button key={item} className={productCategory === item ? styles.filterActive : ""} onClick={() => { setProductCategory(item); setSelectedProductCode(""); setSelectedFacet(""); setSelectedProductKeyword(""); }}>{item}</button>)}</div>
            <div className={styles.productSelectorRow}>
              <select className={styles.productSelect} value={activeProduct?.code ?? ""} onChange={(event) => { setSelectedProductCode(event.target.value); setSelectedFacet(""); setSelectedProductKeyword(""); }}>
                {filteredProducts.map((item) => <option key={item.code} value={item.code}>{item.code}｜{item.name}</option>)}
              </select>
              <div className={styles.quickProducts}>
                {products.filter((item) => ["00878", "00922", "00881", "00701", "00657", "00725B"].includes(item.code)).map((item) => <button key={item.code} className={activeProduct?.code === item.code ? styles.quickProductActive : ""} onClick={() => { setProductCategory("全部"); setSelectedProductCode(item.code); setSelectedFacet(""); setSelectedProductKeyword(""); }}>{item.code}</button>)}
              </div>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}><div><span className={styles.sectionNo}>03｜商品基本面</span><h2>{activeProduct?.code}｜{activeProduct?.name}</h2><p className={styles.subheading}>{activeProduct?.officialCategory} · {activeProduct?.marketingCategory}</p></div></div>
            <div className={styles.metricGrid}>
              <div><span>AUM</span><b>{formatAum(displayedAum)}</b><DataBadge source={productMetric?.aum == null ? "mock" : "real"} /></div>
              <div><span>AUM MoM</span><b className={displayedAumMom < 0 ? styles.negative : styles.positive}>{formatPercent(displayedAumMom)}</b><DataBadge source={productMetric?.aumMom == null ? "mock" : "real"} /></div>
              <div><span>受益人數</span><b>{mockBeneficiaries.toLocaleString("zh-TW")}</b><DataBadge source="mock" /></div>
              <div><span>受益人 MoM</span><b className={displayedBeneficiariesMom < 0 ? styles.negative : styles.positive}>{formatPercent(displayedBeneficiariesMom)}</b><DataBadge source={productMetric?.beneficiariesMom == null ? "mock" : "real"} /></div>
              <div><span>定期定額</span><b>{mockDca.toLocaleString("zh-TW")} 萬</b><DataBadge source="mock" /></div>
              <div><span>定期定額 MoM</span><b className={displayedRecurringMom < 0 ? styles.negative : styles.positive}>{formatPercent(displayedRecurringMom)}</b><DataBadge source={productMetric?.recurringInvestmentMom == null ? "mock" : "real"} /></div>
              <div><span>淨申購</span><b className={displayedNetSubscription < 0 ? styles.negative : styles.positive}>{formatNet(displayedNetSubscription)}</b><DataBadge source={productMetric?.netSubscription == null ? "mock" : "real"} /></div>
              <div><span>配息頻率</span><b>{mockDividendFrequency}</b><DataBadge source="mock" /></div>
            </div>
          </section>

          <div className={styles.twoColumn}>
            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}><div><span className={styles.sectionNo}>04｜八大搜尋面向</span><h2>正式 Regional 涵蓋率</h2></div><DataBadge source="real" /></div>
              <div className={styles.facetGrid}>
                {facetSummaries.map((item, index) => <button key={item.facet} className={`${activeFacet === item.facet ? styles.facetActive : ""} ${item.partial === 0 ? styles.facetUnavailable : ""}`} onClick={() => { setSelectedFacet(item.facet); setSelectedProductKeyword(""); }}><span>{String(index + 1).padStart(2, "0")}</span><b>{item.facet}</b><small>{item.available}/{item.rows.length} 個詞至少三都有資料{item.available === 0 && item.partial > 0 ? `；${item.partial} 個僅部分可用` : ""}</small></button>)}
              </div>
            </section>

            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}><div><span className={styles.sectionNo}>05｜面向 × 關鍵字</span><h2>{activeFacet}</h2></div>{activeProductKeyword && <CoverageBadge count={activeProductKeyword.availableCount} quality={activeProductKeyword.regionalStatus} />}</div>
              <label className={styles.fieldLabel}>關鍵字
                <select className={styles.selectWide} value={activeProductKeyword?.keyword ?? ""} onChange={(event) => setSelectedProductKeyword(event.target.value)}>
                  {activeFacetRows.map((row) => <option key={row.keyword} value={row.keyword}>{row.keyword}｜{row.availableCount}/6 都</option>)}
                </select>
              </label>
              {activeProductKeyword && activeProductKeyword.availableCount > 0 ? (
                <>
                  <div className={styles.productRegionLayout}><TaiwanMap values={productRegions} selectedCity={selectedProductCity} onSelect={setSelectedProductCity} /><CityBars values={productRegions} selectedCity={selectedProductCity} onSelect={setSelectedProductCity} compact /></div>
                  <div className={styles.inlineInsight}>「{activeProductKeyword.keyword}」以 <b>{productTopCity}</b> 相對最高（Interest {formatRegion(activeProductKeyword.topInterest)}）{activeProductKeyword.spread === null ? "" : `，可用地區差異 ${activeProductKeyword.spread}`}。{facetAdvice(activeFacet)}</div>
                </>
              ) : <div className={styles.emptyMap}><span>此商品／面向尚無可用 Regional 資料</span><p>保留空狀態，不以 0 或推估值產生地區排行；可切換其他面向或商品。</p></div>}
            </section>
          </div>

          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}><div><span className={styles.sectionNo}>06｜互動城市洞察</span><h2>{selectedProductCity}｜搜尋需求證據</h2></div><DataBadge source="real" /></div>
            <div className={styles.cityInsightLayout}>
              <div className={styles.citySummary}><span>目前最高面向</span><strong>{cityTopFacet}</strong><p>{cityEvidence.length ? facetAdvice(cityTopFacet) : "此城市沒有可比較的商品關鍵字，請切換城市或商品。"}</p><button onClick={() => onToast(`已建立「${activeProduct?.code} × ${selectedProductCity}」行銷 brief`)} disabled={!cityEvidence.length}>建立地區行銷 brief ↗</button></div>
              <div className={styles.evidenceList}>{cityEvidence.length ? cityEvidence.map(({ row, value }) => <button key={`${row.facet}-${row.keyword}`} onClick={() => { setSelectedFacet(row.facet); setSelectedProductKeyword(row.keyword); }}><span><b>{row.keyword}</b><small>{row.facet}｜{row.stage}｜{row.availableCount}/6 都</small></span><strong>{formatRegion(value)}</strong></button>) : <div className={styles.listEmpty}>此城市暫無正式 Regional 證據。</div>}</div>
            </div>
            <p className={styles.dataNote}>Regional Interest 取自「已抓完」附件，共 {cathayRows.length.toLocaleString("zh-TW")} 筆規格；附件沒有 CMoney 指標欄位。商品基本面可匹配時取自既有 ETF 商品 JSON，其餘基本面欄位才使用示意資料並逐欄標示。</p>
          </section>
        </>
      )}

      <footer className={styles.methodology}><b>資料判讀：</b>Recent_Z ≥ 2 強勢升溫｜≥ 1 近期升溫｜-1 &lt; Z &lt; 1 觀察中｜≤ -1 降溫。Z-score 與 Regional Interest 是不同維度；Regional 僅比較同一關鍵字在六都的相對分布，缺值不補 0，「&lt;1」不視為缺值。</footer>

      {drawerGroup && (
        <div className={styles.drawerOverlay} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDrawerGroup(null); }}>
          <aside className={styles.groupDrawer} role="dialog" aria-modal="true" aria-labelledby="group-drawer-title">
            <div className={styles.drawerHeader}><div><span className={styles.sectionNo}>{category}｜共同群組</span><h2 id="group-drawer-title">{drawerGroup}</h2></div><button aria-label="關閉群組明細" onClick={() => setDrawerGroup(null)}>×</button></div>
            {activeDrawerRow ? (
              <>
                <label className={styles.fieldLabel}>群組關鍵字
                  <select className={styles.selectWide} value={activeDrawerRow.keyword} onChange={(event) => setDrawerKeyword(event.target.value)}>{drawerRows.map((row) => <option key={`${row.keyword}-${row.sourceType}`} value={row.keyword}>{row.keyword}｜Z {formatScore(row.recentZ)}</option>)}</select>
                </label>
                <div className={styles.drawerKpis}>
                  <div><span>Recent_Z</span><b>{formatScore(activeDrawerRow.recentZ)}</b><small>{statusFor(activeDrawerRow.recentZ)}</small></div>
                  <div><span>Historical Mean</span><b>{formatMean(activeDrawerRow.historicalMean)}</b></div>
                  <div><span>2026 Mean</span><b>{formatMean(activeDrawerRow.mean2026)}</b></div>
                  <div><span>近 3 月 Mean</span><b>{formatMean(activeDrawerRow.recentMean)}</b></div>
                </div>
                <div className={styles.drawerMeta}><span>{activeDrawerRow.stage}</span><span>{activeDrawerRow.attribute}</span>{drawerRegional ? <CoverageBadge count={drawerRegional.availableCount} quality={drawerRegional.quality} /> : <CoverageBadge count={0} quality="無 Regional 匹配" />}</div>
                <section className={styles.drawerSection}>
                  <div><h3>最近 26 週趨勢</h3><small>既有 trends.json 週頻序列</small></div>
                  {!activeTrend && <div className={styles.drawerLoading}>讀取週頻趨勢…</div>}
                  {activeTrend?.status === "ready" && activeTrend.series && <TrendMiniChart series={activeTrend.series} />}
                  {activeTrend?.status === "missing" && <div className={styles.drawerEmpty}>此關鍵字沒有可對應的週頻序列；保留空白，不產生假曲線。</div>}
                  {activeTrend?.status === "error" && <div className={styles.drawerEmpty}>週頻資料暫時無法載入，Z-score 主檔仍可正常判讀。</div>}
                </section>
                <section className={styles.drawerSection}>
                  <div><h3>同群組升溫關鍵字</h3><small>依 Recent_Z 排序</small></div>
                  <div className={styles.keywordCloud}>{drawerRows.slice(0, 12).map((row) => <button key={row.keyword} className={activeDrawerRow.keyword === row.keyword ? styles.keywordActive : ""} onClick={() => setDrawerKeyword(row.keyword)}>{row.keyword}<b>{formatScore(row.recentZ)}</b></button>)}</div>
                </section>
                <p className={styles.drawerNote}>來源：{activeDrawerRow.sourceType}｜{activeDrawerRow.sourceFile}。關鍵字以「詞 × ETF 類別」精確匹配，避免同名詞跨類別誤接。</p>
              </>
            ) : <div className={styles.drawerEmpty}>此群組目前沒有有效 Recent_Z。</div>}
          </aside>
        </div>
      )}
    </div>
  );
}
