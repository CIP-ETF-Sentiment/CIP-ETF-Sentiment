"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dataset from "@/public/data/zscore.json";
import {
  type Category,
  type ZScoreDataset,
} from "@/app/lib/zscore";
import type { TrendSeries } from "@/app/lib/trends.server";

const CATEGORY_ORDER = ["active_etf", "bond_etf", "market_cap_etf", "sector_etf", "high_dividend_etf"];
const CATEGORY_COLORS = ["#4ab234", "#fba81a", "#239ee1", "#3c902a", "#f08f23"];
function useCanvasSize(canvasRef: React.RefObject<HTMLCanvasElement | null>, draw: (canvas: HTMLCanvasElement) => void, deps: unknown[]) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const redraw = () => draw(canvas);
    redraw();
    window.addEventListener("resize", redraw);
    return () => window.removeEventListener("resize", redraw);
    // draw is intentionally recreated from the explicit dependency list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

function setupCanvas(canvas: HTMLCanvasElement, height = 230) {
  const parent = canvas.parentElement;
  if (!parent) return null;
  const ratio = window.devicePixelRatio || 1;
  const width = parent.clientWidth;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

function CategoryTrendCanvas({ trends, selectedSlug }: { trends: TrendSeries; selectedSlug: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rows = useMemo(() => trends.rows.slice(-104), [trends]);
  const [hoveredPoint,setHoveredPoint] = useState<{ index:number; x:number; alignLeft:boolean } | null>(null);
  const hoveredIndex = hoveredPoint?.index ?? null;
  const chartPad = { l:32, r:20, t:14, b:28 };
  useCanvasSize(ref, (canvas) => {
    const ready = setupCanvas(canvas);
    if (!ready) return;
    const { ctx, width, height } = ready;
    const pad = chartPad;
    const values = rows.flatMap(row => trends.categories.map(category => typeof row[category.slug] === "number" ? row[category.slug] as number : 0));
    const max = Math.max(10, Math.ceil(Math.max(...values) / 10) * 10);
    ctx.font = "9px sans-serif";
    ctx.fillStyle = "rgba(33,37,41,.48)";
    ctx.strokeStyle = "rgba(33,37,41,.10)";
    for (let index=0; index<=4; index+=1) {
      const value = max - (max/4)*index;
      const y = pad.t + ((height-pad.t-pad.b)/4)*index;
      ctx.beginPath(); ctx.moveTo(pad.l,y); ctx.lineTo(width-pad.r,y); ctx.stroke();
      ctx.fillText(String(Math.round(value)),3,y+3);
    }
    rows.forEach((row,index) => {
      if (index % Math.max(1,Math.floor(rows.length/5)) !== 0 && index !== rows.length-1) return;
      const x = pad.l + (index/Math.max(1,rows.length-1))*(width-pad.l-pad.r);
      ctx.fillText(String(row.date).slice(2,7),x-12,height-7);
    });
    trends.categories.forEach((category) => {
      const colorIndex = CATEGORY_ORDER.indexOf(category.slug);
      const active = category.slug === selectedSlug;
      ctx.strokeStyle = CATEGORY_COLORS[colorIndex] ?? "#9bd48e";
      ctx.lineWidth = active ? 3.4 : 1.3;
      ctx.globalAlpha = active ? 1 : .24;
      ctx.beginPath();
      let started = false;
      rows.forEach((row,index) => {
        const value = row[category.slug];
        if (typeof value !== "number") return;
        const x = pad.l + (index/Math.max(1,rows.length-1))*(width-pad.l-pad.r);
        const y = height-pad.b-(value/max)*(height-pad.t-pad.b);
        if (!started) { ctx.moveTo(x,y); started=true; } else ctx.lineTo(x,y);
      });
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    if (hoveredIndex !== null && rows[hoveredIndex]) {
      const x = pad.l + (hoveredIndex/Math.max(1,rows.length-1))*(width-pad.l-pad.r);
      ctx.save();
      ctx.strokeStyle = "rgba(39,48,42,.38)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3,3]);
      ctx.beginPath(); ctx.moveTo(x,pad.t); ctx.lineTo(x,height-pad.b); ctx.stroke();
      ctx.setLineDash([]);
      trends.categories.forEach(category => {
        const value = rows[hoveredIndex][category.slug];
        if (typeof value !== "number") return;
        const colorIndex = CATEGORY_ORDER.indexOf(category.slug);
        const y = height-pad.b-(value/max)*(height-pad.t-pad.b);
        ctx.beginPath();
        ctx.arc(x,y,category.slug===selectedSlug ? 4.5 : 3.2,0,Math.PI*2);
        ctx.fillStyle = CATEGORY_COLORS[colorIndex] ?? "#9bd48e";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#fff";
        ctx.stroke();
      });
      ctx.restore();
    }
  }, [trends, selectedSlug, hoveredIndex, rows]);

  const hoveredRow = hoveredIndex === null ? null : rows[hoveredIndex];
  const previousRow = hoveredIndex === null || hoveredIndex === 0 ? null : rows[hoveredIndex-1];

  function updateHoveredPoint(clientX: number) {
    const canvas = ref.current;
    if (!canvas || rows.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const localX = (clientX-rect.left)*(canvas.clientWidth/rect.width);
    const plotWidth = canvas.clientWidth-chartPad.l-chartPad.r;
    if (localX < chartPad.l || localX > canvas.clientWidth-chartPad.r) {
      setHoveredPoint(null);
      return;
    }
    const index = Math.round(((localX-chartPad.l)/Math.max(1,plotWidth))*(rows.length-1));
    const safeIndex = Math.max(0,Math.min(rows.length-1,index));
    const x = chartPad.l + (safeIndex/Math.max(1,rows.length-1))*plotWidth;
    setHoveredPoint(current => current?.index===safeIndex && current.x===x
      ? current
      : {index:safeIndex,x,alignLeft:x>canvas.clientWidth*.58});
  }

  return <div className="category-chart-interactive">
    <canvas
      ref={ref}
      role="img"
      aria-label="五大 ETF 分類真實週平均趨勢；將滑鼠移到圖表可查看每週五項分類指標"
      onPointerMove={event=>updateHoveredPoint(event.clientX)}
      onPointerLeave={()=>setHoveredPoint(null)}
    />
    {hoveredRow&&<div
      className={`category-hover-dashboard ${hoveredPoint?.alignLeft?"align-left":"align-right"}`}
      style={{left:hoveredPoint?.x ?? 0}}
      role="status"
      aria-live="polite"
    >
      <div className="category-hover-date"><span>週頻指標</span><b>{String(hoveredRow.date)}</b></div>
      <div className="category-hover-columns"><span>分類</span><span>數值</span><span>較前週</span></div>
      <div className="category-hover-metrics">
        {[...trends.categories].sort((categoryA,categoryB)=>{
          const valueA = hoveredRow[categoryA.slug];
          const valueB = hoveredRow[categoryB.slug];
          if (typeof valueA !== "number") return typeof valueB === "number" ? 1 : 0;
          if (typeof valueB !== "number") return -1;
          return valueB-valueA;
        }).map(category=>{
          const colorIndex = CATEGORY_ORDER.indexOf(category.slug);
          const value = hoveredRow[category.slug];
          const previousValue = previousRow?.[category.slug];
          const delta = typeof value === "number" && typeof previousValue === "number" ? value-previousValue : null;
          return <div key={category.slug} className={category.slug===selectedSlug?"active":""}>
            <span><i style={{background:CATEGORY_COLORS[colorIndex] ?? "#9bd48e"}} />{category.label.replace("ETF","")}</span>
            <b>{typeof value === "number"?value.toFixed(2):"—"}</b>
            <small className={(delta ?? 0)>=0?"up":"down"}>{delta===null?"—":`${delta>=0?"+":""}${delta.toFixed(2)}`}</small>
          </div>;
        })}
      </div>
    </div>}
  </div>;
}

function latestValue(trends: TrendSeries | null, slug: string) {
  if (!trends) return null;
  for (let index=trends.rows.length-1; index>=0; index-=1) {
    const value = trends.rows[index]?.[slug];
    if (typeof value === "number") return value;
  }
  return null;
}

export default function CipDataSection() {
  const categories = useMemo(() => [...(dataset as ZScoreDataset).categories].sort((a,b)=>CATEGORY_ORDER.indexOf(a.slug)-CATEGORY_ORDER.indexOf(b.slug)), []);
  const [selectedSlug,setSelectedSlug] = useState(categories[0]?.slug ?? "active_etf");
  const [trends,setTrends] = useState<TrendSeries | null>(null);
  const [trendError,setTrendError] = useState("");
  const selected = categories.find(category => category.slug===selectedSlug) ?? categories[0];

  useEffect(() => {
    fetch("/api/category-trends")
      .then(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body?.error ?? "分類趨勢載入失敗");
        setTrends(body as TrendSeries);
      })
      .catch(error => setTrendError(error instanceof Error ? error.message : "分類趨勢載入失敗"));
  }, []);

  function selectCategory(category: Category) {
    setSelectedSlug(category.slug);
  }

  return <>
    <section className="market-intelligence">
      <div className="section-heading market-heading"><div><span className="eyebrow">CIP 市場心聲 · LIVE DATA</span><h2>收集市場說出的心裡話</h2><p>五大 ETF 分類、Z-score 與週趨勢均直接使用 CIP-ETF-Sentiment 資料。</p></div><span className="source-pill">Google Trends · Taiwan</span></div>
      <div className="etf-category-tabs" aria-label="ETF 分類">
        {categories.map((category,index)=><button key={category.slug} className={selectedSlug===category.slug?"active":""} onClick={()=>selectCategory(category)}><i style={{background:CATEGORY_COLORS[index]}} /><span>{category.label}</span><b>{latestValue(trends,category.slug)?.toFixed(2) ?? "—"}</b></button>)}
      </div>
      <div className="market-story-grid">
        <article className="category-chart-card">
          <div className="category-chart-title"><div><b>五大分類熱度趨勢</b><small>完整週頻資料 · 最多顯示近兩年</small></div><span>{selected?.label}高亮</span></div>
          <div className="category-chart">{trends?<CategoryTrendCanvas trends={trends} selectedSlug={selectedSlug}/>:<div className="chart-state">{trendError || "正在讀取真實趨勢…"}</div>}</div>
          <div className="category-mini-legend">{categories.map((category,index)=><button key={category.slug} className={selectedSlug===category.slug?"active":""} onClick={()=>selectCategory(category)}><i style={{background:CATEGORY_COLORS[index]}} />{category.label.replace("ETF","")}</button>)}</div>
        </article>
      </div>
    </section>
  </>;
}
