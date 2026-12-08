'use strict';
(function(root){
const trace='ord-7f2',t0='2027-01-14T09:42:', t=(s)=>t0+s+'Z';
const file=(name,rows)=>({name,text:rows.map(row=>typeof row==='string'?row:JSON.stringify(row)).join('\n')});
const input=[
 file('gateway.jsonl',[
 {time:t('18.018'),service:'gateway',traceId:trace,spanId:'gw',msg:'POST /orders accepted'},
 {time:t('18.732'),service:'gateway',traceId:trace,spanId:'gw',statusCode:502,level:'error',msg:'POST /orders failed; returned 502'},
 {time:t('19.004'),service:'gateway',traceId:'ord-810',spanId:'gw-b',msg:'POST /orders accepted'},
 {time:t('19.289'),service:'gateway',traceId:'ord-810',spanId:'gw-b',statusCode:201,msg:'Order created'},
 {time:t('19.310'),service:'gateway',msg:'Health probe responded',statusCode:200}
 ]),
 file('orders.jsonl',[
 {timestamp:'2027-01-14T15:12:18.045+05:30',source:'orders',trace_id:trace,span_id:'ord',parent_span_id:'gw',message:'Reserve inventory before persisting order'},
 {timestamp:t('18.713'),source:'orders',trace_id:trace,span_id:'ord',parent_span_id:'gw',message:'Inventory reservation call failed',level:'ERROR',status_code:503},
 {timestamp:t('19.025'),source:'orders',trace_id:'ord-810',span_id:'ord-b',parent_span_id:'gw-b',message:'Reserve inventory'},
 {timestamp:t('19.266'),source:'orders',trace_id:'ord-810',span_id:'ord-b',parent_span_id:'gw-b',message:'Order persisted',status_code:201}
 ]),
 file('inventory.jsonl',[
 {ts:t('17.967'),resource:{'service.name':'inventory'},trace_id:trace,span_id:'inv',parent_span_id:'ord',body:{stringValue:'Started reservation on inventory worker'}},
 {ts:t('18.689'),resource:{'service.name':'inventory'},trace_id:trace,span_id:'inv',parent_span_id:'ord',severityText:'ERROR',body:{stringValue:'Waited 650 ms for a database connection; pool acquisition timed out'},attributes:{'error.type':'DB_POOL_TIMEOUT'}},
 {resource:{'service.name':'inventory'},trace_id:trace,span_id:'inv',parent_span_id:'ord',severityText:'WARN',body:{stringValue:'Buffered diagnostic: pool snapshot unavailable'}},
 {ts:t('19.077'),resource:{'service.name':'inventory'},trace_id:'ord-810',span_id:'inv-b',parent_span_id:'ord-b',body:{stringValue:'Started reservation'}},
 {ts:t('19.220'),resource:{'service.name':'inventory'},trace_id:'ord-810',span_id:'inv-b',parent_span_id:'ord-b',body:{stringValue:'Inventory reserved'}},
 '{ malformed example'
 ])];
if(typeof module==='object'&&module.exports)module.exports=input;else root.TraceSample=input;
})(typeof globalThis==='object'?globalThis:this);
