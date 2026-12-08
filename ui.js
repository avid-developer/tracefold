'use strict';
const $ = id => document.getElementById(id);
const example = [
 {timestamp:'2026-12-08T13:11:03Z',source:'gateway',level:'INFO',message:'Request accepted (synthetic trace 184)'},
 {timestamp:'2026-12-08T18:41:09+05:30',source:'worker',level:'ERROR',message:'Job could not read the configuration'},
 {timestamp:'2026-12-08T13:11:06Z',source:'queue',level:'INFO',message:'Job handed to worker'},
 {source:'worker',level:'WARN',message:'Buffered event emitted without a clock value'},
 {timestamp:'2026-12-08T13:11:12Z',source:'worker',level:'INFO',message:'Job retried with default configuration'},
].map(e => JSON.stringify(e)).join('\n')+'\n{broken demonstrator line}';
let result = null;
function entry(row) {
  const li = document.createElement('li');
  const heading = document.createElement('strong');
  heading.textContent = (row.ms === null ? 'Undated' : new Date(row.ms).toISOString())+' · '+row.source+' · '+row.level;
  const detail = document.createElement('div');
  detail.textContent = 'Line '+row.line+' · '+row.message;
  li.append(heading, detail);
  for (const flag of row.flags) {
    const span = document.createElement('span'); span.className='pill'; span.textContent=flag; li.append(span);
  }
  return li;
}
function show(id, entries, empty) {
  const list = $(id);
  list.replaceChildren(...entries);
  if (!entries.length) { const li=document.createElement('li'); li.textContent=empty; list.append(li); }
}
function render() {
  if (!result) return;
  const {timed,undated,issues,failures,orderFlags}=result;
  const filtered = list => $('flagged').checked ? list.filter(r => r.failure || r.flags.length) : list;
  $('status').textContent = [timed.length+' timed',undated.length+' undated',failures+' error/fatal',orderFlags+' input-order flags',issues.length+' invalid lines'].join(' · ');
  show('timed',filtered(timed).map(entry),'No matching timed events.');
  show('undated',filtered(undated).map(entry),'No matching undated events.');
  show('issues',issues.map(({line,reason})=>{const li=document.createElement('li'); li.textContent='Line '+line+' · '+reason; return li;}),'No malformed lines.');
}
function run() {
  if (new Blob([$('log').value]).size > 1_000_000 || $('log').value.split('\n').length > 5000) {
    result=null;
    $('status').textContent='For this demo, use at most 1 MB and 5,000 lines.';
    for (const id of ['timed','undated','issues']) $(id).replaceChildren();
    return;
  }
  result=analyse($('log').value);
  render();
}
$('run').onclick=run;
$('flagged').onchange=render;
$('sample').onclick=()=>{$('log').value=example;run();};
$('file').onchange=async()=>{const file=$('file').files[0];if(!file)return; if(file.size>1_000_000){$('status').textContent='File exceeds the 1 MB limit.';return;} try{$('log').value=await file.text();run();}catch{$('status').textContent='Could not read the file.';}};
$('sample').click();
