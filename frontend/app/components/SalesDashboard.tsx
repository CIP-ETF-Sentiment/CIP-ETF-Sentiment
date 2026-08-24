"use client";

import { useMemo, useState } from "react";
import dataset from "@/public/data/sales-dashboard.json";
import styles from "./SalesDashboard.module.css";

type EtfTypeCode = "ACT" | "MKT" | "BOND" | "IND" | "DIV";
type DimensionCode = "DEMAND" | "TOPIC" | "TIMING" | "CONCERN";
type DimensionFilter = "ALL" | DimensionCode;
type WorkspacePage = "market" | "questions" | "products";
type PeriodKey = "1M" | "3M" | "6M" | "52W";
type MarketFilter = "ALL" | "HIGH" | "STREAK" | "RISING" | "HOT" | "FALLING";
type QuestionCategory = "選擇比較" | "購買通路" | "進場加碼" | "配息稅務" | "風險疑慮";
type Lifecycle = "剛升溫" | "持續升溫" | "短期反彈" | "近期轉弱" | "觀察中";
type LifecycleFilter = "ALL" | Lifecycle;
type ProductTypeFilter = "ALL" | EtfTypeCode;
type ProductSort = "short" | "long" | "subscription" | "holders" | "dca" | "aum";
type TopicStatus = "資料不足" | "近期下降" | "話題升溫" | "持續熱門" | "一般關注";

type KeywordMapping = {
  etfTypeCode: EtfTypeCode;
  etfType: string;
  productTheme: string;
  joinKey: string;
  isPrimary: boolean;
  recentZ: number | null;
  zValid: boolean;
};

type SalesKeyword = {
  id: string;
  name: string;
  dimensionCode: DimensionCode;
  dimension: string;
  latestRaw: number | null;
  previousRaw: number | null;
  weekDelta: number | null;
  percentile52: number | null;
  validWeeks52: number;
  trend52: Array<number | null>;
  mappings: KeywordMapping[];
};

type SalesProduct = {
  code: string;
  name: string;
  issuer: string;
  topicStatus: string;
  shortHeat: number | null;
  longHeat: number | null;
  aumTwd: number | null;
  aumMom: number | null;
  netSubscriptionTwd: number | null;
  holdersMom: number | null;
  dcaMom: number | null;
  return1mPct: number | null;
  joinKeys: string[];
  primaryJoinKeys: string[];
  etfTypeCodes: EtfTypeCode[];
};

type SalesDataset = {
  updatedAt: string;
  dateRange: { start: string; end: string };
  dates52: string[];
  etfTypes: Array<{ code: EtfTypeCode; label: string }>;
  dimensions: Array<{ code: DimensionCode; label: string; description: string }>;
  keywords: SalesKeyword[];
  products: SalesProduct[];
};

type KeywordAnalysis = {
  percentile: number | null;
  previousPercentile: number | null;
  percentileDelta: number | null;
  status: TopicStatus;
  lifecycle: Lifecycle;
  periodHigh: boolean;
  highValue: number | null;
  upStreak: number;
  downStreak: number;
  positiveWeeks52: number;
};

type EnrichedKeyword = SalesKeyword & { analysis: KeywordAnalysis };

const source = dataset as SalesDataset;
const PERIODS: Array<{ key: PeriodKey; label: string; weeks: number }> = [
  { key: "1M", label: "1個月", weeks: 4 },
  { key: "3M", label: "3個月", weeks: 13 },
  { key: "6M", label: "6個月", weeks: 26 },
  { key: "52W", label: "52週", weeks: 52 },
];
const QUESTION_CATEGORIES: QuestionCategory[] = ["選擇比較", "購買通路", "進場加碼", "配息稅務", "風險疑慮"];
const LIFECYCLES: Lifecycle[] = ["剛升溫", "持續升溫", "短期反彈", "近期轉弱", "觀察中"];
const MARKET_FILTERS: Array<{ key: MarketFilter; label: string }> = [
  { key: "ALL", label: "全部" },
  { key: "HIGH", label: "創新高" },
  { key: "STREAK", label: "連續上升" },
  { key: "RISING", label: "話題升溫" },
  { key: "HOT", label: "持續熱門" },
  { key: "FALLING", label: "近期下降" },
];
const MARKET_PAGE_SIZE = 18;
const DEFAULT_CATHAY_CODE = [...source.products]
  .filter(product => product.issuer === "國泰" && product.topicStatus !== "資料不足")
  .sort((left, right) => (right.shortHeat ?? -1) - (left.shortHeat ?? -1))[0]?.code ?? "";

function validNumbers(values: Array<number | null>) {
  return values.filter((value): value is number => value !== null);
}

function percentileRank(values: number[], current: number | null) {
  if (current === null || values.length === 0) return null;
  if (values.length === 1) return 100;
  const lower = values.filter(value => value < current).length;
  const equal = values.filter(value => value === current).length;
  return (lower + (equal - 1) / 2) / (values.length - 1) * 100;
}

function countStreak(values: Array<number | null>, direction: "up" | "down") {
  let streak = 0;
  for (let index = values.length - 1; index > 0; index -= 1) {
    const current = values[index];
    const previous = values[index - 1];
    if (current === null || previous === null) break;
    const matches = direction === "up" ? current > previous : current < previous;
    if (!matches) break;
    streak += 1;
  }
  return streak;
}

