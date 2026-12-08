'use strict';
const by=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const label=(tag,cls,txt,parent)=>{const n=el(tag,cls,txt);parent.append(n);return n};
let model,active=null,focused=null,visibleCount=120;
const fmt=ms=>ms===null?'Unknown':new Date(ms).toISOString().slice(11,23)+'Z';
function load(inputs,title){
 model=TraceFold.parse(inputs);active=model.traces[0]?.id??null;focused=null;visibleCount=120;
 by('dataset').textContent=title;by('query').value='';by('errors').checked=false;
 const stats=[[inputs.length,'INPUT FILES'],[model.records.length,'EVENTS'],[model.traces.length,'LINKED REQUESTS'],[model.traces.filter(t=>t.failed).length,'FAILED REQUESTS']];
 by('meters').replaceChildren(...stats.map(([v,k],i)=>{const d=el('div','metric'+(i===3&&v?' alert':''));label('strong','',v,d);label('span','',k,d);return d}));
 by('reportCount').textContent=`${model.issues.length} rejected · ${model.unlinked.length} unlinked`;
 const list=el('ul');model.issues.slice(0,100).forEach(i=>label('li','',`${i.file}:${i.line} · ${i.why}`,list));
 model.unlinked.slice(0,100).forEach(i=>label('li','',`${i.file}:${i.line} · ${i.service} · No trace ID · ${i.message}`,list));
 const report=by('reportBody');report.replaceChildren(el('p','', 'Rejected lines and valid events without a trace ID are never attached to a request.'));
 if(list.childElementCount)report.append(list);if(model.issues.length>100||model.unlinked.length>100)report.append(el('p','','Showing up to 100 of each type.'));
 showTraces();showInvestigation();by('announce').textContent=`Loaded ${model.traces.length} requests and ${model.records.length} events.`;
}
function showTraces(){
 const q=by('query').value.trim().toLowerCase();
 const found=model.traces.filter(t=>!q||t.id.toLowerCase().includes(q)||t.services.some(s=>s.toLowerCase().includes(q)));
 by('requestCount').textContent=String(found.length);
 const host=by('traceList');host.replaceChildren();
 for(const t of found.slice(0,100)){
  const b=el('button','trace');b.type='button';b.setAttribute('aria-current',String(t.id===active));
  label('b','',t.id,b);
  label('span',t.failed?'bad':'ok',t.failed?'Failure observed':'No error logged',b);
  label('span','',` · ${t.logs.length} events`,b);
  b.addEventListener('click',()=>{active=t.id;focused=null;visibleCount=120;by('errors').checked=false;showTraces();showInvestigation();[...host.children].find(x=>x.getAttribute('aria-current')==='true')?.focus()});
  host.append(b);
 }
 if(!found.length)host.append(el('p','empty','No matching requests.'));
 if(found.length>100)host.append(el('p','rail-note','Showing 100 requests. Search to narrow the list.'));
}
const selection=()=>model.traces.find(t=>t.id===active);
function pointTo(record){
 by('service').value='';by('errors').checked=false;focused=record.key;
 const t=selection(), index=[...t.timed,...t.undated].findIndex(e=>e.key===record.key);
 visibleCount=Math.max(visibleCount,index+1||120);showEvents();
 const row=by('row-'+focused);
 if(row){row.focus({preventScroll:true});row.scrollIntoView({block:'center',behavior:'instant'})}
}
function showInvestigation(){
 const t=selection(), host=by('investigation');host.replaceChildren();
 by('eventBox').hidden=!t;
 if(!t){const no=el('div','summary empty','No trace-linked events to investigate. See the input report for rejected or unlinked records.');host.append(no);return}
 const card=el('div','summary'), intro=el('div','summary-core');
 label('div','eyebrow','REQUEST',intro);label('h2','',t.id,intro);
 label('p','',`${t.services.length} services · ${t.logs.length} events · ${t.start===null?'no timestamped events':(t.end-t.start)+' ms observed window'}`,intro);
 if(t.links.length){
  const trail=el('div','trail');
  for(const l of t.links.slice(0,20)){const chip=el('div','linkchip');label('b','',l.from,chip);chip.append(' → ',l.to);chip.title=`Explicit parent span: ${l.parent} → ${l.child}`;trail.append(chip)}
  if(t.links.length>20)trail.append(el('p','',`+${t.links.length-20} links`));
  intro.append(trail);
 }else label('p','uncertainty','No verified parent-span links in this request.',intro);
 card.append(intro);
 const finding=el('div','finding'+(t.failed?'':' good'));
 if(!t.failed){
  label('div','eyebrow','OBSERVED OUTCOME',finding);label('h3','','No errors in this request',finding);label('p','','This describes the imported records, not a guarantee that the request succeeded.',finding);
 }else if(!t.best){
  label('div','eyebrow','INSUFFICIENT EVIDENCE',finding);label('h3','','Failure observed, source unresolved',finding);label('p','','These logs contain a failure but no explicit error code to narrow it down.',finding);
 }else if(t.competing){
  label('div','eyebrow','MULTIPLE SIGNALS',finding);label('h3','','No single failure source established',finding);label('p','','More than one distinct error remains after checking verified span relationships.',finding);
 }else{
  label('div','eyebrow',t.upstream.length?'BEST-SUPPORTED FAILURE':'OBSERVED ERROR',finding);
  label('h3','',`${t.best.service} · ${t.best.error}`,finding);
  label('p','',t.upstream.length?`${t.best.message}. Explicit span links connect it to failure symptoms in ${[...new Set(t.upstream.map(e=>e.service))].join(' and ')}. The logs don’t establish why the error happened.`:t.best.message+' No verified span path connects this signal to an upstream failure symptom.',finding);
 }
 if(t.failed){
  const links=el('div','evidence');
  for(const [i,e] of (t.competing?[...t.candidates,...t.symptoms]:t.best?[t.best,...t.upstream]:t.symptoms).slice(0,8).entries()){
   const b=label('button','',`${i===0&&t.best&&!t.competing?'Inspect error':'Inspect '+e.service} · ${e.file}:${e.line}`,links);
   b.type='button';b.addEventListener('click',()=>pointTo(e));
  }
  if(links.childElementCount)finding.append(links);
 }
 card.append(finding);
 const limits=[...t.anomalies.slice(0,5).map(x=>`Clock conflict: ${x.child} appears ${x.delta} ms before its recorded parent ${x.parent}. The span link is preserved; wall time is not proof of causal order.`),...t.gaps.slice(0,5)];
 if(t.undated.length)limits.push(`${t.undated.length} event${t.undated.length===1?' has':'s have'} no reliable timestamp. See the undated records below.`);
 if(limits.length){const box=el('div','uncertainty');limits.forEach(s=>label('div','',s,box));card.append(box)}
 host.append(card);
 by('service').replaceChildren(new Option('All services',''),...t.services.map(s=>new Option(s,s)));showEvents();
}
function showEvents(){
 const t=selection();if(!t)return;
 const service=by('service').value,errors=by('errors').checked;
 const filtered=[...t.timed,...t.undated].filter(e=>(!service||e.service===service)&&(!errors||e.failure));
 const host=by('eventList');host.replaceChildren();
 for(const e of filtered.slice(0,visibleCount)){
  const row=el('div','event-row'+(e.key===focused?' focused':''));row.id='row-'+e.key;row.tabIndex=-1;
  label('time','',fmt(e.ms),row);label('span','service',e.service,row);
  const msg=el('div','message');
  if(e.failure){const severity=label('mark','',e.error||e.status||e.level,msg);severity.append(' · ')}
  msg.append(e.message);
  label('span','record-ref',`${e.file}:${e.line} · ${e.span?'span '+e.span:'no span ID'}${e.parent?' ↳ '+e.parent:''}`,msg);
  const detail=el('details','raw-details');label('summary','','Original JSON',detail);label('pre','raw',e.raw,detail);msg.append(detail);
  row.append(msg);host.append(row);
 }
 if(!filtered.length)host.append(el('p','empty','No events match these filters.'));
 if(filtered.length>visibleCount){const more=el('div','empty');const b=label('button','quiet',`Show more (${filtered.length-visibleCount} remaining)`,more);b.onclick=()=>{visibleCount+=120;showEvents();by('eventList').lastElementChild?.querySelector('button')?.focus()};host.append(more)}
}
function showSample(){load(TraceSample,'SYNTHETIC INCIDENT')}
by('sample').onclick=showSample;
by('query').oninput=showTraces;
by('errors').onchange=by('service').onchange=()=>{focused=null;visibleCount=120;showEvents()};
const dialog=by('importDialog');
by('openImport').onclick=()=>{by('importError').textContent='';dialog.showModal()};
by('cancelImport').onclick=()=>dialog.close();
by('importForm').onsubmit=async ev=>{
 ev.preventDefault();
 const paste=by('paste').value,files=[...by('files').files];
 const err=by('importError');err.textContent='';
 if(!files.length&&!paste.trim()){err.textContent='Choose a file or paste logs.';return}
 if(files.reduce((s,f)=>s+f.size,0)+new Blob([paste]).size>5_000_000){err.textContent='Inputs exceed 5 MB combined.';return}
 const submit=ev.submitter;if(submit)submit.disabled=true;
 try{
  const inputs=await Promise.all(files.map(async(f,i)=>({name:files.filter(x=>x.name===f.name).length>1?`${f.name} [${i+1}]`:f.name,text:await f.text()})));
  if(paste.trim())inputs.push({name:'Pasted text',text:paste});
  if(inputs.reduce((n,f)=>n+f.text.split('\n').length,0)>20000){err.textContent='Inputs exceed 20,000 lines combined.';return}
  load(inputs,'LOCAL IMPORT');ev.target.reset();dialog.close();
 }catch{err.textContent='Could not read these inputs. Try opening one file at a time.'}
 finally{if(submit)submit.disabled=false}
};
showSample();
