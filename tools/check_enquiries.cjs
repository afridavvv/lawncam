// Local checks only. All callbacks use synthetic orders and in-memory storage.
const assert = require("node:assert/strict");
const crypto = require("node:crypto").webcrypto;
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname,"..");
const read = file => fs.readFileSync(path.join(root,"assets",file+".js"),"utf8");

async function test(withLocks) {
  const storage = {
    getItem(key){return this[key] || null;},
    setItem(key,value){this[key]=value;},
    removeItem(key){delete this[key];}
  };
  let queue=Promise.resolve();
  const locks={ request(key,fn){return queue=queue.then(fn);} };
  function gate(){
    const context={window:{crypto},crypto,navigator:withLocks?{locks}:{},localStorage:storage,TextEncoder,setTimeout};
    vm.runInNewContext(read("enquiry"),context);
    return context.window.createEnquiryGate(()=>assert.fail("Unexpected storage warning"));
  }
  const a=gate(),b=gate(),refs=[];
  const data={ref:"A",lang:"en",key:JSON.stringify([{name:"Example",email:"buyer@example.com"},[{id:"demasoni",size:"s",qty:20}]]),rows:[{uid:"1",rev:"2"}]};
  let begin,done;
  const started=new Promise(resolve=>{begin=resolve;});
  const first=a.run(data,false,()=>new Promise(resolve=>{done=resolve;begin();}),()=>assert.fail());
  await started;
  assert.equal(await b.confirmed(data),false);
  await new Promise(resolve=>{
    const later=b.run({...data,ref:"B"},false,()=>assert.fail("Duplicate"),r=>{refs.push(r.ref);done(true);});
    later.then(ok=>{assert.equal(ok,true);resolve();});
  });
  assert.equal(await first,true);
  assert.equal(await b.confirmed(data),true);
  assert.equal(await b.confirmed({...data,ref:"B"}),false);
  assert.equal(await b.confirmed({...data,rows:[{uid:"1",rev:"3"}]}),false);
  assert.deepEqual(refs,["A"]);
  assert.ok(!JSON.stringify(storage).includes("buyer@example.com"));
  assert.ok(!JSON.stringify(storage).includes("demasoni"));
  assert.equal(await b.run(data,false,()=>assert.fail("Completed request"),r=>assert.equal(r.ref,"A")),true);
  const changed={...data,ref:"C",key:data.key.replace("20","35")};
  assert.equal(await a.run(changed,false,async()=>false,()=>assert.fail()),false);
  assert.equal(await b.run({...changed,ref:"D"},false,()=>assert.fail(),r=>assert.equal(r.ref,"C")),false);
  assert.equal(await b.confirmed(changed),false);
  assert.equal(await a.run(changed,true,async()=>true,()=>assert.fail()),true);
  assert.equal(await b.confirmed(changed),true);
  assert.equal(await b.run({...data,key:data.key.replace("buyer","another")},false,async()=>true,()=>assert.fail()),true);
  const key=Object.keys(storage).find(k=>k.startsWith("lawncam_send") && JSON.parse(storage[k]).ref==="C");
  storage[key]=JSON.stringify({...JSON.parse(storage[key]),until:Date.now()-1});
  assert.equal(await b.confirmed(changed),false);
  a.clear();
  assert.equal(await b.confirmed(data),false);
  assert.equal(Object.keys(storage).filter(k=>k.startsWith("lawncam_send")).length,0);
}
function checkSearch() {
  const ctx={window:{}};
  for(const f of ["i18n","species","pages"])vm.runInNewContext(read(f),ctx);
  const {LAWNCAM_SPECIES:list,LAWNCAM_PAGES:pages,LAWNCAM_I18N:dict}=ctx.window;
  assert.equal(new Set(pages.routes).size,list.length+3);
  assert.equal(pages.detail("unknown"),"");
  for(const fish of list) {
    const path=pages.detail(fish.id);
    assert.ok(path && pages.routes.includes(path));
    assert.equal(pages.page(path,dict.en).fish.id,fish.id);
  }
  for(const [query,id] of [["电光蓝慈鲷","fryeri"],["Demasoni 5cm","demasoni"],
      ["Demasoni 5–8 cm","demasoni"],["红斑马 6厘米","redzebra"],["Blue Dolphin",""]]) {
    assert.equal(list.filter(f=>pages.matches(f,query,dict.zh)).map(f=>f.id).join(","),id,query);
  }
  for (const [query,name,size,qty] of [
    ["Demasoni 5cm x 20","Demasoni","m","20"],
    ["Demasoni 5cmx20","Demasoni","m","20"],
    ["电光蓝 5-8 厘米 20尾","电光蓝","","20"],
    ["Yellow Lab 50 mm","Yellow Lab","m",""],
    ["Red Zebra 80mm × 7","Red Zebra","l","7"],
    ["Demasoni 5 to 8 cm","Demasoni","",""],
    ["Demasoni 5 cm - 8 cm","Demasoni","",""],
    ["Demasoni 5~8cm","Demasoni","",""],
    ["Blue Dolphin 4,5 cm 12 pcs","Blue Dolphin","s","12"],
    ["Blue Dolphin ٢ سم × ١٠","Blue Dolphin","","10"]
  ]) {
    const item=pages.purchaseLine(query);
    assert.equal(item.name,name,query);
    assert.equal(item.size,size,query);
    assert.equal(item.qty,qty,query);
  }
  for (const [raw,expected] of [
    ["Demasoni 5cm 1,200尾","1200"],["Demasoni x20 5cm","20"],
    ["Demasoni 5cm x 1 200 pcs","1200"],["Demasoni 5cm １，２００尾","1200"],
    ["Demasoni ٥ سم × ١٬٢٠٠","1200"],["Demasoni 5cm 1,200,000 pcs","1200000"],
    ["Demasoni 5-8cm 20","20"],["Demasoni 8厘米以上 50尾","50"]
  ]) {
    const line=pages.purchaseLine(raw);
    assert.equal(line.qty,expected,raw);
    assert.equal(line.name,"Demasoni",raw);
    assert.equal(pages.targetLength(line.length).length,line.length);
  }
  for (const raw of ["1,20尾","1.200 pcs","1,000.5 pcs","0 pcs","1,000 200 pcs","2 boxes","2 pairs","2箱",
      "20 pcs Yellow Lab 6 cm x 10","9007199254740992 pcs"]) {
    const line=pages.purchaseLine("Demasoni 5cm x "+raw);
    assert.equal(line.qty,"",raw);
    assert.ok(line.issue,raw);
  }
  assert.equal(pages.targetLength("2 inch").length,"5.08 cm");
  assert.equal(pages.targetLength("80mm").length,"8 cm");
  assert.equal(pages.targetLength("8+").length,"8+ cm");
  assert.equal(pages.targetLength("5-8").length,"5–8 cm");
  for (const bad of ["8-5","0","-3","25 boxes","10cm x20","a5","1.200"]) assert.equal(pages.targetLength(bad),null,bad);
  for (const s of list) assert.ok(/[\u4e00-\u9fff]/u.test(pages.page(pages.detail(s.id),dict.zh).label));
  for(const translated of Object.values(dict)){
    assert.ok(translated.stock_example && translated.stock_example!==translated.example);
    for(const fish of list) {
      assert.ok(translated["about_"+fish.id]);
      const profile=pages.page(pages.detail(fish.id),translated);
      assert.ok(pages.matches(fish,profile.label,translated),profile.label);
    }
    for(const group of ["mbuna","peacock","hap"]){
      const term=translated["filter_"+group];
      assert.deepEqual(list.filter(s=>pages.matches(s,term,translated)),list.filter(s=>s.group===group));
    }
    for(const s of list)for(const term of [s.trade,s.name]){
      assert.equal(list.filter(x=>pages.matches(x,term,translated)).length,1);
    }
  }
}
(async()=>{checkSearch();await test(true);await test(false);console.log("Search, duplicate guard, retry and privacy checks passed.");})()
.catch(e=>{console.error(e);process.exitCode=1;});