function analyzeKeyword(keyword: SalesKeyword, period: PeriodKey): KeywordAnalysis {
  const weeks = PERIODS.find(item => item.key === period)?.weeks ?? 13;
  const periodSeries = keyword.trend52.slice(-weeks);
  const periodValues = validNumbers(periodSeries);
  const latest = periodSeries.at(-1) ?? null;
  const previous = periodSeries.at(-2) ?? null;
  const percentile = percentileRank(periodValues, latest);
  const previousPercentile = percentileRank(periodValues, previous);
  const priorValues = validNumbers(periodSeries.slice(0, -1));
  const highValue = periodValues.length ? Math.max(...periodValues) : null;
  const periodHigh = latest !== null && priorValues.length > 0 && latest > Math.max(...priorValues);
  const upStreak = countStreak(keyword.trend52, "up");
  const downStreak = countStreak(keyword.trend52, "down");
  const positiveWeeks52 = keyword.trend52.filter(value => (value ?? 0) > 0).length;

  let status: TopicStatus = "一般關注";
  if (positiveWeeks52 < 13) status = "資料不足";
  else if (downStreak >= 2) status = "近期下降";
  else if (periodHigh || upStreak >= 3) status = "話題升溫";
  else if ((percentile ?? 0) >= 80) status = "持續熱門";

  let lifecycle: Lifecycle = "觀察中";
  if (downStreak >= 2) lifecycle = "近期轉弱";
  else if (upStreak >= 4) lifecycle = "持續升溫";
  else if (upStreak >= 2) lifecycle = "剛升溫";
  else if (
    latest !== null
    && previous !== null
    && latest > previous
    && periodSeries.length >= 3
    && periodSeries.at(-3) !== null
    && previous < (periodSeries.at(-3) ?? previous)
  ) lifecycle = "短期反彈";

  return {
    percentile,
    previousPercentile,
    percentileDelta: percentile === null || previousPercentile === null ? null : percentile - previousPercentile,
    status,
    lifecycle,
    periodHigh,
    highValue,
    upStreak,
    downStreak,
    positiveWeeks52,
  };
}

function formatPercentile(value: number | null) {
  return value === null ? "—" : `${Math.round(value)}百分位`;
}

