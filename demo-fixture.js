'use strict';
const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
class Element {
  constructor(){this.children=[];this.textContent='';this.value='';this.checked=false;this.files=[];}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  click(){return this.onclick?.();}
}
const dom=Object.fromEntries(['log','flagged','status','timed','undated','issues','run','sample','file'].map(k=>[k,new Element()]));
const context=vm.createContext({Blob,document:{getElementById:k=>dom[k],createElement:()=>new Element()}});
for(const file of ['core.js','ui.js']) vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
function state(){return {input:dom.log.value,status:dom.status.textContent,timed:dom.timed.children,undated:dom.undated.children,issues:dom.issues.children};}
const demo=state();
assert.equal(demo.status,'4 timed · 1 undated · 1 error/fatal · 1 input-order flags · 1 invalid lines');
assert.match(demo.timed[1].children[1].textContent,/Line 3/);
assert.match(demo.undated[0].children[2].textContent,/Missing timestamp/);
assert.match(demo.issues[0].textContent,/Invalid JSON/);
dom.flagged.checked=true;dom.flagged.onchange();const filtered=state();
assert.equal(filtered.timed.length,2);
(async()=>{
dom.flagged.checked=false;
dom.file.files=[{size:10,text:async()=>JSON.stringify({timestamp:'2026-12-08T13:10:01Z',source:'test',level:'info',message:'upload'})}];
await dom.file.onchange();
assert.equal(dom.timed.children.length,1);assert.match(dom.timed.children[0].children[1].textContent,/upload/);
dom.log.value='x\n'.repeat(5001);dom.run.click();assert.match(dom.status.textContent,/5,000 lines/);assert.equal(dom.timed.children.length,0);
process.stdout.write(JSON.stringify({demo,filtered}));
})().catch(e=>{console.error(e);process.exitCode=1;});
