"use client";
import { useState, useMemo } from "react";
import Papa from "papaparse";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

type Row = { source?:string; url?:string; city?:string; district?:string; price_total_pln?:number; area_sqm?:number; rooms?:number; date_listed?:string; property_type?:string; lat?:number; lon?:number; price_per_sqm?:number; };
function toNum(x:any){ const n = typeof x==="string"? parseFloat(x) : (typeof x==="number"? x : NaN); return Number.isFinite(n)? n : undefined; }
function cap(s:string){ return s?.replace(/(^|\s|-)[a-ząćęłńóśżź]/g, t => t.toUpperCase()); }
function derived(rows:Row[]):Row[]{ return rows.map(r=>({ ...r, city: cap(r.city as any), district: cap(r.district as any), property_type: r.property_type?.toLowerCase(), rooms: toNum(r.rooms), area_sqm: toNum(r.area_sqm), price_total_pln: toNum(r.price_total_pln), price_per_sqm: (toNum(r.area_sqm)&&toNum(r.price_total_pln))? Number(r.price_total_pln)/Number(r.area_sqm): undefined }))}
function median(nums:number[]){ const a=nums.filter(n=>Number.isFinite(n)).sort((a,b)=>a-b); if(!a.length) return undefined; const m=Math.floor(a.length/2); return a.length%2? a[m] : (a[m-1]+a[m])/2 }
function group<T,K extends string>(arr:T[], key:(x:T)=>K){ return arr.reduce((acc:any,it:any)=>{const k=key(it); (acc[k]=acc[k]||[]).push(it); return acc}, {}); }

export default function App(){
  const [rows, setRows] = useState<Row[]>([]);
  const [discount, setDiscount] = useState(15);
  const [minRooms, setMinRooms] = useState(0);

  function handleFile(file: File){
    Papa.parse(file, { header:true, skipEmptyLines:true, complete: (res:any)=> {
      const parsed = res.data.map((r:any)=> ({
        ...r, rooms: toNum(r.rooms), area_sqm: toNum(r.area_sqm), price_total_pln: toNum(r.price_total_pln),
        price_per_sqm: (toNum(r.area_sqm) && toNum(r.price_total_pln)) ? Number(r.price_total_pln)/Number(r.area_sqm) : undefined
      }));
      setRows(derived(parsed));
    }});
  }

  const cityStats = useMemo(()=>{
    const g = group(rows, r => `${r.city}|${r.property_type}`);
    return Object.entries(g).map(([k,items]: any)=>{
      const [city,ptype] = k.split("|");
      const pps = items.map((i:any)=> i.price_per_sqm).filter(Boolean) as number[];
      return { city, property_type: ptype, count: items.length, median_pps: median(pps), avg_pps: pps.length? Math.round(pps.reduce((s,n)=>s+n,0)/pps.length) : undefined };
    });
  }, [rows]);

  const bargains = useMemo(()=>{
    const medBy: Record<string, number> = {};
    rows.forEach(r => {
      const key = `${r.city}|${r.property_type}`;
      if (!(key in medBy)) {
        const pps = rows.filter(x => x.city===r.city && x.property_type===r.property_type).map(x => x.price_per_sqm).filter(Boolean) as number[];
        const m = median(pps); if (m) medBy[key] = m;
      }
    });
    const out = rows.map(r => {
      const key = `${r.city}|${r.property_type}`;
      const med = medBy[key];
      const disc = (med && r.price_per_sqm)? (med - r.price_per_sqm)/med : undefined;
      return { ...r, city_type_median: med, discount_vs_city_type: disc };
    }).filter(r => (r.discount_vs_city_type ?? -1) >= discount/100 && (r.rooms ?? 0) >= minRooms);
    return out.sort((a:any,b:any)=> (b.discount_vs_city_type ?? 0) - (a.discount_vs_city_type ?? 0));
  }, [rows, discount, minRooms]);

  const trend = useMemo(()=>{
    const sample = rows.filter(r => r.city===rows[0]?.city && r.property_type===rows[0]?.property_type);
    return sample.map(r => ({ week: r.date_listed, value: r.price_per_sqm? Math.round(r.price_per_sqm) : undefined})).filter(x=>x.value);
  }, [rows]);

  return (
    <main className="space-y-8">
      <div className="card">
        <div className="flex items-center gap-3"><img src="/logo.svg" className="h-10 w-auto"/><h1 className="text-2xl font-semibold">METRADAR — Demo (bez konfiguracji)</h1></div>
        <p className="mt-3 text-gray-700">Wgraj plik CSV i od razu zobacz analitykę. Nie potrzebujesz bazy ani zmiennych środowiskowych.</p>
        <div className="mt-4 flex items-center gap-3">
          <input type="file" accept=".csv" onChange={e=> e.target.files && handleFile(e.target.files[0])}/>
          <a className="btn" href="/sample_listings.csv" download>Pobierz przykładowy CSV</a>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="card"><label className="block text-sm text-gray-600 mb-2">Próg "okazji" (% poniżej mediany): {discount}%</label><input type="range" min={5} max={40} value={discount} onChange={e=> setDiscount(Number(e.target.value))} className="w-full"/></div>
        <div className="card"><label className="block text-sm text-gray-600 mb-2">Min. liczba pokoi: {minRooms}</label><input type="range" min={0} max={6} value={minRooms} onChange={e=> setMinRooms(Number(e.target.value))} className="w-full"/></div>
      </div>

      <section className="card">
        <h3 className="font-semibold mb-3">Trend przykładowy</h3>
        <div style={{width:"100%", height:300}}>
          <ResponsiveContainer><LineChart data={trend}><XAxis dataKey="week"/><YAxis/><Tooltip/><Line type="monotone" dataKey="value" dot={false}/></LineChart></ResponsiveContainer>
        </div>
      </section>

      <section className="card">
        <h3 className="font-semibold mb-2">Statystyki miast</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full"><thead><tr><th>Miasto</th><th>Typ</th><th>Liczba</th><th>Mediana PLN/m²</th><th>Średnia PLN/m²</th></tr></thead>
            <tbody>{cityStats.map((r,i)=>(<tr key={i}><td>{r.city}</td><td>{r.property_type}</td><td>{r.count}</td><td>{r.median_pps? Math.round(r.median_pps as number): ""}</td><td>{r.avg_pps ?? ""}</td></tr>))}</tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h3 className="font-semibold mb-2">Okazje</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full"><thead><tr><th>Miasto</th><th>Dzielnica</th><th>Typ</th><th>Pokoje</th><th>m²</th><th>Cena</th><th>PLN/m²</th><th>Rabat</th><th>Data</th><th>Link</th></tr></thead>
            <tbody>{bargains.map((r,i)=>(<tr key={i}><td>{r.city}</td><td>{r.district}</td><td>{r.property_type}</td><td>{r.rooms}</td><td>{r.area_sqm}</td><td>{r.price_total_pln}</td><td>{r.price_per_sqm? Math.round(r.price_per_sqm): ""}</td><td>{r.discount_vs_city_type? Math.round(r.discount_vs_city_type*100)+"%" : ""}</td><td>{r.date_listed}</td><td>{r.url? <a className="underline" href={r.url} target="_blank">oferta</a> : ""}</td></tr>))}</tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
