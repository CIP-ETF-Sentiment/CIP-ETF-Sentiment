"use client";

import { useState } from "react";
import AgentChat from "./components/AgentChat";
import CipDataSection from "./components/CipDataSection";
import EtfProductTable from "./components/EtfProductTable";
import MarketingDeck from "./components/MarketingDeck";
import SalesDashboard from "./components/SalesDashboard";

type Department = "marketing" | "sales" | "product";
type Keyword = {
  name: string;
  heat: number;
  growth: number;
  latest: number;
  peak: number;
  category: "需求" | "代號" | "同業" | "洞察";
  custom?: boolean;
};

const keywordData: Keyword[] = [{"name":"主動型ETF","heat":35,"growth":-29,"latest":17,"peak":100,"category":"需求"},{"name":"主動式ETF有哪些","heat":28,"growth":-33,"latest":19,"peak":100,"category":"需求"},{"name":"主動ETF比較","heat":35,"growth":-3,"latest":18,"peak":100,"category":"需求"},{"name":"主動ETF排名","heat":31,"growth":-8,"latest":13,"peak":100,"category":"需求"},{"name":"主動ETF值得買嗎","heat":0,"growth":0,"latest":0,"peak":100,"category":"需求"},{"name":"主動ETF怎麼選","heat":0,"growth":0,"latest":0,"peak":0,"category":"需求"},{"name":"主動ETF經理人","heat":17,"growth":-54,"latest":15,"peak":100,"category":"洞察"},{"name":"主動ETF換股","heat":13,"growth":1262,"latest":0,"peak":100,"category":"洞察"},{"name":"00403A","heat":20,"growth":29,"latest":10,"peak":100,"category":"代號"},{"name":"00991A","heat":70,"growth":77,"latest":48,"peak":100,"category":"代號"},{"name":"00400A","heat":41,"growth":-9,"latest":25,"peak":100,"category":"代號"},{"name":"00993A","heat":10,"growth":-61,"latest":8,"peak":100,"category":"代號"},{"name":"主動統一升級50","heat":23,"growth":113,"latest":9,"peak":100,"category":"同業"},{"name":"主動復華未來50","heat":72,"growth":56,"latest":78,"peak":100,"category":"同業"},{"name":"群益台灣強棒","heat":17,"growth":-46,"latest":0,"peak":100,"category":"同業"},{"name":"主動群益科技創新","heat":11,"growth":-53,"latest":16,"peak":100,"category":"同業"},{"name":"群益科技創新","heat":23,"growth":-32,"latest":20,"peak":100,"category":"同業"},{"name":"野村臺灣優選","heat":5,"growth":492,"latest":21,"peak":100,"category":"同業"},{"name":"國泰動能高息","heat":15,"growth":-56,"latest":15,"peak":100,"category":"同業"},{"name":"00981A 績效","heat":25,"growth":-25,"latest":10,"peak":100,"category":"洞察"},{"name":"00981A 經理人","heat":9,"growth":-68,"latest":5,"peak":100,"category":"洞察"},{"name":"00981A 換股","heat":2,"growth":-83,"latest":0,"peak":100,"category":"洞察"},{"name":"00403A 持股","heat":20,"growth":56,"latest":7,"peak":100,"category":"洞察"},{"name":"00992A 持股","heat":1,"growth":-96,"latest":0,"peak":100,"category":"洞察"},{"name":"00992A 績效","heat":1,"growth":-96,"latest":0,"peak":100,"category":"洞察"},{"name":"00980A 持股","heat":12,"growth":1169,"latest":100,"peak":100,"category":"洞察"},{"name":"00980A 經理人","heat":0,"growth":0,"latest":0,"peak":0,"category":"洞察"},{"name":"00980A 換股","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"00400A 績效","heat":12,"growth":1231,"latest":0,"peak":100,"category":"洞察"},{"name":"00400A 經理人","heat":4,"growth":-73,"latest":0,"peak":100,"category":"洞察"},{"name":"00400A 換股","heat":0,"growth":0,"latest":0,"peak":0,"category":"洞察"},{"name":"00993A 持股","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"00993A 換股","heat":0,"growth":0,"latest":0,"peak":0,"category":"洞察"},{"name":"陳釧瑤","heat":7,"growth":-70,"latest":5,"peak":100,"category":"需求"},{"name":"陳釧瑤 00981A","heat":4,"growth":-85,"latest":3,"peak":100,"category":"需求"},{"name":"00981A 00982A","heat":37,"growth":-33,"latest":25,"peak":100,"category":"代號"},{"name":"統一台股增長 績效","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"統一升級50 績效","heat":0,"growth":0,"latest":0,"peak":0,"category":"洞察"},{"name":"統一升級50 經理人","heat":0,"growth":0,"latest":0,"peak":0,"category":"洞察"},{"name":"復華未來50 持股","heat":1,"growth":69,"latest":0,"peak":100,"category":"洞察"},{"name":"復華未來50 績效","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"復華未來50 換股","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"群益台灣強棒 持股","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"群益台灣強棒 績效","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"群益台灣強棒 經理人","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"群益台灣強棒 換股","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"群益科技創新 持股","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"群益科技創新 績效","heat":0,"growth":0,"latest":0,"peak":0,"category":"洞察"},{"name":"群益科技創新 經理人","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"},{"name":"群益科技創新 換股","heat":0,"growth":0,"latest":0,"peak":100,"category":"洞察"}];