function signed(value: number | null, digits = 0, suffix = "") {
  if (value === null) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}${suffix}`;
}

function money(value: number | null, withSign = false) {
  if (value === null) return "—";
  const amount = value / 100_000_000;
  return `${withSign && amount > 0 ? "+" : ""}${amount.toFixed(1)}億`;
}

function ratio(value: number | null) {
  return value === null ? "—" : signed(value * 100, 1, "%");
}

function statusClass(status: string) {
  if (status === "持續熱門") return styles.statusHot;
  if (status === "話題升溫") return styles.statusRising;
  if (status === "近期下降") return styles.statusFalling;
  if (status === "資料不足") return styles.statusInsufficient;
  return styles.statusGeneral;
}

function questionCategoryOf(keyword: SalesKeyword): QuestionCategory | null {
  const name = keyword.name.toLocaleLowerCase("zh-TW");
  if (/怎麼選|比較|推薦|vs|差別|哪一檔/.test(name)) return "選擇比較";
  if (/怎麼買|申購|券商|通路|定期定額/.test(name)) return "購買通路";
  if (/進場|加碼|買點|停利|停損|逢低|現在買|何時|募集/.test(name)) return "進場加碼";
  if (/配息|稅|二代健保|殖利率|除息/.test(name)) return "配息稅務";
  if (/風險|會賠|泡沫|套牢|追高|下跌|修正|溢價|疑慮/.test(name)) return "風險疑慮";
  if (keyword.dimensionCode === "CONCERN") return "風險疑慮";
  if (keyword.dimensionCode === "TIMING") return "進場加碼";
  return null;
}

function productMetric(product: SalesProduct, sort: ProductSort) {
  if (sort === "long") return product.longHeat;
  if (sort === "subscription") return product.netSubscriptionTwd;
  if (sort === "holders") return product.holdersMom;
  if (sort === "dca") return product.dcaMom;
  if (sort === "aum") return product.aumTwd;
  return product.shortHeat;
}

function escapeCsv(value: string | number | null) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function downloadCsv(filename: string, rows: Array<Array<string | number | null>>) {
  const csv = rows.map(row => row.map(escapeCsv).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function MiniBars({ values }: { values: Array<number | null> }) {
  const recent = values.slice(-8);
  const valid = validNumbers(recent);
  const max = valid.length ? Math.max(...valid) : 1;
  return (
    <span className={styles.miniBars} aria-label="近8週趨勢">
      {recent.map((value, index) => (
        <i key={index} style={{ height: `${Math.max(8, ((value ?? 0) / Math.max(1, max)) * 30)}px` }} />
      ))}
    </span>
  );
}

function TrendChart({ keyword, period }: { keyword: SalesKeyword; period: PeriodKey }) {
  const values = keyword.trend52;
  const valid = validNumbers(values);
  const min = valid.length ? Math.min(...valid) : 0;
  const max = valid.length ? Math.max(...valid) : 100;
  const span = max - min || 1;
  const periodWeeks = PERIODS.find(item => item.key === period)?.weeks ?? 13;
  const points = values.map((value, index) => {
    if (value === null) return null;
    return {
      value,
      x: (index / Math.max(1, values.length - 1)) * 720,
      y: 190 - ((value - min) / span) * 155,
      percentile: percentileRank(validNumbers(values.slice(Math.max(0, index - periodWeeks + 1), index + 1)), value),
      date: source.dates52[index] ?? "—",
    };
  }).filter((point): point is NonNullable<typeof point> => point !== null);

  return (
    <div className={styles.chartWrap}>
      <svg className={styles.trendChart} viewBox="0 0 720 220" role="img" aria-label={`${keyword.name}近52週 Raw GT 趨勢`}>
        <line x1="0" x2="720" y1="190" y2="190" className={styles.chartBaseline} />
        <polyline points={points.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ")} className={styles.chartLine} />
        {points.map(point => (
          <circle key={`${point.date}-${point.x}`} cx={point.x} cy={point.y} r="4" className={styles.chartPoint}>
            <title>{`${point.date}｜Raw GT ${point.value}｜${formatPercentile(point.percentile)}`}</title>
          </circle>
        ))}
      </svg>
      <div className={styles.chartAxis}><span>{source.dates52[0]}</span><span>{source.dates52[source.dates52.length - 1]}</span></div>
    </div>
  );
}

export default function SalesDashboard() {
  const [page, setPage] = useState<WorkspacePage>("market");
  const [period, setPeriod] = useState<PeriodKey>("3M");
  const [dimension, setDimension] = useState<DimensionFilter>("ALL");
  const [marketFilter, setMarketFilter] = useState<MarketFilter>("ALL");
  const [marketQuery, setMarketQuery] = useState("");
  const [marketPage, setMarketPage] = useState(1);
  const [selectedKeywordId, setSelectedKeywordId] = useState("");
  const [questionCategory, setQuestionCategory] = useState<QuestionCategory>("選擇比較");
  const [questionQuery, setQuestionQuery] = useState("");
  const [topicQuery, setTopicQuery] = useState("配息");
  const [lifecycle, setLifecycle] = useState<LifecycleFilter>("ALL");
  const [productType, setProductType] = useState<ProductTypeFilter>("ALL");
  const [productQuery, setProductQuery] = useState("");
  const [productSort, setProductSort] = useState<ProductSort>("short");
  const [selectedProductCode, setSelectedProductCode] = useState(DEFAULT_CATHAY_CODE);

  const selectedPeriod = PERIODS.find(item => item.key === period) ?? PERIODS[1];
  const enrichedKeywords = useMemo<EnrichedKeyword[]>(
    () => source.keywords.map(keyword => ({ ...keyword, analysis: analyzeKeyword(keyword, period) })),
    [period],
  );
  const visibleKeywords = useMemo(
    () => enrichedKeywords.filter(keyword => keyword.analysis.status !== "資料不足"),
    [enrichedKeywords],
  );

  const dimensionSummaries = useMemo(() => source.dimensions.map(item => {
    const keywords = visibleKeywords.filter(keyword => keyword.dimensionCode === item.code);
    return {
      ...item,
      total: keywords.length,
      highs: keywords.filter(keyword => keyword.analysis.periodHigh).length,
      rising: keywords.filter(keyword => keyword.analysis.upStreak >= 3).length,
    };
  }), [visibleKeywords]);

  const marketKeywords = useMemo(() => {
    const normalized = marketQuery.trim().toLocaleLowerCase("zh-TW");
    return visibleKeywords
      .filter(keyword => dimension === "ALL" || keyword.dimensionCode === dimension)
      .filter(keyword => !normalized || keyword.name.toLocaleLowerCase("zh-TW").includes(normalized))
      .filter(keyword => {
        if (marketFilter === "HIGH") return keyword.analysis.periodHigh;
        if (marketFilter === "STREAK") return keyword.analysis.upStreak >= 3;
        if (marketFilter === "RISING") return keyword.analysis.status === "話題升溫";
        if (marketFilter === "HOT") return keyword.analysis.status === "持續熱門";
        if (marketFilter === "FALLING") return keyword.analysis.status === "近期下降";
        return true;
      })
      .sort((left, right) => (right.analysis.percentile ?? -1) - (left.analysis.percentile ?? -1) || left.id.localeCompare(right.id));
  }, [dimension, marketFilter, marketQuery, visibleKeywords]);

  const marketTotalPages = Math.max(1, Math.ceil(marketKeywords.length / MARKET_PAGE_SIZE));
  const safeMarketPage = Math.min(marketPage, marketTotalPages);
  const visibleMarketKeywords = marketKeywords.slice((safeMarketPage - 1) * MARKET_PAGE_SIZE, safeMarketPage * MARKET_PAGE_SIZE);
  const selectedKeyword = marketKeywords.find(keyword => keyword.id === selectedKeywordId) ?? marketKeywords[0] ?? null;

  const categorizedQuestions = useMemo(() => visibleKeywords
    .map(keyword => ({ ...keyword, questionCategory: questionCategoryOf(keyword) }))
    .filter((keyword): keyword is EnrichedKeyword & { questionCategory: QuestionCategory } => keyword.questionCategory !== null), [visibleKeywords]);

  const questionSummaries = useMemo(() => QUESTION_CATEGORIES.map(category => {
    const keywords = categorizedQuestions.filter(keyword => keyword.questionCategory === category);
    return { category, total: keywords.length, hot: keywords.filter(keyword => (keyword.analysis.percentile ?? 0) >= 80).length };
  }), [categorizedQuestions]);

  const questionRows = useMemo(() => {
    const normalized = questionQuery.trim().toLocaleLowerCase("zh-TW");
    return categorizedQuestions
      .filter(keyword => keyword.questionCategory === questionCategory)
      .filter(keyword => !normalized || keyword.name.toLocaleLowerCase("zh-TW").includes(normalized))
      .sort((left, right) => (right.analysis.percentile ?? -1) - (left.analysis.percentile ?? -1));
  }, [categorizedQuestions, questionCategory, questionQuery]);

  const topicBase = useMemo(() => {
    const normalized = topicQuery.trim().toLocaleLowerCase("zh-TW");
    return visibleKeywords
      .filter(keyword => !normalized || keyword.name.toLocaleLowerCase("zh-TW").includes(normalized))
      .sort((left, right) => (right.analysis.percentile ?? -1) - (left.analysis.percentile ?? -1));
  }, [topicQuery, visibleKeywords]);
  const topicRows = lifecycle === "ALL" ? topicBase : topicBase.filter(keyword => keyword.analysis.lifecycle === lifecycle);

  const cathayProducts = useMemo(
    () => source.products.filter(product => product.issuer === "國泰" && product.topicStatus !== "資料不足"),
    [],
  );
  const visibleCathayProducts = useMemo(() => {
    const normalized = productQuery.trim().toLocaleLowerCase("zh-TW");
    return cathayProducts
      .filter(product => productType === "ALL" || product.etfTypeCodes.includes(productType))
      .filter(product => !normalized || `${product.code} ${product.name}`.toLocaleLowerCase("zh-TW").includes(normalized))
      .sort((left, right) => (productMetric(right, productSort) ?? Number.NEGATIVE_INFINITY) - (productMetric(left, productSort) ?? Number.NEGATIVE_INFINITY));
  }, [cathayProducts, productQuery, productSort, productType]);

  const selectedProduct = cathayProducts.find(product => product.code === selectedProductCode) ?? cathayProducts[0] ?? null;
  const peerType = selectedProduct?.etfTypeCodes[0] ?? null;
  const peerTypeMeta = source.etfTypes.find(item => item.code === peerType) ?? null;
  const peerProducts = useMemo(() => peerType === null ? [] : source.products
    .filter(product => product.etfTypeCodes.includes(peerType))
    .filter(product => product.topicStatus !== "資料不足")
    .sort((left, right) => (right.shortHeat ?? -1) - (left.shortHeat ?? -1)), [peerType]);

  const turningGroups = [
    { title: "本週新進連續上升", note: "本週第一次達到連續3週上升", items: visibleKeywords.filter(keyword => keyword.analysis.upStreak === 3) },
    { title: `創${selectedPeriod.label}新高`, note: "最新 Raw GT 高於期間內先前各週", items: visibleKeywords.filter(keyword => keyword.analysis.periodHigh) },
    { title: "持續升溫", note: "目前已連續4週以上上升", items: visibleKeywords.filter(keyword => keyword.analysis.upStreak >= 4) },
    { title: "近期轉弱", note: "目前已連續2週以上下降", items: visibleKeywords.filter(keyword => keyword.analysis.downStreak >= 2) },
  ];

  function changePeriod(nextPeriod: PeriodKey) {
    setPeriod(nextPeriod);
    setMarketPage(1);
  }

  function exportActivePage() {
    if (page === "market") {
      downloadCsv(`市場搜尋動態_${period}_${source.updatedAt}.csv`, [
        ["搜尋字詞", "面向", "目前狀態", `${period}自身位置`, "較上週百分位", "期間內高點", "連續上升", "連續下降"],
        ...marketKeywords.map(keyword => [keyword.name, keyword.dimension, keyword.analysis.status, formatPercentile(keyword.analysis.percentile), signed(keyword.analysis.percentileDelta, 0, "百分位"), keyword.analysis.highValue, keyword.analysis.upStreak, keyword.analysis.downStreak]),
      ]);
      return;
    }
    if (page === "questions") {
      downloadCsv(`客戶問題_${period}_${source.updatedAt}.csv`, [
        ["搜尋字詞", "問題分類", "面向", "目前狀態", `${period}自身位置`, "生命週期"],
        ...questionRows.map(keyword => [keyword.name, keyword.questionCategory, keyword.dimension, keyword.analysis.status, formatPercentile(keyword.analysis.percentile), keyword.analysis.lifecycle]),
      ]);
      return;
    }
    downloadCsv(`國泰ETF產品雷達_${source.updatedAt}.csv`, [
      ["ETF代碼", "ETF名稱", "ETF分類", "話題狀態", "近期自身熱度", "長期自身熱度", "AUM", "本期淨申購", "受益人月增率", "定期定額月增率", "近1月報酬率"],
      ...visibleCathayProducts.map(product => [product.code, product.name, product.etfTypeCodes.map(code => source.etfTypes.find(item => item.code === code)?.label ?? code).join("／"), product.topicStatus, formatPercentile(product.shortHeat), formatPercentile(product.longHeat), product.aumTwd, product.netSubscriptionTwd, product.holdersMom, product.dcaMom, product.return1mPct]),
    ]);
  }

  return (
    <div className={styles.dashboard}>
      <button id="sales-export" className={styles.exportHook} type="button" onClick={exportActivePage} tabIndex={-1} aria-hidden="true" />

      <section className={styles.intro}>
        <div>
          <span className="eyebrow">CHANNEL SALES INTELLIGENCE</span>
          <h1>通路業務市場情報</h1>
          <p>先判讀市場搜尋，再準備客戶溝通，最後回到國泰產品與同類市場查找，將三件工作放在同一條清楚路徑。</p>
          <div className={styles.introNotes}>
            <span>百分位只代表各字詞／產品相對自身歷史位置</span>
            <span className={styles.estimateNote}>多期間狀態 · 展示推估</span>
          </div>
        </div>
        <div className={styles.syncBadge}><i /><span>週資料已同步</span><b>{source.updatedAt.replaceAll("-", "/")}</b></div>
      </section>

      <nav className={styles.pageTabs} aria-label="業務工作頁">
        {([
          { key: "market", number: "01", title: "市場搜尋動態", note: "市場判讀" },
          { key: "questions", number: "02", title: "客戶問題與主題探索", note: "溝通準備" },
          { key: "products", number: "03", title: "國泰 ETF 產品雷達", note: "產品查找" },
        ] as const).map(item => (
          <button key={item.key} type="button" className={page === item.key ? styles.activePage : ""} onClick={() => setPage(item.key)} aria-current={page === item.key ? "page" : undefined}>
            <i>{item.number}</i><span><b>{item.title}</b><small>{item.note}</small></span>
          </button>
        ))}
      </nav>

      {page === "market" && (
        <section className={`${styles.workSection} ${styles.greenTop}`}>
          <header className={styles.sectionHeader}>
            <div><span>MARKET LISTENING</span><h2>市場搜尋動態</h2><p>先看四大面向目前位於自身歷史的什麼位置，再直接往下辨認本週轉折與單一字詞走勢。</p></div>
            <div className={styles.readPath}>整體狀態 <i>→</i> 本週轉折 <i>→</i> 字詞細看</div>
          </header>

          <div className={styles.summaryGrid}>
            {dimensionSummaries.map(item => (
              <button key={item.code} type="button" className={dimension === item.code ? styles.activeSummary : ""} onClick={() => { setDimension(item.code); setMarketPage(1); }}>
                <span>{item.label}</span><small>{item.description}</small><b>{item.highs} / {item.total}</b><em>{selectedPeriod.label}有 {item.highs} 組創新高 · {item.rising} 組連續上升</em>
              </button>
            ))}
          </div>

          <div className={styles.controlsBar}>
            <div className={styles.segmented} aria-label="資料期間">{PERIODS.map(item => <button key={item.key} type="button" className={period === item.key ? styles.activeControl : ""} onClick={() => changePeriod(item.key)}>{item.label}</button>)}</div>
            <button type="button" className={`${styles.allDimensionButton} ${dimension === "ALL" ? styles.activeControl : ""}`} onClick={() => { setDimension("ALL"); setMarketPage(1); }}>全部面向</button>
            <label className={styles.searchBox}>⌕<input id="keyword-search" value={marketQuery} onChange={event => { setMarketQuery(event.target.value); setMarketPage(1); }} placeholder="搜尋頁面內的搜尋字詞" /></label>
          </div>
          <div className={styles.filterRow}>{MARKET_FILTERS.map(item => <button key={item.key} type="button" className={marketFilter === item.key ? styles.activeFilter : ""} onClick={() => { setMarketFilter(item.key); setMarketPage(1); }}>{item.label}</button>)}</div>

          <div className={styles.tableShell}>
            <table className={styles.dataTable}>
              <thead><tr><th>搜尋字詞／面向</th><th>目前狀態</th><th>{selectedPeriod.label}自身位置</th><th>較上週百分位</th><th>期間內高點</th><th>連續變化</th><th>近8週</th></tr></thead>
              <tbody>
                {visibleMarketKeywords.map(keyword => (
                  <tr key={keyword.id} className={selectedKeyword?.id === keyword.id ? styles.selectedRow : ""}>
                    <td><button type="button" className={styles.keywordButton} onClick={() => setSelectedKeywordId(keyword.id)}><b>{keyword.name}</b><small>{keyword.dimension}</small></button></td>
                    <td><span className={`${styles.statusBadge} ${statusClass(keyword.analysis.status)}`}>{keyword.analysis.status}</span></td>
                    <td><b className={styles.numeric}>{formatPercentile(keyword.analysis.percentile)}</b><small>近{selectedPeriod.weeks}週</small></td>
                    <td><b className={(keyword.analysis.percentileDelta ?? 0) >= 0 ? styles.up : styles.down}>{signed(keyword.analysis.percentileDelta, 0, "百分位")}</b></td>
                    <td>{keyword.analysis.periodHigh ? <b className={styles.orangeText}>目前為期間新高</b> : <span>距高點 {keyword.analysis.highValue === null || keyword.latestRaw === null ? "—" : Math.max(0, keyword.analysis.highValue - keyword.latestRaw)} GT</span>}</td>
                    <td>{keyword.analysis.upStreak > 0 ? `連${keyword.analysis.upStreak}週上升` : keyword.analysis.downStreak > 0 ? `連${keyword.analysis.downStreak}週下降` : "本週持平"}</td>
                    <td><MiniBars values={keyword.trend52} /></td>
                  </tr>
                ))}
                {visibleMarketKeywords.length === 0 && <tr><td colSpan={7}><div className={styles.emptyState}>找不到符合目前條件的搜尋字詞</div></td></tr>}
              </tbody>
            </table>
          </div>
          <div className={styles.pagination}><span>共 {marketKeywords.length} 組結果</span><div><button type="button" disabled={safeMarketPage === 1} onClick={() => setMarketPage(value => Math.max(1, value - 1))}>上一頁</button><b>{safeMarketPage} / {marketTotalPages}</b><button type="button" disabled={safeMarketPage === marketTotalPages} onClick={() => setMarketPage(value => Math.min(marketTotalPages, value + 1))}>下一頁</button></div></div>

          <div className={styles.subsectionHeading}><div><span>THIS WEEK</span><h3>本週轉折雷達</h3><p>用同一批資料的展示旗標辨識「剛發生的變化」，正式串接後直接替換為整合資料中的 Flag。</p></div><span className={styles.estimatePill}>展示推估</span></div>
          <div className={styles.turningGrid}>
            {turningGroups.map(group => (
              <article key={group.title}><header><span>{group.title}</span><b>{group.items.length}</b></header><p>{group.note}</p><div>{group.items.slice(0, 4).map(keyword => <button type="button" key={keyword.id} onClick={() => { setDimension("ALL"); setMarketFilter("ALL"); setMarketQuery(""); setSelectedKeywordId(keyword.id); document.getElementById("keyword-detail")?.scrollIntoView({ behavior: "smooth" }); }}><span>{keyword.name}</span><b>{formatPercentile(keyword.analysis.percentile)}</b></button>)}{group.items.length === 0 && <small>本週尚無符合訊號</small>}</div></article>
            ))}
          </div>

          <div className={styles.keywordDetail} id="keyword-detail">
            {selectedKeyword ? <>
              <div className={styles.detailHeader}><div><span>KEYWORD DETAIL</span><h3>{selectedKeyword.name}</h3><p>{selectedKeyword.dimension} · {selectedKeyword.analysis.status} · 近52週有搜尋量 {selectedKeyword.analysis.positiveWeeks52} 週</p></div><span className={`${styles.statusBadge} ${statusClass(selectedKeyword.analysis.status)}`}>{formatPercentile(selectedKeyword.analysis.percentile)}</span></div>
              <div className={styles.detailMetrics}><div><span>本週 Raw GT</span><b>{selectedKeyword.latestRaw ?? "—"}</b></div><div><span>較上週 Raw GT</span><b className={(selectedKeyword.weekDelta ?? 0) >= 0 ? styles.up : styles.down}>{signed(selectedKeyword.weekDelta)}</b></div><div><span>{selectedPeriod.label}高點</span><b>{selectedKeyword.analysis.highValue ?? "—"}</b></div><div><span>生命週期</span><b>{selectedKeyword.analysis.lifecycle}</b></div></div>
              <TrendChart keyword={selectedKeyword} period={period} />
              <p className={styles.hoverHint}>將游標移到折線節點，可查看日期、Raw GT 與當期自身百分位。</p>
            </> : <div className={styles.emptyState}>請先選擇一個搜尋字詞</div>}
          </div>
        </section>
      )}

      {page === "questions" && (
        <section className={`${styles.workSection} ${styles.orangeTop}`}>
          <header className={styles.sectionHeader}>
            <div><span>SALES ENABLEMENT</span><h2>客戶問題與主題探索</h2><p>把「客戶可能會問什麼」和「題材目前處於什麼階段」放在一起，支援理專教育、客說會與 FAQ 準備。</p></div>
            <div className={styles.readPath}>客戶問題 <i>→</i> 主題深挖 <i>→</i> 生命週期</div>
          </header>

          <div className={styles.questionCategoryGrid}>
            {questionSummaries.map(item => <button key={item.category} type="button" className={questionCategory === item.category ? styles.activeQuestion : ""} onClick={() => { setQuestionCategory(item.category); setQuestionQuery(""); }}><span>{item.category}</span><b>{item.total}</b><small>{item.hot} 組位於80百分位以上</small></button>)}
          </div>

          <div className={styles.subsectionHeading}><div><span>CUSTOMER QUESTIONS</span><h3>客戶問題雷達</h3><p>目前分類由搜尋字詞與四大面向產生展示資料；正式串接後改讀「客戶問題Flag／客戶問題分類」。</p></div><span className={styles.estimatePill}>展示分類</span></div>
          <div className={styles.controlsBar}>
            <div className={styles.segmented}>{PERIODS.map(item => <button key={item.key} type="button" className={period === item.key ? styles.activeControl : ""} onClick={() => changePeriod(item.key)}>{item.label}</button>)}</div>
            <label className={styles.searchBox}>⌕<input value={questionQuery} onChange={event => setQuestionQuery(event.target.value)} placeholder={`搜尋「${questionCategory}」內的問題`} /></label>
          </div>
          <div className={styles.tableShell}>
            <table className={styles.dataTable}>
              <thead><tr><th>問題搜尋字詞</th><th>問題分類</th><th>面向</th><th>目前狀態</th><th>自身位置</th><th>期間內高點</th><th>主題探索</th></tr></thead>
              <tbody>{questionRows.slice(0, 24).map(keyword => <tr key={keyword.id}><td><b>{keyword.name}</b></td><td>{keyword.questionCategory}</td><td>{keyword.dimension}</td><td><span className={`${styles.statusBadge} ${statusClass(keyword.analysis.status)}`}>{keyword.analysis.status}</span></td><td><b className={styles.numeric}>{formatPercentile(keyword.analysis.percentile)}</b></td><td>{keyword.analysis.periodHigh ? <span className={styles.orangeText}>目前為期間新高</span> : `${keyword.analysis.highValue ?? "—"} GT`}</td><td><button type="button" className={styles.inlineAction} onClick={() => { setTopicQuery(keyword.name); setLifecycle("ALL"); document.getElementById("topic-explorer")?.scrollIntoView({ behavior: "smooth" }); }}>探索 →</button></td></tr>)}{questionRows.length === 0 && <tr><td colSpan={7}><div className={styles.emptyState}>目前分類沒有符合條件的客戶問題</div></td></tr>}</tbody>
            </table>
          </div>
          {questionRows.length > 24 && <p className={styles.resultNote}>目前顯示前24筆，共 {questionRows.length} 筆；可用搜尋框縮小範圍。</p>}

          <div className={styles.explorerPanel} id="topic-explorer">
            <div className={styles.explorerHeader}><div><span>TOPIC EXPLORER</span><h3>主題探索器＋生命週期</h3><p>只做搜尋字詞的文字包含查詢，不進行語意擴充或自動推論。</p></div><label className={styles.searchBox}>⌕<input value={topicQuery} onChange={event => { setTopicQuery(event.target.value); setLifecycle("ALL"); }} placeholder="輸入主題，例如：配息" /></label></div>
            <div className={styles.lifecycleGrid}>{LIFECYCLES.map(item => { const count = topicBase.filter(keyword => keyword.analysis.lifecycle === item).length; return <button type="button" key={item} className={lifecycle === item ? styles.activeLifecycle : ""} onClick={() => setLifecycle(current => current === item ? "ALL" : item)}><span>{item}</span><b>{count}</b><small>{lifecycle === item ? "再次點擊取消" : "篩選相關字詞"}</small></button>; })}</div>
            <div className={styles.topicList}>{topicRows.slice(0, 18).map(keyword => <button type="button" key={keyword.id} onClick={() => { setPage("market"); setSelectedKeywordId(keyword.id); setDimension("ALL"); setMarketFilter("ALL"); setMarketQuery(""); }}><span><b>{keyword.name}</b><small>{keyword.dimension} · {keyword.analysis.lifecycle}</small></span><strong>{formatPercentile(keyword.analysis.percentile)}</strong></button>)}{topicRows.length === 0 && <div className={styles.emptyState}>找不到包含「{topicQuery}」的搜尋字詞</div>}</div>
          </div>
        </section>
      )}

      {page === "products" && (
        <section className={`${styles.workSection} ${styles.greenTop}`}>
          <header className={styles.sectionHeader}>
            <div><span>OWN PRODUCT INTELLIGENCE</span><h2>國泰 ETF 產品雷達</h2><p>先看國泰 ETF 相對自身歷史的關注位置，再點選單一產品查看同分類市場是否同步變化。</p></div>
            <div className={styles.readPath}>國泰主表 <i>→</i> 點選產品 <i>→</i> 同類市場</div>
          </header>

          <div className={styles.productKpis}>
            <article><span>國泰 ETF 總數</span><b>{cathayProducts.length}</b><small>發行投信為國泰</small></article>
            <article><span>近期90百分位以上</span><b>{cathayProducts.filter(product => (product.shortHeat ?? 0) >= 90).length}</b><small>近期自身熱度 ≥ 90</small></article>
            <article><span>本期淨申購為正</span><b>{cathayProducts.filter(product => (product.netSubscriptionTwd ?? 0) > 0).length}</b><small>淨申購大於0</small></article>
            <article><span>受益人數增加</span><b>{cathayProducts.filter(product => (product.holdersMom ?? 0) > 0).length}</b><small>受益人月增率大於0</small></article>
          </div>

          <div className={styles.productControls}>
            <label><span>ETF 分類</span><select value={productType} onChange={event => setProductType(event.target.value as ProductTypeFilter)}><option value="ALL">全部分類</option>{source.etfTypes.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label>
            <label className={styles.growControl}><span>搜尋 ETF</span><input value={productQuery} onChange={event => setProductQuery(event.target.value)} placeholder="輸入 ETF 代碼或名稱" /></label>
            <label><span>排序</span><select value={productSort} onChange={event => setProductSort(event.target.value as ProductSort)}><option value="short">依近期自身熱度</option><option value="long">依長期自身熱度</option><option value="subscription">依本期淨申購</option><option value="holders">依受益人月增率</option><option value="dca">依定期定額月增率</option><option value="aum">依資產規模</option></select></label>
          </div>

          <div className={styles.tableShell}>
            <table className={styles.dataTable}>
              <thead><tr><th>國泰 ETF</th><th>分類／狀態</th><th>近期自身熱度</th><th>長期自身熱度</th><th>AUM</th><th>本期淨申購</th><th>受益人月增率</th><th>定期定額月增率</th><th>近1月報酬率</th></tr></thead>
              <tbody>{visibleCathayProducts.map(product => <tr key={product.code} className={selectedProduct?.code === product.code ? styles.selectedProductRow : ""}><td><button type="button" className={styles.productNameButton} onClick={() => setSelectedProductCode(product.code)}><b>{product.code}</b><span>{product.name}</span></button></td><td><span>{product.etfTypeCodes.map(code => source.etfTypes.find(item => item.code === code)?.label ?? code).join("／")}</span><span className={`${styles.statusBadge} ${statusClass(product.topicStatus)}`}>{product.topicStatus}</span></td><td><b className={styles.orangeText}>{formatPercentile(product.shortHeat)}</b></td><td>{formatPercentile(product.longHeat)}</td><td>{money(product.aumTwd)}</td><td><b className={product.netSubscriptionTwd === null ? "" : product.netSubscriptionTwd >= 0 ? styles.up : styles.down}>{money(product.netSubscriptionTwd, true)}</b></td><td><b className={product.holdersMom === null ? "" : product.holdersMom >= 0 ? styles.up : styles.down}>{ratio(product.holdersMom)}</b></td><td><b className={product.dcaMom === null ? "" : product.dcaMom >= 0 ? styles.up : styles.down}>{ratio(product.dcaMom)}</b></td><td><b className={product.return1mPct === null ? "" : product.return1mPct >= 0 ? styles.up : styles.down}>{signed(product.return1mPct, 1, "%")}</b></td></tr>)}{visibleCathayProducts.length === 0 && <tr><td colSpan={9}><div className={styles.emptyState}>找不到符合條件的國泰 ETF</div></td></tr>}</tbody>
            </table>
          </div>

          <div className={styles.peerPanel}>
            {selectedProduct ? <>
              <div className={styles.selectedProductHeader}><div><span>同類市場參考</span><h3>{selectedProduct.code} · {selectedProduct.name}</h3><p>{peerTypeMeta?.label ?? "ETF"}分類｜僅 Highlight 選定產品，不代表推薦。</p></div><span className={styles.cathayBadge}>國泰產品</span></div>
              <div className={styles.peerKpis}><div><span>同類型 ETF</span><b>{peerProducts.length}</b></div><div><span>80百分位以上</span><b>{peerProducts.filter(product => (product.shortHeat ?? 0) >= 80).length}</b></div><div><span>90百分位以上</span><b>{peerProducts.filter(product => (product.shortHeat ?? 0) >= 90).length}</b></div><div><span>本期淨申購為正</span><b>{peerProducts.filter(product => (product.netSubscriptionTwd ?? 0) > 0).length}</b></div><div><span>受益人數增加</span><b>{peerProducts.filter(product => (product.holdersMom ?? 0) > 0).length}</b></div><div><span>定期定額增加</span><b>{peerProducts.filter(product => (product.dcaMom ?? 0) > 0).length}</b></div></div>
              <div className={styles.tableShell}>
                <table className={styles.dataTable}><thead><tr><th>ETF／發行投信</th><th>近期熱度</th><th>話題狀態</th><th>淨申購</th><th>受益人月增率</th><th>定期定額月增率</th><th>AUM</th><th>近1月報酬率</th></tr></thead><tbody>{peerProducts.map(product => <tr key={product.code} className={product.code === selectedProduct.code ? styles.selectedProductRow : ""}><td><b>{product.code} · {product.name}</b><small>{product.issuer}</small></td><td>{formatPercentile(product.shortHeat)}</td><td><span className={`${styles.statusBadge} ${statusClass(product.topicStatus)}`}>{product.topicStatus}</span></td><td><b className={product.netSubscriptionTwd === null ? "" : product.netSubscriptionTwd >= 0 ? styles.up : styles.down}>{money(product.netSubscriptionTwd, true)}</b></td><td>{ratio(product.holdersMom)}</td><td>{ratio(product.dcaMom)}</td><td>{money(product.aumTwd)}</td><td>{signed(product.return1mPct, 1, "%")}</td></tr>)}</tbody></table>
              </div>
            </> : <div className={styles.emptyState}>請先選擇一檔國泰 ETF</div>}
          </div>
        </section>
      )}

      <p className={styles.disclaimer}>Google Trends 指數為 0–100 的相對搜尋熱度，不等同實際搜尋量；百分位僅能比較同一搜尋字詞或產品自身歷史位置。多期間狀態、客戶問題分類與生命週期目前由既有資料產生展示推估，待正式整合欄位提供後應直接替換，不構成投資建議。資料截至 {source.updatedAt.replaceAll("-", "/")}。</p>
    </div>
  );
}
