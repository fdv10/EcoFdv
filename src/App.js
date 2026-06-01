import { useState, useEffect, useCallback, useRef } from "react";
import { loadData, saveData } from "./firebase";

const CATS = ["Comida/Supermercado","Servicios","Transporte","Salud","Entretenimiento","Ropa","Educacion","Reparaciones","Otros"];
const CATICONS = ["🛒","💡","🚗","🏥","🎬","👗","📚","🔧","📦"];
const CATCOLORS = ["#6366f1","#f59e0b","#10b981","#ef4444","#8b5cf6","#ec4899","#3b82f6","#f97316","#6b7280"];
const METS = ["Efectivo","Debito","Credito","Transferencia","Billetera virtual"];
const PRIORIDAD = ["Alta","Media","Baja"];
const PRIOCOLOR = {Alta:"#ef4444",Media:"#f59e0b",Baja:"#10b981"};
const MES_ACTUAL = new Date().toISOString().substring(0,7);
const PIN_CORRECTO = process.env.REACT_APP_PIN || "1234";
const APP_NAME = "Economia del Yermo";
const P1_NAME  = "Feli";
const P2_NAME  = "Rula";

const fmt  = n => "$" + Math.round(n||0).toLocaleString("es-AR");
const fmtU = n => "U$D " + (n||0).toLocaleString("es-AR",{minimumFractionDigits:0,maximumFractionDigits:0});
const fmtK = m => { const [y,mo]=m.split("-"); return ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"][+mo-1]+" "+y; };
const today = () => new Date().toISOString().split("T")[0];

// ── THEME — Yermo (post-apocalyptic warm tones)
const T = {
  bg:      "#1a1208",   // tierra oscura
  bg2:     "#241a0a",   // madera quemada
  bg3:     "#2e2010",   // cuero viejo
  bg4:     "#3a2a14",
  border:  "#4a3520",
  border2: "#5c4228",
  text:    "#f0e0b0",   // pergamino
  text2:   "#c8a870",   // bronce
  text3:   "#8a6840",   // oxido claro
  accent:  "#c0392b",   // rojo Nuka
  accent2: "#96281b",
  green:   "#27ae60",
  red:     "#e74c3c",
  yellow:  "#f39c12",
  blue:    "#2980b9",
  purple:  "#8e44ad",
};

// ── NUKA LOGO (chapita SVG)
function NukaLogo({size=64}){
  const r=size/2, cx=r, cy=r;
  // Dientes de la chapita
  const teeth=24;
  const toothPts=Array.from({length:teeth*2},(_,i)=>{
    const ang=(i/teeth/2)*Math.PI*2 - Math.PI/2;
    const rad=i%2===0?r:r*0.86;
    return [cx+Math.cos(ang)*rad, cy+Math.sin(ang)*rad];
  });
  const teethPath=toothPts.map((p,i)=>`${i===0?"M":"L"}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" ")+"Z";
  return(
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <defs>
        <radialGradient id="capGrad" cx="40%" cy="35%">
          <stop offset="0%" stopColor="#e8503a"/>
          <stop offset="60%" stopColor="#c0392b"/>
          <stop offset="100%" stopColor="#7b1a10"/>
        </radialGradient>
        <radialGradient id="capShine" cx="35%" cy="30%">
          <stop offset="0%" stopColor="rgba(255,255,255,.35)"/>
          <stop offset="100%" stopColor="rgba(255,255,255,0)"/>
        </radialGradient>
        <filter id="capShadow">
          <feDropShadow dx="0" dy="1" stdDeviation="1.5" floodColor="#000" floodOpacity=".5"/>
        </filter>
      </defs>
      {/* Dientes */}
      <path d={teethPath} fill="url(#capGrad)" filter="url(#capShadow)"/>
      {/* Círculo principal */}
      <circle cx={cx} cy={cy} r={r*0.78} fill="url(#capGrad)"/>
      {/* Borde metálico */}
      <circle cx={cx} cy={cy} r={r*0.78} fill="none" stroke="#7b1a10" strokeWidth={r*0.04}/>
      {/* Brillo */}
      <circle cx={cx} cy={cy} r={r*0.76} fill="url(#capShine)"/>
      {/* Texto Nuka */}
      <text x={cx} y={cy*0.78} textAnchor="middle" fontSize={r*0.32} fontFamily="Georgia,serif" fontStyle="italic" fontWeight="700" fill="#fff" style={{textShadow:"0 1px 2px rgba(0,0,0,.6)"}}>Nuka</text>
      {/* Texto Cola / Peso */}
      <text x={cx} y={cy*1.18} textAnchor="middle" fontSize={r*0.26} fontFamily="Georgia,serif" fontStyle="italic" fontWeight="700" fill="#fde8a0">$ARS$</text>
      {/* Scratches decorativos */}
      <line x1={cx*0.6} y1={cy*0.5} x2={cx*0.75} y2={cy*0.9} stroke="rgba(255,255,255,.12)" strokeWidth="0.8"/>
      <line x1={cx*1.3} y1={cy*0.6} x2={cx*1.2} y2={cy*1.1} stroke="rgba(255,255,255,.1)" strokeWidth="0.6"/>
    </svg>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [pinOk, setPinOk] = useState(false);
  const [persona, setPersona] = useState(null);
  const [tab, setTab] = useState("dashboard");
  const [mesVer, setMesVer] = useState(MES_ACTUAL);
  const [data, setData] = useState({
    nombres:[P1_NAME, P2_NAME], gastos:[], ingresos:{}, tenencias:{},
    futuros:[], tasaManual:{plazoFijo:"",fci:"",crypto:""},
  });
  const [usd, setUsd] = useState({oficial:null,blue:null,mep:null});
  const [ipc, setIpc] = useState({});
  const [tasasApi, setTasasApi] = useState({plazoFijo:null,fci:null});
  const [apiSt, setApiSt] = useState({usd:"idle",ipc:"idle",tasas:"idle"});
  const saveTimer = useRef(null);

  useEffect(()=>{
    (async()=>{
      const d = await loadData();
      if(d) setData(d);
      setReady(true);
    })();
    fetchAll();
  },[]);

  const update = useCallback((patch)=>{
    setData(prev=>{
      const next = {...prev,...patch};
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(()=>saveData(next),600);
      return next;
    });
  },[]);

  async function fetchAll(){ await Promise.all([fetchUSD(), fetchIPC(), fetchTasas()]); }

  async function fetchUSD(){
    setApiSt(p=>({...p,usd:"loading"}));
    const srcs=[
      async()=>{ const [a,b,c]=await Promise.allSettled([fetch("https://api.argentinadatos.com/v1/cotizaciones/dolares/oficial",{signal:AbortSignal.timeout(6000)}),fetch("https://api.argentinadatos.com/v1/cotizaciones/dolares/blue",{signal:AbortSignal.timeout(6000)}),fetch("https://api.argentinadatos.com/v1/cotizaciones/dolares/mep",{signal:AbortSignal.timeout(6000)})]); const p=async r=>r.status==="fulfilled"&&r.value.ok?r.value.json():null; const [of,bl,mp]=await Promise.all([p(a),p(b),p(c)]); if(of?.venta) return {oficial:of.venta,blue:bl?.venta||null,mep:mp?.venta||null}; return null; },
      async()=>{ const r=await fetch("https://dolarapi.com/v1/dolares",{signal:AbortSignal.timeout(6000)}); if(!r.ok) return null; const d=await r.json(); const of=d.find(x=>x.casa==="oficial"),bl=d.find(x=>x.casa==="blue"),mp=d.find(x=>x.casa==="mep"||x.casa==="bolsa"); if(of?.venta) return {oficial:of.venta,blue:bl?.venta||null,mep:mp?.venta||null}; return null; }
    ];
    for(const src of srcs){ try{ const r=await src(); if(r){ setUsd(r); setApiSt(p=>({...p,usd:"ok"})); return; }}catch(e){} }
    setApiSt(p=>({...p,usd:"err"}));
  }

  async function fetchIPC(){
    setApiSt(p=>({...p,ipc:"loading"}));
    try{ const r=await fetch("https://api.argentinadatos.com/v1/finanzas/indices/inflacion",{signal:AbortSignal.timeout(8000)}); if(!r.ok) throw new Error(); const d=await r.json(); const obj={}; d.forEach(i=>{ if(i.fecha&&i.valor!=null) obj[i.fecha.substring(0,7)]=+i.valor.toFixed(2); }); setIpc(obj); setApiSt(p=>({...p,ipc:"ok"})); }catch(e){ setApiSt(p=>({...p,ipc:"err"})); }
  }

  async function fetchTasas(){
    setApiSt(p=>({...p,tasas:"loading"}));
    try{
      const r=await fetch("https://api.argentinadatos.com/v1/finanzas/tasas/plazoFijo",{signal:AbortSignal.timeout(8000)});
      if(r.ok){ const d=await r.json(); const last=Array.isArray(d)?d[d.length-1]:null; if(last) setTasasApi(prev=>({...prev,plazoFijo:last.tna||last.valor||null})); }
      const r2=await fetch("https://api.argentinadatos.com/v1/finanzas/tasas/depositos30dias",{signal:AbortSignal.timeout(8000)});
      if(r2.ok){ const d2=await r2.json(); const last2=Array.isArray(d2)?d2[d2.length-1]:null; if(last2) setTasasApi(prev=>({...prev,fci:last2.tna||last2.valor||null})); }
      setApiSt(p=>({...p,tasas:"ok"}));
    }catch(e){ setApiSt(p=>({...p,tasas:"err"})); }
  }

  if(!ready) return <Splash/>;
  if(!pinOk) return <PinLock onOk={()=>setPinOk(true)}/>;
  if(persona===null) return <Login data={data} update={update} onEnter={setPersona}/>;

  const ctx = { data, update, persona, mesVer, setMesVer, usd, ipc, tasasApi, apiSt, fetchAll, fetchUSD };
  const n = data.nombres[persona]||`Persona ${persona+1}`;
  const tabs = [{id:"dashboard",icon:"📊",label:"Inicio"},{id:"ingresos",icon:"💰",label:"Ingresos"},{id:"gastos",icon:"📋",label:"Gastos"},{id:"tenencias",icon:"🏦",label:"Tenencias"},{id:"inversiones",icon:"📈",label:"Inversiones"},{id:"futuros",icon:"🔮",label:"Futuros"}];

  return (
    <div style={{minHeight:"100vh",background:T.bg,fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",color:T.text}}>
      {/* Header */}
      <div style={{background:"linear-gradient(180deg,#2a1a08 0%,#1a1005 100%)",borderBottom:`1px solid ${T.border}`,padding:"10px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:20,boxShadow:"0 2px 8px rgba(0,0,0,.5)"}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <NukaLogo size={38}/>
          <div>
            <div style={{fontFamily:"Georgia,serif",fontStyle:"italic",fontSize:14,fontWeight:700,color:"#f0c060",letterSpacing:".03em"}}>Economia del Yermo</div>
            <div style={{fontSize:11,color:"#8a6840"}}>{n}</div>
          </div>
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          {usd.blue&&<div style={{background:"rgba(192,57,43,.2)",border:"1px solid rgba(192,57,43,.4)",borderRadius:8,padding:"4px 10px",fontSize:11,fontWeight:700,color:"#e74c3c"}}>Blue ${Math.round(usd.blue).toLocaleString()}</div>}
          <button onClick={fetchAll} style={{width:32,height:32,borderRadius:8,border:`1px solid ${T.border}`,background:T.bg3,fontSize:14,cursor:"pointer",color:T.text2}}>↻</button>
          <button onClick={()=>setPersona(null)} style={{padding:"6px 12px",borderRadius:8,border:`1px solid ${T.border}`,background:T.bg3,fontSize:11,fontWeight:600,cursor:"pointer",color:T.text2,fontFamily:"Georgia,serif"}}>Salir</button>
        </div>
      </div>

      {/* Mes selector */}
      <div style={{background:T.bg2,borderBottom:`1px solid ${T.border}`,padding:"8px 16px",display:"flex",gap:6,overflowX:"auto"}}>
        {Array.from({length:6},(_,i)=>{ const d=new Date(); d.setMonth(d.getMonth()-i); return d.toISOString().substring(0,7); }).map(m=>(
          <button key={m} onClick={()=>setMesVer(m)} style={{padding:"5px 14px",borderRadius:99,border:`1px solid ${mesVer===m?T.accent:T.border}`,fontSize:11,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap",background:mesVer===m?T.accent:T.bg3,color:mesVer===m?"#fff":T.text2,transition:"all .15s"}}>
            {fmtK(m)}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{paddingBottom:80}}>
        {tab==="dashboard"    && <TabDashboard {...ctx}/>}
        {tab==="ingresos"     && <TabIngresos {...ctx}/>}
        {tab==="gastos"       && <TabGastos {...ctx}/>}
        {tab==="tenencias"    && <TabTenencias {...ctx}/>}
        {tab==="inversiones"  && <TabInversiones {...ctx}/>}
        {tab==="futuros"      && <TabFuturos {...ctx}/>}
      </div>

      {/* Nav */}
      <div style={{position:"fixed",bottom:0,left:0,right:0,background:T.bg2,borderTop:`1px solid ${T.border}`,display:"flex",zIndex:20,boxShadow:"0 -2px 8px rgba(0,0,0,.06)"}}>
        {tabs.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={{flex:1,padding:"8px 2px 10px",border:"none",background:"transparent",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
            <span style={{fontSize:17}}>{t.icon}</span>
            <span style={{fontSize:8,fontWeight:700,color:tab===t.id?T.accent:T.text3,letterSpacing:".02em"}}>{t.label.toUpperCase()}</span>
            {tab===t.id&&<div style={{position:"absolute",bottom:0,width:32,height:3,background:T.accent,borderRadius:"3px 3px 0 0"}}/>}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── PIN
function PinLock({onOk}){
  const [pin,setPin]=useState("");
  const [err,setErr]=useState(false);
  const [intentos,setIntentos]=useState(0);
  const [bloq,setBloq]=useState(false);
  const [cd,setCd]=useState(0);

  useEffect(()=>{
    const bl=sessionStorage.getItem("ef_bl"); if(bl){ const r=parseInt(bl)-Date.now(); if(r>0){setBloq(true);setCd(Math.ceil(r/1000));}else sessionStorage.removeItem("ef_bl"); }
  },[]);
  useEffect(()=>{
    if(!bloq||cd<=0) return;
    const t=setTimeout(()=>{ 
      setCd(c=>{ 
        if(c<=1){setBloq(false);setIntentos(0);sessionStorage.removeItem("ef_bl");return 0;} 
        return c-1; 
      }); 
    },1000); 
    return ()=>clearTimeout(t);
  },[bloq,cd]);
  useEffect(()=>{
    if(pin.length===PIN_CORRECTO.length){
      if(pin===PIN_CORRECTO){sessionStorage.setItem("ef_auth","1");onOk();}
      else{
        const ni=intentos+1;setIntentos(ni);setErr(true);setPin("");setTimeout(()=>setErr(false),1000);
        if(ni>=5){const h=Date.now()+30000;sessionStorage.setItem("ef_bl",String(h));setBloq(true);setCd(30);}
      }
    }
  },[pin]);

  const teclas=[["1","2","3"],["4","5","6"],["7","8","9"],["","0","del"]];
  return(
    <div style={{minHeight:"100vh",background:"linear-gradient(135deg,#667eea 0%,#764ba2 100%)",display:"flex",alignItems:"center",justifyContent:"center",padding:"1.5rem"}}>
      <div style={{background:"#fff",borderRadius:24,padding:"2rem 1.5rem",maxWidth:300,width:"100%",boxShadow:"0 20px 60px rgba(0,0,0,.2)",textAlign:"center"}}>
        <div style={{width:64,height:64,borderRadius:20,background:"linear-gradient(135deg,#667eea,#764ba2)",margin:"0 auto 16px",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28}}>🔐</div>
        <div style={{fontSize:20,fontWeight:800,color:T.text,marginBottom:4}}>Economia Familiar</div>
        <div style={{fontSize:12,color:T.text3,marginBottom:28}}>Ingresa tu PIN para continuar</div>
        <div style={{display:"flex",gap:12,justifyContent:"center",marginBottom:28}}>
          {Array.from({length:PIN_CORRECTO.length}).map((_,i)=>
            <div key={i} style={{width:14,height:14,borderRadius:"50%",background:err?"#ef4444":pin.length>i?"#6366f1":"#e2e8f0",border:`2px solid ${err?"#ef4444":pin.length>i?"#6366f1":"#cbd5e1"}`,transition:"all .15s",transform:err?"scale(1.3)":"scale(1)"}}/>
          )}
        </div>
        {bloq?(
          <div style={{background:"#fef2f2",border:"1px solid #fecaca",borderRadius:12,padding:"16px",marginBottom:8}}>
            <div style={{fontSize:22}}>🔒</div>
            <div style={{fontSize:13,fontWeight:700,color:"#ef4444",marginTop:6}}>Demasiados intentos</div>
            <div style={{fontSize:12,color:T.text3,marginTop:4}}>Espera {cd} segundos</div>
          </div>
        ):(
          <>
            {err&&<div style={{fontSize:12,color:"#ef4444",marginBottom:12,fontWeight:600}}>PIN incorrecto — {5-intentos} intentos</div>}
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
              {teclas.flat().map((t,i)=>
                <button key={i} onClick={()=>{ if(!t&&t!=="0") return; if(t==="del"){setPin(p=>p.slice(0,-1));}else if(pin.length<PIN_CORRECTO.length){setPin(p=>p+t);}}}
                  style={{padding:"16px 8px",fontSize:t==="del"?16:20,fontWeight:700,background:t?"#f8fafc":"transparent",border:t?"1px solid #e2e8f0":"none",borderRadius:12,color:t==="del"?"#ef4444":t?T.text:"transparent",cursor:t?"pointer":"default",fontFamily:"inherit",transition:"background .1s"}}>
                  {t==="del"?"⌫":t}
                </button>
              )}
            </div>
          </>
        )}
        <div style={{fontSize:10,color:T.text3,marginTop:20}}>PIN por defecto: 1234</div>
      </div>
    </div>
  );
}

// ── SPLASH
function Splash(){ return(
  <div style={{minHeight:"100vh",background:"radial-gradient(ellipse at center,#2e1a08 0%,#0f0800 100%)",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:16}}>
    <NukaLogo size={80}/>
    <div style={{fontFamily:"Georgia,serif",fontStyle:"italic",fontSize:22,color:"#f0c060",letterSpacing:".05em",textShadow:"0 2px 8px rgba(0,0,0,.8)"}}>Economia del Yermo</div>
    <div style={{color:"#8a6840",fontSize:12}}>Iniciando sistema...</div>
  </div>
); }

// ── LOGIN
function Login({data,update,onEnter}){
  const [nombres,setNombres]=useState([data.nombres[0]||P1_NAME,data.nombres[1]||P2_NAME]);
  return(
    <div style={{minHeight:"100vh",background:"radial-gradient(ellipse at center,#2e1a08 0%,#0f0800 100%)",display:"flex",alignItems:"center",justifyContent:"center",padding:"1.5rem"}}>
      <div style={{position:"fixed",inset:0,backgroundImage:"url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.02'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",opacity:.4,pointerEvents:"none"}}/>
      <div style={{background:"linear-gradient(180deg,#2a1a08 0%,#1a1005 100%)",borderRadius:24,padding:"2rem",maxWidth:360,width:"100%",boxShadow:"0 0 0 1px #4a3520, 0 20px 60px rgba(0,0,0,.8), inset 0 1px 0 rgba(255,220,100,.1)",position:"relative"}}>
        <div style={{position:"absolute",inset:6,borderRadius:18,border:"1px solid #4a3520",pointerEvents:"none"}}/>
        <div style={{textAlign:"center",marginBottom:"1.5rem"}}>
          <NukaLogo size={80}/>
          <h1 style={{fontFamily:"Georgia,serif",fontStyle:"italic",fontSize:24,color:"#f0c060",margin:"12px 0 4px",textShadow:"0 0 20px rgba(192,57,43,.5)",letterSpacing:".04em"}}>Economia del Yermo</h1>
          <p style={{fontSize:12,color:"#8a6840",margin:0}}>Sistema de supervivencia economica familiar</p>
        </div>
        {[0,1].map(i=>(
          <div key={i} style={{marginBottom:14}}>
            <label style={{display:"block",fontSize:11,fontWeight:700,color:"#c8a870",marginBottom:6,textTransform:"uppercase",letterSpacing:".06em"}}>Superviviente {i+1}</label>
            <input value={nombres[i]} onChange={e=>{const n=[...nombres];n[i]=e.target.value;setNombres(n);}} placeholder={i===0?P1_NAME:P2_NAME}
              style={{width:"100%",padding:"11px 14px",background:"#1a1005",border:"1px solid #4a3520",borderRadius:10,color:"#f0e0b0",fontSize:14,fontFamily:"Georgia,serif",boxSizing:"border-box",outline:"none"}}/>
          </div>
        ))}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginTop:20}}>
          {[0,1].map(i=>(
            <button key={i} onClick={()=>{ update({nombres}); onEnter(i); }}
              style={{padding:"14px 8px",background:"linear-gradient(180deg,#c0392b 0%,#7b1a10 100%)",color:"#fff",border:"1px solid #7b1a10",borderRadius:12,fontSize:13,fontFamily:"Georgia,serif",fontStyle:"italic",fontWeight:700,cursor:"pointer",boxShadow:"0 4px 12px rgba(192,57,43,.4), inset 0 1px 0 rgba(255,255,255,.15)"}}>
              Entrar como<br/><span style={{fontSize:16}}>{nombres[i]||`S ${i+1}`}</span>
            </button>
          ))}
        </div>
        <p style={{textAlign:"center",fontSize:10,color:"#4a3520",marginTop:16}}>Datos compartidos en tiempo real entre supervivientes</p>
      </div>
    </div>
  );
}

// ── UI ATOMS
const Card=({title,children,color,action,noPad})=>(
  <div style={{background:T.bg2,border:`1px solid ${T.border}`,borderRadius:16,padding:noPad?"0":"1rem 1rem .875rem",marginBottom:12,boxShadow:"0 1px 4px rgba(0,0,0,.04)"}}>
    {(title||action)&&<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10,padding:noPad?"1rem 1rem .5rem":"0"}}>
      {title&&<div style={{fontSize:11,fontWeight:700,color:color||T.accent,textTransform:"uppercase",letterSpacing:".06em"}}>{title}</div>}
      {action}
    </div>}
    {children}
  </div>
);

const Met=({label,value,sub,color,icon,trend})=>(
  <div style={{background:T.bg3,borderRadius:12,padding:"12px 14px",position:"relative",overflow:"hidden"}}>
    {icon&&<div style={{position:"absolute",right:10,top:10,fontSize:22,opacity:.15}}>{icon}</div>}
    <div style={{fontSize:10,color:T.text3,fontWeight:600,textTransform:"uppercase",letterSpacing:".05em",marginBottom:4}}>{label}</div>
    <div style={{fontSize:20,fontWeight:800,color:color||T.text,lineHeight:1.2}}>{value}</div>
    {sub&&<div style={{fontSize:10,color:T.text3,marginTop:3}}>{sub}</div>}
    {trend!==undefined&&<div style={{fontSize:10,marginTop:4,fontWeight:700,color:trend>=0?T.green:T.red}}>{trend>=0?"▲":"▼"} {Math.abs(trend).toFixed(1)}%</div>}
  </div>
);

const Bar=({label,value,max,color,right,sub})=>(
  <div style={{marginBottom:10}}>
    <div style={{display:"flex",justifyContent:"space-between",fontSize:12,marginBottom:4}}>
      <span style={{color:T.text2,fontWeight:500}}>{label}</span>
      <span style={{color:color||T.text,fontWeight:700}}>{right||fmt(value)}</span>
    </div>
    {sub&&<div style={{fontSize:10,color:T.text3,marginBottom:3}}>{sub}</div>}
    <div style={{height:8,background:T.bg4,borderRadius:99,overflow:"hidden"}}>
      <div style={{height:"100%",width:`${max>0?Math.min(value/max*100,100):0}%`,background:color||T.accent,borderRadius:99,transition:"width .5s"}}/>
    </div>
  </div>
);

const Inp=({label,value,onChange,type="text",placeholder})=>(
  <div style={{marginBottom:12}}>
    <label style={{display:"block",fontSize:11,fontWeight:600,color:T.text2,marginBottom:5}}>{label}</label>
    <input value={value} onChange={onChange} type={type} placeholder={placeholder||""}
      style={{width:"100%",padding:"10px 14px",background:T.bg3,border:`1px solid ${T.border}`,borderRadius:10,color:T.text,fontSize:13,fontFamily:"inherit",boxSizing:"border-box",outline:"none"}}
      onFocus={e=>e.target.style.borderColor=T.accent} onBlur={e=>e.target.style.borderColor=T.border}/>
  </div>
);

const Sel=({label,value,onChange,options})=>(
  <div style={{marginBottom:12}}>
    <label style={{display:"block",fontSize:11,fontWeight:600,color:T.text2,marginBottom:5}}>{label}</label>
    <select value={value} onChange={onChange}
      style={{width:"100%",padding:"10px 14px",background:T.bg3,border:`1px solid ${T.border}`,borderRadius:10,color:T.text,fontSize:13,fontFamily:"inherit",outline:"none"}}>
      {options.map(o=><option key={o}>{o}</option>)}
    </select>
  </div>
);

const Btn=({children,onClick,color,disabled,outline,sm})=>(
  <button onClick={onClick} disabled={disabled}
    style={{padding:sm?"8px 16px":"12px 20px",background:disabled?"#f1f5f9":outline?"transparent":color||T.accent,color:disabled?T.text3:outline?color||T.accent:"#fff",border:`1.5px solid ${disabled?T.border:color||T.accent}`,borderRadius:10,fontSize:sm?12:13,fontWeight:700,cursor:disabled?"not-allowed":"pointer",width:sm?"auto":"100%",marginTop:sm?0:6,fontFamily:"inherit",boxShadow:disabled?"none":outline?"none":`0 2px 8px ${(color||T.accent)+"44"}`,transition:"all .15s"}}>
    {children}
  </button>
);

const Chip=({label,color,bg})=>(
  <span style={{display:"inline-block",padding:"3px 10px",borderRadius:99,fontSize:10,fontWeight:700,background:bg||color+"18",color:color,letterSpacing:".03em"}}>{label}</span>
);

// ── MINI SPARKLINE SVG
function Sparkline({values,color,height=36}){
  if(!values||values.length<2) return null;
  const min=Math.min(...values),max=Math.max(...values),range=max-min||1;
  const w=100,h=height,pts=values.map((v,i)=>[i/(values.length-1)*w,h-(v-min)/range*(h-4)-2]);
  const d=pts.map((p,i)=>`${i===0?"M":"L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const fill=pts.map((p,i)=>`${i===0?"M":"L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")+` L${w},${h} L0,${h} Z`;
  return(
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{display:"block"}}>
      <defs><linearGradient id={`sg${color.replace("#","")}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".3"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient></defs>
      <path d={fill} fill={`url(#sg${color.replace("#","")})`}/>
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx={pts[pts.length-1][0]} cy={pts[pts.length-1][1]} r="3" fill={color}/>
    </svg>
  );
}

// ══════════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════════
function TabDashboard({data,persona,mesVer,usd,ipc,tasasApi,apiSt,fetchAll}){
  const mes=mesVer;
  const n=[data.nombres[0]||"Persona 1",data.nombres[1]||"Persona 2"];
  const ing=data.ingresos[mes]||[];
  const ingP=[0,1].map(p=>ing.filter(i=>i.persona===p).reduce((a,i)=>a+i.monto,0));
  const ingTotal=ingP[0]+ingP[1];
  const gMes=(data.gastos||[]).filter(g=>g.fecha?.substring(0,7)===mes);
  const gastoTotal=gMes.reduce((a,g)=>a+g.monto,0);
  const saldo=ingTotal-gastoTotal;
  const ipcMes=ipc[mes];
  const usdRef=usd.blue||usd.oficial||0;
  const pctG=ingTotal>0?gastoTotal/ingTotal*100:0;

  // Evolución últimos 6 meses
  const meses6=Array.from({length:6},(_,i)=>{ const d=new Date(); d.setMonth(d.getMonth()-5+i); return d.toISOString().substring(0,7); });
  const evGasto=meses6.map(m=>(data.gastos||[]).filter(g=>g.fecha?.substring(0,7)===m).reduce((a,g)=>a+g.monto,0));
  const evIngreso=meses6.map(m=>(data.ingresos[m]||[]).reduce((a,i)=>a+i.monto,0));
  const evIPC=meses6.map(m=>ipc[m]||0);
  const maxEv=Math.max(...evGasto,...evIngreso,1);

  // Patrimonio
  const ten=data.tenencias?.[mes]||{};
  const calcP=p=>{ const t=ten[`p${p}`]||{}; return (t.pesos||0)+(t.ahorro||0)+(t.plazo||0)+((t.usd||0)+(t.crypto||0))*usdRef; };
  const patr=[0,1].map(p=>calcP(p));
  const patrTotal=patr[0]+patr[1];

  // Tasa plazo fijo
  const tasaPF=parseFloat(data.tasaManual?.plazoFijo)||tasasApi.plazoFijo||null;

  // Gastos por cat
  const byCat={};CATS.forEach(c=>byCat[c]=0);gMes.forEach(g=>{if(byCat[g.cat]!==undefined)byCat[g.cat]+=g.monto;});
  const topCats=Object.entries(byCat).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);

  // Futuros pendientes proximos
  const futurosProx=(data.futuros||[]).filter(f=>!f.completado).sort((a,b)=>{const o={Alta:0,Media:1,Baja:2};return (o[a.prioridad]||1)-(o[b.prioridad]||1);}).slice(0,3);

  const StatusPill=({st,label})=>{ const c={idle:T.text3,loading:T.yellow,ok:T.green,err:T.red}[st]||T.text3; return <div style={{display:"flex",alignItems:"center",gap:4,fontSize:10,color:c}}><div style={{width:6,height:6,borderRadius:"50%",background:c,animation:st==="loading"?"pulse 1s infinite":"none"}}/>{label}</div>; };

  return(
    <div style={{padding:"1rem"}}>
      {/* Estado APIs */}
      <div style={{display:"flex",gap:12,alignItems:"center",marginBottom:12,padding:"8px 12px",background:T.bg2,borderRadius:10,border:`1px solid ${T.border}`}}>
        <StatusPill st={apiSt.usd} label="USD"/>
        <StatusPill st={apiSt.ipc} label="IPC"/>
        <StatusPill st={apiSt.tasas} label="Tasas"/>
        <button onClick={fetchAll} style={{marginLeft:"auto",padding:"4px 12px",borderRadius:8,border:`1px solid ${T.border2}`,background:T.bg3,fontSize:11,fontWeight:600,cursor:"pointer",color:T.text2}}>↻ Actualizar todo</button>
      </div>

      {/* USD en vivo */}
      {usd.oficial&&(
        <div style={{background:`linear-gradient(135deg,${T.accent},${T.purple})`,borderRadius:16,padding:"14px 16px",marginBottom:12,color:"#fff"}}>
          <div style={{fontSize:10,fontWeight:700,opacity:.8,marginBottom:8,letterSpacing:".06em"}}>USD EN VIVO</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
            {[["Oficial",usd.oficial,"#fff"],["Blue",usd.blue,"#fde68a"],["MEP",usd.mep,"#a5f3fc"]].filter(x=>x[1]).map(([l,v,c])=>(
              <div key={l} style={{textAlign:"center"}}>
                <div style={{fontSize:9,opacity:.7,marginBottom:2}}>{l}</div>
                <div style={{fontSize:17,fontWeight:800,color:c}}>${Math.round(v).toLocaleString("es-AR")}</div>
              </div>
            ))}
          </div>
          {usd.blue&&usd.oficial&&<div style={{fontSize:10,opacity:.7,marginTop:8,textAlign:"center"}}>Brecha cambiaria: {((usd.blue/usd.oficial-1)*100).toFixed(1)}%</div>}
        </div>
      )}

      {/* Métricas principales */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
        <Met label="Ingreso familiar" value={fmt(ingTotal)} sub={usdRef>0?fmtU(ingTotal/usdRef):null} color={T.green} icon="💰"/>
        <Met label="Gasto total" value={fmt(gastoTotal)} sub={usdRef>0?fmtU(gastoTotal/usdRef):null} color={T.red} icon="📋"/>
        <Met label="Saldo disponible" value={fmt(saldo)} color={saldo>=0?T.green:T.red} icon="💳"/>
        <Met label="% gastado" value={pctG.toFixed(1)+"%" } sub={ipcMes?`IPC: ${ipcMes}%`:null} color={ipcMes&&pctG>ipcMes?T.red:T.accent} icon="📊"/>
      </div>

      {/* Patrimonio familiar */}
      {patrTotal>0&&(
        <Card title="Patrimonio familiar total">
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 14px",background:`linear-gradient(135deg,#ecfdf5,#d1fae5)`,borderRadius:12,marginBottom:10,border:`1px solid #a7f3d0`}}>
            <div>
              <div style={{fontSize:11,color:T.text3,marginBottom:2}}>Total familiar</div>
              <div style={{fontSize:24,fontWeight:800,color:T.green}}>{fmt(patrTotal)}</div>
              {usdRef>0&&<div style={{fontSize:11,color:T.text2,marginTop:1}}>{fmtU(patrTotal/usdRef)}</div>}
            </div>
            <div style={{fontSize:36}}>🏦</div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[0,1].map(p=><Met key={p} label={n[p]} value={fmt(patr[p])} sub={usdRef>0?fmtU(patr[p]/usdRef):null} color={p===0?T.accent:T.green}/>)}
          </div>
        </Card>
      )}

      {/* Evolución 6 meses */}
      <Card title="Evolucion 6 meses">
        <div style={{marginBottom:8}}>
          {evIngreso.some(v=>v>0)&&<>
            <div style={{fontSize:11,color:T.text2,fontWeight:600,marginBottom:4}}>Ingreso familiar</div>
            <Sparkline values={evIngreso} color={T.green}/>
          </>}
          {evGasto.some(v=>v>0)&&<>
            <div style={{fontSize:11,color:T.text2,fontWeight:600,marginTop:8,marginBottom:4}}>Gasto familiar</div>
            <Sparkline values={evGasto} color={T.red}/>
          </>}
        </div>
        <div style={{display:"flex",gap:8,overflowX:"auto",paddingTop:6,borderTop:`1px solid ${T.border}`}}>
          {meses6.map((m,i)=>{
            const g=evGasto[i],ing2=evIngreso[i];
            return(
              <div key={m} style={{flex:"0 0 auto",textAlign:"center",minWidth:52}}>
                <div style={{fontSize:9,color:T.text3,marginBottom:4}}>{fmtK(m).split(" ")[0]}</div>
                <div style={{height:40,display:"flex",alignItems:"flex-end",justifyContent:"center",gap:2}}>
                  {ing2>0&&<div style={{width:8,borderRadius:"3px 3px 0 0",background:T.green,height:`${ing2/maxEv*36+4}px`}}/>}
                  {g>0&&<div style={{width:8,borderRadius:"3px 3px 0 0",background:T.red,height:`${g/maxEv*36+4}px`}}/>}
                </div>
                {m===mes&&<div style={{width:6,height:6,borderRadius:"50%",background:T.accent,margin:"4px auto 0"}}/>}
              </div>
            );
          })}
        </div>
        <div style={{display:"flex",gap:12,marginTop:8}}>
          <div style={{display:"flex",alignItems:"center",gap:5,fontSize:10,color:T.text3}}><div style={{width:8,height:8,borderRadius:2,background:T.green}}/> Ingreso</div>
          <div style={{display:"flex",alignItems:"center",gap:5,fontSize:10,color:T.text3}}><div style={{width:8,height:8,borderRadius:2,background:T.red}}/> Gasto</div>
        </div>
      </Card>

      {/* IPC Evolución */}
      {evIPC.some(v=>v>0)&&(
        <Card title="IPC mensual — evolucion">
          <Sparkline values={evIPC.filter(v=>v>0)} color={T.yellow} height={48}/>
          <div style={{display:"flex",gap:8,overflowX:"auto",paddingTop:8,borderTop:`1px solid ${T.border}`,marginTop:4}}>
            {meses6.filter((_,i)=>evIPC[i]>0).map((m,i)=>(
              <div key={m} style={{flex:"0 0 auto",textAlign:"center",minWidth:48}}>
                <div style={{fontSize:9,color:T.text3}}>{fmtK(m).split(" ")[0]}</div>
                <div style={{fontSize:13,fontWeight:800,color:T.yellow}}>{evIPC[meses6.indexOf(m)]}%</div>
              </div>
            ))}
          </div>
          {ipcMes&&<div style={{marginTop:8,padding:"8px 12px",background:pctG>ipcMes?"#fef2f2":"#f0fdf4",borderRadius:10,border:`1px solid ${pctG>ipcMes?"#fecaca":"#bbf7d0"}`,fontSize:12,fontWeight:700,color:pctG>ipcMes?T.red:T.green,textAlign:"center"}}>
            {pctG>ipcMes?`⚠️ Gasto (${pctG.toFixed(1)}%) supera inflacion (${ipcMes}%)`:`✅ Gasto (${pctG.toFixed(1)}%) por debajo de inflacion (${ipcMes}%)`}
          </div>}
        </Card>
      )}

      {/* Aportes */}
      {ingTotal>0&&(
        <Card title="Aporte por persona">
          {[0,1].map(p=><Bar key={p} label={n[p]} value={ingP[p]} max={ingTotal} color={p===0?T.accent:T.green} right={fmt(ingP[p])+" ("+(ingTotal>0?(ingP[p]/ingTotal*100).toFixed(0):0)+"%)"}/>)}
        </Card>
      )}

      {/* Top cats */}
      {topCats.length>0&&(
        <Card title="Gasto por categoria">
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6,marginBottom:10}}>
            {topCats.slice(0,3).map(([cat,val])=>(
              <div key={cat} style={{background:T.bg3,borderRadius:10,padding:"8px",textAlign:"center"}}>
                <div style={{fontSize:20}}>{CATICONS[CATS.indexOf(cat)]}</div>
                <div style={{fontSize:10,color:T.text2,marginTop:2,fontWeight:600}}>{cat.split("/")[0]}</div>
                <div style={{fontSize:12,fontWeight:800,color:CATCOLORS[CATS.indexOf(cat)]}}>{fmt(val)}</div>
              </div>
            ))}
          </div>
          {topCats.slice(3).map(([cat,val])=><Bar key={cat} label={`${CATICONS[CATS.indexOf(cat)]} ${cat}`} value={val} max={topCats[0][1]} color={CATCOLORS[CATS.indexOf(cat)]}/>)}
        </Card>
      )}

      {/* Tasa vs inflación */}
      {tasaPF&&ipcMes&&(
        <Card title="Tasa plazo fijo vs inflacion">
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
            <Met label="Tasa TNA/12" value={(tasaPF/12).toFixed(1)+"%" } color={T.blue}/>
            <Met label={`IPC ${fmtK(mes)}`} value={ipcMes+"%"} color={T.yellow}/>
            <Met label="Rend. real" value={(tasaPF/12-ipcMes).toFixed(1)+"%" } color={tasaPF/12>ipcMes?T.green:T.red}/>
          </div>
        </Card>
      )}

      {/* Futuros próximos */}
      {futurosProx.length>0&&(
        <Card title="Proximos gastos planificados">
          {futurosProx.map(f=>(
            <div key={f.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:`1px solid ${T.border}`}}>
              <div>
                <div style={{display:"flex",gap:6,alignItems:"center",marginBottom:2}}>
                  <span style={{fontSize:13,fontWeight:700,color:T.text}}>{f.nombre}</span>
                  <Chip label={f.prioridad} color={PRIOCOLOR[f.prioridad]}/>
                </div>
                <div style={{fontSize:11,color:T.text3}}>{f.cat}{f.fechaEstimada?" · "+fmtK(f.fechaEstimada.substring(0,7)):""}</div>
              </div>
              <div style={{fontSize:15,fontWeight:800,color:T.yellow}}>{fmt(f.monto)}</div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

// ── INGRESOS
function TabIngresos({data,update,persona,mesVer,usd}){
  const mes=mesVer;
  const [monto,setMonto]=useState("");
  const [concepto,setConcepto]=useState("Sueldo");
  const n=[data.nombres[0]||"Persona 1",data.nombres[1]||"Persona 2"];
  const ing=data.ingresos[mes]||[];
  const tots=[0,1].map(p=>ing.filter(i=>i.persona===p).reduce((a,i)=>a+i.monto,0));
  const total=tots[0]+tots[1];
  const usdRef=usd.blue||usd.oficial||0;

  function agregar(){ if(!monto||isNaN(monto)) return; update({ingresos:{...data.ingresos,[mes]:[...(data.ingresos[mes]||[]),{id:Date.now(),persona,monto:parseFloat(monto),concepto,mes}]}}); setMonto(""); }
  function eliminar(id){ update({ingresos:{...data.ingresos,[mes]:ing.filter(i=>i.id!==id)}}); }

  return(
    <div style={{padding:"1rem"}}>
      <div style={{fontSize:17,fontWeight:800,color:T.text,marginBottom:12}}>Ingresos — {fmtK(mes)}</div>
      <Card title="Registrar ingreso">
        <Inp label="Monto ($)" value={monto} onChange={e=>setMonto(e.target.value)} type="number" placeholder="Ej: 500000"/>
        <Sel label="Concepto" value={concepto} onChange={e=>setConcepto(e.target.value)} options={["Sueldo","Aguinaldo","Extra","Freelance","Alquiler cobrado","Otro"]}/>
        <div style={{fontSize:12,color:T.text3,marginBottom:10,padding:"8px 12px",background:T.bg3,borderRadius:8}}>Ingresando como: <strong style={{color:T.accent}}>{n[persona]}</strong></div>
        <Btn onClick={agregar} disabled={!monto}>+ Agregar ingreso</Btn>
      </Card>
      {total>0&&(
        <Card title="Resumen familiar">
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
            {[0,1].map(p=><Met key={p} label={n[p]} value={fmt(tots[p])} sub={total>0?(tots[p]/total*100).toFixed(0)+"%":null} color={p===0?T.accent:T.green}/>)}
          </div>
          <div style={{textAlign:"center",padding:"14px",background:`linear-gradient(135deg,#ecfdf5,#d1fae5)`,borderRadius:12,border:"1px solid #a7f3d0"}}>
            <div style={{fontSize:11,color:T.text3,marginBottom:2}}>Total familiar</div>
            <div style={{fontSize:26,fontWeight:800,color:T.green}}>{fmt(total)}</div>
            {usdRef>0&&<div style={{fontSize:12,color:T.text2,marginTop:2}}>{fmtU(total/usdRef)}</div>}
          </div>
        </Card>
      )}
      {ing.length>0&&(
        <Card title="Detalle" noPad>
          {ing.map(i=>(
            <div key={i.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:`1px solid ${T.border}`}}>
              <div style={{display:"flex",gap:10,alignItems:"center"}}>
                <div style={{width:36,height:36,borderRadius:10,background:i.persona===0?"#eef2ff":"#ecfdf5",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>💰</div>
                <div>
                  <div style={{fontSize:12,fontWeight:700,color:i.persona===0?T.accent:T.green}}>{n[i.persona]}</div>
                  <div style={{fontSize:11,color:T.text3}}>{i.concepto}</div>
                </div>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:15,fontWeight:800,color:T.text}}>{fmt(i.monto)}</span>
                {i.persona===persona&&<button onClick={()=>eliminar(i.id)} style={{width:28,height:28,borderRadius:8,border:`1px solid ${T.border}`,background:T.bg3,color:T.red,cursor:"pointer",fontSize:12}}>✕</button>}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

// ── GASTOS
function TabGastos({data,update,persona,mesVer}){
  const mes=mesVer;
  const [form,setForm]=useState({monto:"",cat:CATS[0],desc:"",met:METS[0]});
  const [filtro,setFiltro]=useState("todos");
  const n=[data.nombres[0]||"Persona 1",data.nombres[1]||"Persona 2"];
  const gMes=(data.gastos||[]).filter(g=>g.fecha?.substring(0,7)===mes);
  const filtered=filtro==="todos"?gMes:gMes.filter(g=>g.persona===parseInt(filtro));
  const totP=[0,1].map(p=>gMes.filter(g=>g.persona===p).reduce((a,g)=>a+g.monto,0));

  function agregar(){ if(!form.monto||isNaN(form.monto)) return; update({gastos:[...(data.gastos||[]),{id:Date.now(),persona,monto:parseFloat(form.monto),cat:form.cat,desc:form.desc,met:form.met,fecha:today()}]}); setForm({monto:"",cat:CATS[0],desc:"",met:METS[0]}); }
  function eliminar(id){ update({gastos:(data.gastos||[]).filter(g=>g.id!==id)}); }

  return(
    <div style={{padding:"1rem"}}>
      <div style={{fontSize:17,fontWeight:800,color:T.text,marginBottom:12}}>Gastos — {fmtK(mes)}</div>
      <Card title="Registrar gasto">
        <Inp label="Monto ($)" value={form.monto} onChange={e=>setForm({...form,monto:e.target.value})} type="number" placeholder="Ej: 15000"/>
        <Sel label="Categoria" value={form.cat} onChange={e=>setForm({...form,cat:e.target.value})} options={CATS}/>
        <Inp label="Descripcion (opcional)" value={form.desc} onChange={e=>setForm({...form,desc:e.target.value})} placeholder="Ej: Supermercado semanal"/>
        <Sel label="Metodo de pago" value={form.met} onChange={e=>setForm({...form,met:e.target.value})} options={METS}/>
        <div style={{fontSize:12,color:T.text3,marginBottom:10,padding:"8px 12px",background:T.bg3,borderRadius:8}}>Cargando como: <strong style={{color:T.accent}}>{n[persona]}</strong></div>
        <Btn onClick={agregar} disabled={!form.monto}>+ Agregar gasto</Btn>
      </Card>
      {gMes.length>0&&(
        <Card title="Por persona">
          {[0,1].map(p=><Bar key={p} label={n[p]} value={totP[p]} max={totP[0]+totP[1]} color={p===0?T.accent:T.green}/>)}
        </Card>
      )}
      <div style={{display:"flex",gap:6,marginBottom:12}}>
        {[["todos","Todos"],["0",n[0]],["1",n[1]]].map(([v,l])=>(
          <button key={v} onClick={()=>setFiltro(v)} style={{padding:"6px 14px",borderRadius:99,border:`1px solid ${filtro===v?T.accent:T.border}`,fontSize:11,fontWeight:600,cursor:"pointer",background:filtro===v?T.accent:T.bg3,color:filtro===v?"#fff":T.text2,transition:"all .15s"}}>
            {l}
          </button>
        ))}
      </div>
      {filtered.length>0?(
        <Card noPad>
          <div style={{padding:"10px 16px",borderBottom:`1px solid ${T.border}`,display:"flex",justifyContent:"space-between"}}>
            <span style={{fontSize:11,color:T.text3}}>{filtered.length} gastos</span>
            <span style={{fontSize:13,fontWeight:800,color:T.text}}>{fmt(filtered.reduce((a,g)=>a+g.monto,0))}</span>
          </div>
          {[...filtered].sort((a,b)=>(b.fecha||"").localeCompare(a.fecha||"")).map(g=>(
            <div key={g.id} style={{padding:"12px 16px",borderBottom:`1px solid ${T.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{display:"flex",gap:10,alignItems:"center"}}>
                <div style={{width:38,height:38,borderRadius:10,background:CATCOLORS[CATS.indexOf(g.cat)]+"18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>
                  {CATICONS[CATS.indexOf(g.cat)]||"📦"}
                </div>
                <div>
                  <div style={{fontSize:12,fontWeight:700,color:T.text}}>{g.cat}</div>
                  <div style={{fontSize:10,color:T.text3}}>{g.desc||""} · {n[g.persona]} · {g.fecha}</div>
                </div>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:14,fontWeight:800,color:T.yellow}}>{fmt(g.monto)}</span>
                {g.persona===persona&&<button onClick={()=>eliminar(g.id)} style={{width:28,height:28,borderRadius:8,border:`1px solid ${T.border}`,background:T.bg3,color:T.red,cursor:"pointer",fontSize:12}}>✕</button>}
              </div>
            </div>
          ))}
        </Card>
      ):<div style={{textAlign:"center",color:T.text3,fontSize:12,padding:"2rem"}}>Sin gastos registrados</div>}
    </div>
  );
}

// ── TENENCIAS
function TabTenencias({data,update,persona,mesVer,usd}){
  const mes=mesVer;
  const ten=data.tenencias?.[mes]||{};
  const myT=ten[`p${persona}`]||{};
  const [form,setForm]=useState({pesos:myT.pesos||"",usd:myT.usd||"",ahorro:myT.ahorro||"",plazo:myT.plazo||"",crypto:myT.crypto||""});
  const n=[data.nombres[0]||"Persona 1",data.nombres[1]||"Persona 2"];
  const usdRef=usd.blue||usd.oficial||0;

  function guardar(){ const t={pesos:parseFloat(form.pesos)||0,usd:parseFloat(form.usd)||0,ahorro:parseFloat(form.ahorro)||0,plazo:parseFloat(form.plazo)||0,crypto:parseFloat(form.crypto)||0}; update({tenencias:{...data.tenencias,[mes]:{...(data.tenencias?.[mes]||{}),[`p${persona}`]:t}}}); }
  const calcP=p=>{ const t=ten[`p${p}`]||{}; return (t.pesos||0)+(t.ahorro||0)+(t.plazo||0)+((t.usd||0)+(t.crypto||0))*usdRef; };
  const patr=[0,1].map(p=>calcP(p));
  const patrTotal=patr[0]+patr[1];

  const campos=[["pesos","Efectivo en pesos","$",T.green],["usd","Efectivo en USD (cantidad)","U$D",T.yellow],["ahorro","Caja de ahorro / banco","$",T.blue],["plazo","Plazo fijo","$",T.purple],["crypto","Crypto (valor en USD)","U$D","#ec4899"]];

  return(
    <div style={{padding:"1rem"}}>
      <div style={{fontSize:17,fontWeight:800,color:T.text,marginBottom:12}}>Tenencias — {fmtK(mes)}</div>
      <Card title={`Mis tenencias (${n[persona]})`}>
        {campos.map(([k,lbl,prefix,col])=>(
          <div key={k} style={{marginBottom:12}}>
            <label style={{display:"block",fontSize:11,fontWeight:600,marginBottom:5,color:col}}>{lbl}</label>
            <input value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} type="number" placeholder={`${prefix} 0`}
              style={{width:"100%",padding:"10px 14px",background:T.bg3,border:`1.5px solid ${col}44`,borderRadius:10,color:T.text,fontSize:13,fontFamily:"inherit",boxSizing:"border-box",outline:"none"}}/>
          </div>
        ))}
        <Btn onClick={guardar} color={T.green}>Guardar tenencias</Btn>
      </Card>
      {patrTotal>0&&(
        <Card title="Patrimonio familiar">
          <div style={{textAlign:"center",padding:"14px",background:`linear-gradient(135deg,#ecfdf5,#d1fae5)`,borderRadius:12,border:"1px solid #a7f3d0",marginBottom:12}}>
            <div style={{fontSize:11,color:T.text3,marginBottom:2}}>Patrimonio total</div>
            <div style={{fontSize:26,fontWeight:800,color:T.green}}>{fmt(patrTotal)}</div>
            {usdRef>0&&<div style={{fontSize:13,color:T.text2,marginTop:2,fontWeight:700}}>{fmtU(patrTotal/usdRef)}</div>}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
            {[0,1].map(p=><Met key={p} label={n[p]} value={fmt(patr[p])} sub={usdRef>0?fmtU(patr[p]/usdRef):null} color={p===0?T.accent:T.green}/>)}
          </div>
          <div style={{fontSize:11,fontWeight:700,color:T.text2,marginBottom:8}}>Composicion</div>
          {campos.map(([k,lbl,,col])=>{ const v0=(ten["p0"]||{})[k]||0,v1=(ten["p1"]||{})[k]||0; const ep=(k==="usd"||k==="crypto")?(v0+v1)*usdRef:v0+v1; if(!ep) return null; return <Bar key={k} label={lbl} value={ep} max={patrTotal} color={col} right={fmt(ep)}/>; })}
        </Card>
      )}
    </div>
  );
}

// ── INVERSIONES
function TabInversiones({data,update,usd,ipc,tasasApi,apiSt,fetchAll}){
  const [monto,setMonto]=useState("500000");
  const [editando,setEditando]=useState(false);
  const [addExtra,setAddExtra]=useState(false);
  const [nuevoExtra,setNuevoExtra]=useState({nombre:"",tna:"",tipo:"pesos",riesgo:"Medio"});
  const [manual,setManual]=useState({
    plazoFijo:data.tasaManual?.plazoFijo||"",
    fci:data.tasaManual?.fci||"",
    billetera:data.tasaManual?.billetera||"",
    crypto:data.tasaManual?.crypto||""
  });
  const usdRef=usd.blue||usd.oficial||0;
  const ipcUlt=Object.entries(ipc).sort((a,b)=>b[0].localeCompare(a[0]))[0]?.[1]||null;
  const ipcAnual=ipcUlt?+(ipcUlt*12).toFixed(1):null;
  const getTasa=k=>parseFloat(data.tasaManual?.[k])||tasasApi[k]||null;

  function guardarManual(){ update({tasaManual:manual}); setEditando(false); }
  function agregarExtra(){
    if(!nuevoExtra.nombre||!nuevoExtra.tna) return;
    const extras=data.tasaManual?.extras||[];
    update({tasaManual:{...data.tasaManual,extras:[...extras,{...nuevoExtra,id:Date.now()}]}});
    setNuevoExtra({nombre:"",tna:"",tipo:"pesos",riesgo:"Medio"});
    setAddExtra(false);
  }
  function eliminarExtra(id){ const extras=(data.tasaManual?.extras||[]).filter(e=>e.id!==id); update({tasaManual:{...data.tasaManual,extras}}); }

  const baseTasas=[
    {nombre:"Plazo fijo",tasa:getTasa("plazoFijo"),key:"plazoFijo",tipo:"pesos",riesgo:"Bajo",icon:"🏦"},
    {nombre:"FCI / Depositos 30d",tasa:getTasa("fci"),key:"fci",tipo:"pesos",riesgo:"Bajo",icon:"📄"},
    {nombre:"Billetera virtual",tasa:getTasa("billetera")||38,key:"billetera",tipo:"pesos",riesgo:"Bajo",icon:"📱"},
    {nombre:"USDT / Crypto estable",tasa:getTasa("crypto")||8,key:"crypto",tipo:"usd",riesgo:"Medio",icon:"💎"},
    {nombre:"Bono CER",tasa:ipcAnual,tipo:"pesos",riesgo:"Medio",icon:"📊",nota:"Ajusta por inflacion"},
    {nombre:"CEDEAR / Acciones USA",tasa:null,tipo:"usd",riesgo:"Alto",icon:"📈",nota:"Variable"},
  ];
  const extrasTasas=(data.tasaManual?.extras||[]).map(e=>({nombre:e.nombre,tasa:parseFloat(e.tna)||0,tipo:e.tipo,riesgo:e.riesgo,icon:"⭐",extra:true,id:e.id}));
  const todasTasas=[...baseTasas,...extrasTasas].filter(t=>t.tasa);

  // Plazos de 1 a 180 dias
  const PLAZOS=[1,3,7,15,30,45,60,90,120,180];
  const capital=parseFloat(monto)||500000;

  function rendimiento(tna,dias){ return capital*(tna/100)*(dias/365); }
  function rendimientoReal(tna,dias){
    if(!ipcAnual) return null;
    const rNom=rendimiento(tna,dias);
    const inflacionPeriodo=capital*(ipcAnual/100)*(dias/365);
    return rNom-inflacionPeriodo;
  }

  const RIESGO_COLOR={Bajo:T.green,Medio:T.yellow,Alto:T.red};

  return(
    <div style={{padding:"1rem"}}>
      <div style={{fontSize:17,fontWeight:800,color:T.text,marginBottom:2}}>Inversiones</div>
      <div style={{fontSize:12,color:T.text3,marginBottom:12}}>Tasas API + manuales. Rendimiento nominal y real.</div>

      {/* Monto base */}
      <Card title="Capital a invertir">
        <Inp label="Monto ($)" value={monto} onChange={e=>setMonto(e.target.value)} type="number" placeholder="Ej: 500000"/>
        {ipcUlt&&<div style={{fontSize:11,color:T.text3,marginTop:-4}}>IPC ultimo disponible: <strong style={{color:T.yellow}}>{ipcUlt}% mensual</strong> — anualizado: <strong style={{color:T.red}}>{ipcAnual}%</strong></div>}
      </Card>

      {/* Botones accion */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
        <button onClick={fetchAll} style={{padding:"10px",background:T.bg3,border:`1px solid ${T.border2}`,borderRadius:10,fontSize:12,fontWeight:600,cursor:"pointer",color:T.text2}}>
          {apiSt.tasas==="loading"?"⏳ Cargando":"↻ Actualizar tasas"}
        </button>
        <button onClick={()=>setEditando(!editando)} style={{padding:"10px",background:editando?"rgba(192,57,43,.12)":T.bg3,border:`1.5px solid ${editando?T.accent:T.border2}`,borderRadius:10,fontSize:12,fontWeight:600,cursor:"pointer",color:editando?T.accent:T.text2}}>
          ✏️ Editar tasas
        </button>
      </div>

      {/* Panel edicion */}
      {editando&&(
        <Card title="Tasas manuales" color={T.accent}>
          <Inp label="Plazo fijo TNA (%)" value={manual.plazoFijo} onChange={e=>setManual({...manual,plazoFijo:e.target.value})} type="number" placeholder="Ej: 37.5"/>
          <Inp label="FCI / Depositos 30d TNA (%)" value={manual.fci} onChange={e=>setManual({...manual,fci:e.target.value})} type="number" placeholder="Ej: 40"/>
          <Inp label="Billetera virtual TNA (%)" value={manual.billetera} onChange={e=>setManual({...manual,billetera:e.target.value})} type="number" placeholder="Ej: 38"/>
          <Inp label="USDT / Crypto anual (%)" value={manual.crypto} onChange={e=>setManual({...manual,crypto:e.target.value})} type="number" placeholder="Ej: 8"/>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <Btn onClick={guardarManual} color={T.green}>Guardar</Btn>
            <Btn onClick={()=>{setManual({plazoFijo:"",fci:"",billetera:"",crypto:""});update({tasaManual:{...(data.tasaManual||{}),plazoFijo:"",fci:"",billetera:"",crypto:""}});setEditando(false);}} color={T.red} outline>Resetear</Btn>
          </div>
        </Card>
      )}

      {/* Agregar indice custom */}
      <button onClick={()=>setAddExtra(!addExtra)} style={{width:"100%",padding:"10px",background:addExtra?"rgba(192,57,43,.08)":T.bg3,border:`1.5px dashed ${T.border2}`,borderRadius:10,fontSize:12,fontWeight:600,cursor:"pointer",color:T.text2,marginBottom:12}}>
        {addExtra?"✕ Cancelar":"+ Agregar indice personalizado"}
      </button>
      {addExtra&&(
        <Card title="Nuevo indice" color={T.yellow}>
          <Inp label="Nombre" value={nuevoExtra.nombre} onChange={e=>setNuevoExtra({...nuevoExtra,nombre:e.target.value})} placeholder="Ej: Criptomoneda X"/>
          <Inp label="Tasa anual (%)" value={nuevoExtra.tna} onChange={e=>setNuevoExtra({...nuevoExtra,tna:e.target.value})} type="number" placeholder="Ej: 15"/>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <Sel label="Tipo" value={nuevoExtra.tipo} onChange={e=>setNuevoExtra({...nuevoExtra,tipo:e.target.value})} options={["pesos","usd"]}/>
            <Sel label="Riesgo" value={nuevoExtra.riesgo} onChange={e=>setNuevoExtra({...nuevoExtra,riesgo:e.target.value})} options={["Bajo","Medio","Alto"]}/>
          </div>
          <Btn onClick={agregarExtra} color={T.yellow} disabled={!nuevoExtra.nombre||!nuevoExtra.tna}>+ Agregar</Btn>
        </Card>
      )}

      {/* Tabla comparativa de rendimientos */}
      {todasTasas.length>0&&capital>0&&(
        <Card title="Tabla comparativa de rendimientos" noPad>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:10}}>
              <thead>
                <tr style={{background:T.bg3}}>
                  <th style={{padding:"8px 10px",textAlign:"left",fontWeight:700,color:T.text2,borderBottom:`1px solid ${T.border}`,whiteSpace:"nowrap",minWidth:110}}>Inversion</th>
                  {PLAZOS.map(d=>(
                    <th key={d} style={{padding:"8px 6px",textAlign:"right",fontWeight:700,color:T.text2,borderBottom:`1px solid ${T.border}`,whiteSpace:"nowrap"}}>{d}d</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {todasTasas.map((t2,ti)=>(
                  <tr key={t2.nombre+ti} style={{background:ti%2===0?T.bg2:T.bg3}}>
                    <td style={{padding:"8px 10px",borderBottom:`1px solid ${T.border}`}}>
                      <div style={{display:"flex",alignItems:"center",gap:5}}>
                        <span style={{fontSize:14}}>{t2.icon}</span>
                        <div>
                          <div style={{fontWeight:700,color:T.text,fontSize:11,whiteSpace:"nowrap"}}>{t2.nombre}</div>
                          <div style={{display:"flex",gap:4,marginTop:1}}>
                            <span style={{fontSize:9,fontWeight:700,color:t2.tipo==="usd"?T.yellow:T.accent}}>{t2.tasa.toFixed(1)}% TNA</span>
                            <span style={{fontSize:9,padding:"0 4px",borderRadius:99,background:RIESGO_COLOR[t2.riesgo]+"20",color:RIESGO_COLOR[t2.riesgo],fontWeight:700}}>{t2.riesgo}</span>
                            {t2.extra&&<button onClick={()=>eliminarExtra(t2.id)} style={{fontSize:9,color:T.red,background:"none",border:"none",cursor:"pointer",padding:0}}>✕</button>}
                          </div>
                        </div>
                      </div>
                    </td>
                    {PLAZOS.map(d=>{
                      const rNom=rendimiento(t2.tasa,d);
                      const rReal=rendimientoReal(t2.tasa,d);
                      const positivo=rReal===null?true:rReal>=0;
                      return(
                        <td key={d} style={{padding:"6px 6px",textAlign:"right",borderBottom:`1px solid ${T.border}`,verticalAlign:"middle"}}>
                          <div style={{fontWeight:700,color:T.green,fontSize:10}}>+{fmt(rNom).replace("$","")}</div>
                          {rReal!==null&&(
                            <div style={{fontSize:9,color:positivo?T.green:T.red,fontWeight:600}}>{positivo?"▲":"▼"}{fmt(Math.abs(rReal)).replace("$","")}</div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{padding:"8px 12px",background:T.bg3,borderTop:`1px solid ${T.border}`,display:"flex",gap:12,flexWrap:"wrap"}}>
            <div style={{fontSize:10,color:T.text3,display:"flex",alignItems:"center",gap:4}}><span style={{color:T.green,fontWeight:700}}>▲ verde</span> = rendimiento nominal</div>
            <div style={{fontSize:10,color:T.text3,display:"flex",alignItems:"center",gap:4}}><span style={{color:T.green}}>▲</span>/<span style={{color:T.red}}>▼ chico</span> = real vs inflacion{ipcAnual?` (IPC anual ${ipcAnual}%)`:""}</div>
          </div>
        </Card>
      )}

      {/* Detalle por inversion */}
      {todasTasas.length>0&&capital>0&&(
        <div style={{marginTop:4}}>
          <div style={{fontSize:11,fontWeight:700,color:T.text2,marginBottom:8,textTransform:"uppercase",letterSpacing:".06em"}}>Detalle individual</div>
          {todasTasas.map((t2,ti)=>{
            const rNom30=rendimiento(t2.tasa,30);
            const rNom180=rendimiento(t2.tasa,180);
            const rReal180=rendimientoReal(t2.tasa,180);
            return(
              <div key={t2.nombre+ti} style={{background:T.bg2,border:`1px solid ${T.border}`,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                  <div style={{display:"flex",gap:8,alignItems:"center"}}>
                    <span style={{fontSize:22}}>{t2.icon}</span>
                    <div>
                      <div style={{fontSize:13,fontWeight:700,color:T.text}}>{t2.nombre}</div>
                      <div style={{fontSize:12,fontWeight:800,color:t2.tipo==="usd"?T.yellow:T.accent}}>{t2.tasa.toFixed(1)}% TNA</div>
                    </div>
                  </div>
                  <span style={{fontSize:10,padding:"3px 10px",borderRadius:99,background:RIESGO_COLOR[t2.riesgo]+"20",color:RIESGO_COLOR[t2.riesgo],fontWeight:700}}>{t2.riesgo}</span>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:6}}>
                  {[30,60,90,180].map(d=>{
                    const rN=rendimiento(t2.tasa,d);
                    const rR=rendimientoReal(t2.tasa,d);
                    return(
                      <div key={d} style={{background:T.bg3,borderRadius:8,padding:"6px 4px",textAlign:"center"}}>
                        <div style={{fontSize:9,color:T.text3,marginBottom:2}}>{d} dias</div>
                        <div style={{fontSize:11,fontWeight:800,color:T.green}}>+{(rN/1000).toFixed(1)}k</div>
                        {rR!==null&&<div style={{fontSize:9,color:rR>=0?T.green:T.red,fontWeight:700}}>{rR>=0?"▲":"▼"}{(Math.abs(rR)/1000).toFixed(1)}k</div>}
                      </div>
                    );
                  })}
                </div>
                {ipcAnual&&(
                  <div style={{padding:"6px 10px",background:t2.tasa>ipcAnual?"rgba(39,174,96,.1)":"rgba(231,76,60,.1)",borderRadius:8,fontSize:11,fontWeight:700,color:t2.tasa>ipcAnual?T.green:T.red}}>
                    {t2.tasa>ipcAnual?`✅ Le gana a la inflacion anual (+${(t2.tasa-ipcAnual).toFixed(1)}%)`:`⚠️ La inflacion anual (${ipcAnual}%) supera la tasa en ${(ipcAnual-t2.tasa).toFixed(1)}%`}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── FUTUROS
function TabFuturos({data,update,persona,usd}){
  const [form,setForm]=useState({nombre:"",monto:"",cat:CATS[0],prioridad:"Media",fechaEstimada:"",notas:""});
  const [filtro,setFiltro]=useState("pendientes");
  const futuros=data.futuros||[];
  const n=[data.nombres[0]||"Persona 1",data.nombres[1]||"Persona 2"];
  const usdRef=usd.blue||usd.oficial||0;

  function agregar(){ if(!form.nombre||!form.monto||isNaN(form.monto)) return; update({futuros:[...futuros,{...form,id:Date.now(),persona,monto:parseFloat(form.monto),completado:false,creadoEn:today()}]}); setForm({nombre:"",monto:"",cat:CATS[0],prioridad:"Media",fechaEstimada:"",notas:""}); }
  function toggle(id){ update({futuros:futuros.map(f=>f.id===id?{...f,completado:!f.completado,completadoEn:!f.completado?today():null}:f)}); }
  function eliminar(id){ update({futuros:futuros.filter(f=>f.id!==id)}); }

  const pend=futuros.filter(f=>!f.completado);
  const comp=futuros.filter(f=>f.completado);
  const mostrar=filtro==="pendientes"?pend:comp;
  const totalPend=pend.reduce((a,f)=>a+f.monto,0);
  const porPrio={Alta:pend.filter(f=>f.prioridad==="Alta"),Media:pend.filter(f=>f.prioridad==="Media"),Baja:pend.filter(f=>f.prioridad==="Baja")};

  return(
    <div style={{padding:"1rem"}}>
      <div style={{fontSize:17,fontWeight:800,color:T.text,marginBottom:4}}>Gastos Futuros</div>
      <div style={{fontSize:12,color:T.text3,marginBottom:12}}>Planifica compras y gastos futuros</div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
        <div style={{background:"linear-gradient(135deg,#fefce8,#fef9c3)",border:"1px solid #fde68a",borderRadius:12,padding:"12px 14px"}}>
          <div style={{fontSize:10,color:T.text3,marginBottom:2}}>Pendiente</div>
          <div style={{fontSize:20,fontWeight:800,color:T.yellow}}>{fmt(totalPend)}</div>
          {usdRef>0&&<div style={{fontSize:10,color:T.text3}}>{fmtU(totalPend/usdRef)}</div>}
        </div>
        <div style={{background:"linear-gradient(135deg,#f0fdf4,#dcfce7)",border:"1px solid #bbf7d0",borderRadius:12,padding:"12px 14px"}}>
          <div style={{fontSize:10,color:T.text3,marginBottom:2}}>Completado</div>
          <div style={{fontSize:20,fontWeight:800,color:T.green}}>{comp.length} items</div>
          <div style={{fontSize:10,color:T.text3}}>{fmt(comp.reduce((a,f)=>a+f.monto,0))}</div>
        </div>
      </div>

      {pend.length>0&&(
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6,marginBottom:12}}>
          {PRIORIDAD.map(p=>(
            <div key={p} style={{background:T.bg2,border:`1.5px solid ${PRIOCOLOR[p]}44`,borderRadius:10,padding:"8px",textAlign:"center"}}>
              <div style={{fontSize:10,color:PRIOCOLOR[p],fontWeight:700,marginBottom:2}}>{p}</div>
              <div style={{fontSize:18,fontWeight:800,color:T.text}}>{porPrio[p].length}</div>
              <div style={{fontSize:10,color:T.text3}}>{fmt(porPrio[p].reduce((a,f)=>a+f.monto,0))}</div>
            </div>
          ))}
        </div>
      )}

      <Card title="Agregar gasto futuro" color={T.yellow}>
        <Inp label="Nombre del gasto" value={form.nombre} onChange={e=>setForm({...form,nombre:e.target.value})} placeholder="Ej: Heladera nueva"/>
        <Inp label="Monto estimado ($)" value={form.monto} onChange={e=>setForm({...form,monto:e.target.value})} type="number" placeholder="Ej: 300000"/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
          <Sel label="Categoria" value={form.cat} onChange={e=>setForm({...form,cat:e.target.value})} options={CATS}/>
          <Sel label="Prioridad" value={form.prioridad} onChange={e=>setForm({...form,prioridad:e.target.value})} options={PRIORIDAD}/>
        </div>
        <div style={{marginBottom:12}}>
          <label style={{display:"block",fontSize:11,fontWeight:600,color:T.text2,marginBottom:5}}>Fecha estimada (opcional)</label>
          <input type="month" value={form.fechaEstimada} onChange={e=>setForm({...form,fechaEstimada:e.target.value})}
            style={{width:"100%",padding:"10px 14px",background:T.bg3,border:`1px solid ${T.border}`,borderRadius:10,color:T.text,fontSize:13,fontFamily:"inherit",boxSizing:"border-box"}}/>
        </div>
        <Inp label="Notas (opcional)" value={form.notas} onChange={e=>setForm({...form,notas:e.target.value})} placeholder="Ej: Esperar ofertas del Hot Sale"/>
        <Btn onClick={agregar} disabled={!form.nombre||!form.monto} color={T.yellow}>+ Agregar gasto futuro</Btn>
      </Card>

      <div style={{display:"flex",gap:6,marginBottom:12}}>
        {[["pendientes",`Pendientes (${pend.length})`],["completados",`Completados (${comp.length})`]].map(([v,l])=>(
          <button key={v} onClick={()=>setFiltro(v)} style={{padding:"6px 14px",borderRadius:99,border:`1px solid ${filtro===v?T.yellow:T.border}`,fontSize:11,fontWeight:600,cursor:"pointer",background:filtro===v?T.yellow:T.bg3,color:filtro===v?"#fff":T.text2,transition:"all .15s"}}>
            {l}
          </button>
        ))}
      </div>

      {mostrar.length>0?[...mostrar].sort((a,b)=>{const o={Alta:0,Media:1,Baja:2};return filtro==="pendientes"?(o[a.prioridad]||1)-(o[b.prioridad]||1):(b.completadoEn||"").localeCompare(a.completadoEn||"");}).map(f=>(
        <div key={f.id} style={{background:T.bg2,border:`1px solid ${f.completado?T.border:PRIOCOLOR[f.prioridad]+"33"}`,borderRadius:12,padding:"14px 16px",marginBottom:8,opacity:f.completado?.75:1,boxShadow:"0 1px 4px rgba(0,0,0,.04)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
            <div style={{flex:1}}>
              <div style={{display:"flex",gap:6,alignItems:"center",marginBottom:4}}>
                <span style={{fontSize:14,fontWeight:700,color:f.completado?T.text3:T.text,textDecoration:f.completado?"line-through":"none"}}>{f.nombre}</span>
                <Chip label={f.prioridad} color={PRIOCOLOR[f.prioridad]}/>
              </div>
              <div style={{fontSize:11,color:T.text3}}>
                {CATICONS[CATS.indexOf(f.cat)]} {f.cat} · {typeof f.persona==="number"?n[f.persona]:"Ambos"}
                {f.fechaEstimada&&" · "+fmtK(f.fechaEstimada.substring(0,7))}
              </div>
              {f.notas&&<div style={{fontSize:11,color:T.text3,marginTop:4,fontStyle:"italic",padding:"4px 8px",background:T.bg3,borderRadius:6}}>"{f.notas}"</div>}
              {f.completado&&f.completadoEn&&<div style={{fontSize:10,color:T.green,marginTop:4,fontWeight:600}}>✓ Completado el {f.completadoEn}</div>}
            </div>
            <div style={{fontSize:17,fontWeight:800,color:T.yellow,marginLeft:8}}>{fmt(f.monto)}</div>
          </div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>toggle(f.id)} style={{flex:1,padding:"8px",background:f.completado?T.bg3:"#f0fdf4",border:`1px solid ${f.completado?T.border:"#bbf7d0"}`,color:f.completado?T.text2:T.green,borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer"}}>
              {f.completado?"↩ Deshacer":"✓ Completado"}
            </button>
            <button onClick={()=>eliminar(f.id)} style={{padding:"8px 14px",background:T.bg3,border:`1px solid ${T.border}`,color:T.red,borderRadius:8,fontSize:12,cursor:"pointer"}}>✕</button>
          </div>
        </div>
      )):<div style={{textAlign:"center",color:T.text3,fontSize:12,padding:"2rem"}}>Sin {filtro==="pendientes"?"gastos pendientes":"gastos completados"}</div>}
    </div>
  );
}
