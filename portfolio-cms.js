/* Public portfolio CMS: use a dedicated spreadsheet containing public website content only.
   Fill SHEET_ID with the ID from docs.google.com/spreadsheets/d/ID/edit. */
(() => {
  'use strict';
  const SHEET_ID = "12ztnfl7UkroXhel7uyCVJWthn27FoOUCIGHq_C4nQ1M"; // Public portfolio data (read-only for visitors).
  const SHEET_NAME = "Portfolio";
  const INTERVAL_MS = 60000;
  const root = document.documentElement;
  if (!/^[A-Za-z0-9_-]+$/.test(SHEET_ID)) { root.dataset.cmsStatus = "not-configured"; return; }
  const textNodes = [...document.querySelectorAll("[data-cms]")];
  const imageNodes = [...document.querySelectorAll("[data-cms-image]")];
  const initialText = new Map(textNodes.map(el => [el,el.textContent]));
  const initialImages = new Map(imageNodes.map(el => [el,el.getAttribute("src")]));
  function safeImage(value) {
    if (/^assets\/[A-Za-z0-9_./-]+$/.test(value) && !value.split("/").includes("..")) return value;
    try { const u = new URL(value); if (u.protocol === "https:" && !u.username && !u.password) return u.href; } catch {}
    return null;
  }
  function applyRows(rows) {
    const records = new Map();
    for (const row of rows) {
      const id = row[0]?.trim();
      if (id && !records.has(id)) records.set(id,row);
    }
    if (!records.size) throw Error("No portfolio data");
    for (const el of textNodes) {
      const row = records.get(el.dataset.cms);
      if (!row) continue;
      const idx = el.dataset.lang === "zh" ? 3 : el.dataset.lang === "en" ? 4 : 5;
      const raw = row[idx];
      if (typeof raw !== "string" || !raw.trim()) continue;
      let value = raw;
      if (el.classList.contains("barvalue")) {
        const match = value.match(/^([0-9]+(?:\.[0-9]+)?)%$/);
        if (!match || Number(match[1]) > 100) continue;
        const meter = el.closest(".barrow")?.querySelector(".bartrack");
        if (meter) { meter.setAttribute("aria-valuenow",match[1]); const fill = meter.querySelector(".barfill"); if (fill) fill.style.width=match[1]+"%"; }
      }
      if (el.textContent !== value) el.textContent = value;
    }
    for (const el of imageNodes) {
      const row = records.get(el.dataset.cmsImage);
      const image = safeImage(row?.[5]?.trim() || "");
      if (!image || el.getAttribute("src") === image) continue;
      // Keep current photo visible if the replacement URL does not load.
      const probe = new Image();
      probe.onload = () => { el.src=image; const link=el.closest("a"); if(link) link.href=image; };
      probe.src=image;
    }
    root.dataset.cmsStatus = "synced";
    root.dataset.cmsRows = String(records.size);
    root.dataset.cmsUpdated = new Date().toISOString();
  }
  let active = false;
  function querySheet() {
    if (active) return;
    active = true;
    const url = new URL("https://docs.google.com/spreadsheets/d/"+SHEET_ID+"/gviz/tq");
    url.searchParams.set("sheet",SHEET_NAME);
    url.searchParams.set("headers","1");
    url.searchParams.set("tq","select A,B,C,D,E,F");
    const q = new google.visualization.Query(url.href);
    q.setTimeout(15);
    q.send(response => {
      active=false;
      try {
        if(response.isError()) throw Error(response.getMessage());
        const table=response.getDataTable();
        if(table.getNumberOfColumns()!==6) throw Error("Unexpected column count");
        const data=[];
        for(let i=0;i<table.getNumberOfRows();i++){
          const row=[];
          for(let j=0;j<6;j++){
            const v=table.getValue(i,j);row.push(v==null?"":typeof v==="string"?v:table.getFormattedValue(i,j));
          }
          data.push(row);
        }
        applyRows(data);
      } catch(error) { root.dataset.cmsStatus="fallback"; console.warn("Portfolio CMS: keeping current content",error); }
    });
  }
  const loader=document.createElement("script");
  loader.src="https://www.gstatic.com/charts/loader.js";
  loader.onerror=()=>{root.dataset.cmsStatus="fallback";};
  loader.onload=()=>{
    google.charts.load("current",{packages:["corechart"]});
    google.charts.setOnLoadCallback(()=>{
      querySheet();
      setInterval(querySheet,INTERVAL_MS);
      document.addEventListener("visibilitychange",()=>{if(!document.hidden)querySheet();});
    });
  };
  document.head.append(loader);
  // Static HTML is a permanent fallback if Google is unreachable.
})();