const departments = {
  marketing: { label: "行銷", kicker: "受眾 × 媒體", title: "把搜尋動能變成媒體火力", description: "看懂年齡溝通策略與 FB、Threads、火車站的角色分工。" },
  sales: { label: "業務", kicker: "散戶 × 產品", title: "比客戶早一步看見問題", description: "掌握整體散戶正在看什麼，以及產品與話題的距離。" },
  product: { label: "產品開發", kicker: "同業 × 缺口", title: "追同業，也找到下一個產品缺口", description: "追蹤同業產品、持股、績效與經理人話題的升溫速度。" },
};

export default function Home() {
  const [department, setDepartment] = useState<Department>("marketing");
  const [toast, setToast] = useState("");

  const currentDepartment = departments[department];

  function showToast(message: string) { setToast(message); window.setTimeout(()=>setToast(""), 2400); }
  function exportCsv() {
    const header = "關鍵字,分類,近13週熱度,動能%,最新值,峰值\n";
    const body = keywordData.map(x=>`"${x.name}",${x.category},${x.heat},${x.growth},${x.latest},${x.peak}`).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿"+header+body], {type:"text/csv;charset=utf-8"}));
    const link = document.createElement("a"); link.href=url; link.download="ETF_Trend_Radar_2026-08-09.csv"; link.click(); URL.revokeObjectURL(url); showToast("報告已匯出");
  }
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-mark"><span className="brand-title">CIP 小樹洞</span></div>
        <nav aria-label="部門儀表板">
          {(Object.keys(departments) as Department[]).map(key=><button key={key} className={department===key?"active":""} onClick={()=>setDepartment(key)}><i>{key==="marketing"?"M":key==="sales"?"S":"P"}</i><span>{departments[key].label}<small>{departments[key].kicker}</small></span></button>)}
        </nav>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="breadcrumb"><span>ETF 專區</span><b>›</b>Google Trends 決策台<b>›</b>{currentDepartment.label}</div>
          <div className="top-actions">{department === "sales" && <button className="search-action" aria-label="搜尋" onClick={()=>document.getElementById("keyword-search")?.focus()}>⌕</button>}<button className="export-action" onClick={exportCsv}>匯出報告 <span>↗</span></button><div className="avatar">CIP</div></div>
        </header>

        <div className="content">
          {department === "marketing" ? <MarketingDeck onToast={showToast} /> : department === "sales" ? <SalesDashboard /> : <>
          <section className="hero">
            <div><span className="eyebrow">{currentDepartment.kicker} · GOOGLE TRENDS FACTS</span><h1>{currentDepartment.title}</h1><p>{currentDepartment.description}</p></div>
          </section>

          <CipDataSection />

          {department === "product" && <EtfProductTable />}
        </>}
        </div>
      </section>

      <AgentChat />
      {toast&&<div className="toast" role="status"><span>✓</span>{toast}</div>}
    </main>
  );
}
