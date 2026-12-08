'use strict';
(function(root){
const get=(x,...keys)=>keys.map(k=>x?.[k]).find(v=>v!==undefined&&v!==null&&v!=='');
const str=v=>typeof v==='string'?v.trim():typeof v==='number'&&Number.isFinite(v)?String(v):'';
function time(v){
 if(typeof v!=='string')return null;
 const m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.exec(v);
 if(!m)return null;
 const [y,mo,d,h,mi,s]=m.slice(1).map(Number);
 const check=new Date(0);check.setUTCFullYear(y,mo-1,d);
 const t=Date.parse(v);
 return Number.isFinite(t)&&check.getUTCMonth()===mo-1&&check.getUTCDate()===d&&h<24&&mi<60&&s<60?t:null;
}
const id=x=>{const v=str(x);return /^0{16,32}$/.test(v)?'':v};
function parse(inputs){
 const records=[], issues=[];
 for(const {name,text} of inputs){
  text.replace(/^\uFEFF/,'').split(/\r?\n/).forEach((raw,i)=>{
   if(!raw.trim())return;
   const origin={file:name,line:i+1};let x;
   try{x=JSON.parse(raw)}catch{issues.push({...origin,why:'Invalid JSON'});return}
   if(!x||Array.isArray(x)||typeof x!=='object'){issues.push({...origin,why:'Expected a JSON object'});return}
   const r=x.resource||{}, a=x.attributes||{}, b=get(x,'message','msg','body','event','name');
   const message=str(b?.stringValue??b),service=str(get(x,'service','service.name','serviceName','source')??get(r,'service.name')??get(a,'service.name'));
   if(!message||!service){issues.push({...origin,why:'Missing service or readable message'});return}
   let stamp=get(x,'timestamp','time','ts','@timestamp');let ms=time(stamp);
   if(!stamp && /^\d{16,20}$/.test(x.timeUnixNano??'')){
    try{const asMs=Number(BigInt(x.timeUnixNano)/1000000n);if(!Number.isNaN(new Date(asMs).valueOf())){ms=asMs;stamp=new Date(ms).toISOString()}}catch{}
   }
   const trace=id(get(x,'trace_id','traceId','trace.id')??get(a,'trace_id','traceId'));
   const span=id(get(x,'span_id','spanId','span.id'));
   const parent=id(get(x,'parent_span_id','parentSpanId','parent.span.id'));
   const status=str(get(x,'status_code','statusCode','http.status_code','http.response.status_code')??get(a,'http.status_code','http.response.status_code'));
   const level=(str(get(x,'level','severity','severityText','log.level'))||'INFO').toUpperCase();
   const error=str(get(x,'error_code','errorCode','error.type')??get(a,'error.type','exception.type'));
   const failure=/^(ERROR|FATAL|CRITICAL|PANIC)$/.test(level)||/^5\d\d$/.test(status)||Boolean(error)||Number(x.severityNumber)>=17;
   records.push({...origin,raw,key:records.length,service,message,ms,stamp:str(stamp),trace,span,parent,status,error,level,failure});
  });
 }
 const traces=new Map(),unlinked=[];
 for(const e of records){if(!e.trace){unlinked.push(e);continue}if(!traces.has(e.trace))traces.set(e.trace,[]);traces.get(e.trace).push(e)}
 return {records,issues,unlinked,traces:Array.from(traces,([id,logs])=>analyse(id,logs)).sort((a,b)=>Number(b.failed)-Number(a.failed)||(a.start??Infinity)-(b.start??Infinity)||a.id.localeCompare(b.id))};
}
function analyse(id,logs){
 const spans=new Map(),gaps=[], anomalies=[],links=[];
 for(const e of logs){if(!e.span)continue;if(!spans.has(e.span))spans.set(e.span,[]);spans.get(e.span).push(e)}
 const parentOf=new Map();
 for(const [span,group] of spans){
  const ps=[...new Set(group.map(e=>e.parent).filter(Boolean))], names=new Set(group.map(e=>e.service));
  if(ps.length>1||names.size>1){gaps.push(`Conflicting identity or parents for span ${span}.`);continue}
  if(ps.length&&(!spans.has(ps[0])||ps[0]===span)){gaps.push(`Span ${span} has an unresolved parent (${ps[0]}).`);continue}
  if(ps.length)parentOf.set(span,ps[0]);
 }
 const invalid=new Set(), walked=new Set();
 for(const span of parentOf.keys()){
  const seen=new Set();let p=span;
  while(parentOf.has(p)&&!walked.has(p)){
   if(seen.has(p)){for(const k of seen)invalid.add(k);break}
   seen.add(p);p=parentOf.get(p);
  }
  for(const k of seen)walked.add(k);
 }
 if(invalid.size)gaps.push('Cyclic parent references were ignored.');
 for(const k of invalid)parentOf.delete(k);
 const first=g=>g.reduce((t,e)=>e.ms!==null?Math.min(t,e.ms):t,Infinity);
 const ancestors=span=>{const chain=new Set();while(parentOf.has(span)){span=parentOf.get(span);chain.add(span)}return chain};
 for(const [child,parent] of parentOf){
  const cg=spans.get(child),pg=spans.get(parent),cs=first(cg),ps=first(pg);
  links.push({from:pg[0].service,to:cg[0].service,parent,child});
  if(Number.isFinite(cs)&&Number.isFinite(ps)&&cs<ps)anomalies.push({child,parent,delta:ps-cs});
 }
 const byTime=(a,b)=>(a.ms??Infinity)-(b.ms??Infinity)||a.key-b.key;
 const signals=logs.filter(e=>e.failure&&e.error),symptoms=logs.filter(e=>e.failure&&!e.error).sort(byTime);
 const shadowed=new Set();
 for(const e of signals){let p=e.span;while(parentOf.has(p)){p=parentOf.get(p);if(shadowed.has(p))break;shadowed.add(p)}}
 const candidates=signals.filter(s=>!shadowed.has(s.span)).sort(byTime);
 const best=candidates[0]??null;
 const competing=Boolean(best&&candidates.some(s=>s.service!==best.service||s.error!==best.error||s.span!==best.span));
 const chain=ancestors(best?.span);
 const upstream=symptoms.filter(s=>chain.has(s.span));
 const timed=logs.filter(e=>e.ms!==null).sort(byTime),undated=logs.filter(e=>e.ms===null);
 const start=timed[0]?.ms??null, end=timed.at(-1)?.ms??null;
 return {id,logs,timed,undated,start,end,links,gaps,anomalies,services:[...new Set(logs.map(e=>e.service))],best,competing,candidates,signals,upstream,symptoms,failed:logs.some(e=>e.failure)};
}
const api={parse,analyse,time};
if(typeof module==='object'&&module.exports)module.exports=api;else root.TraceFold=api;
})(typeof globalThis==='object'?globalThis:this);
