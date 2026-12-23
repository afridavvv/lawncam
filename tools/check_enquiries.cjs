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
  // Preserve spreadsheet boundaries before recognizing space-grouped quantities.
  assert.equal(pages.purchaseLine("Demasoni 5cm 20 100").qty,"");
  const order=["Demasoni\t5cm\t20\t100","Venustus\t10cm\t30\t150"];
  for (const line of order) {
    const raw=pages.purchaseLine(line);
    assert.equal(raw.qty,"");
    assert.ok(raw.issue && raw.columns);
  }
  const map={name:0,length:1,qty:2};
  assert.equal(order.reduce((sum,line)=>sum+Number(pages.purchaseLine(line,map).qty),0),50);
  assert.equal(pages.purchaseLine("Demasoni\t5cm\t1 200").qty,"1200");
  assert.equal(pages.purchaseLine("Demasoni\t5\t200尾").qty,"");
  assert.equal(pages.purchaseLine("Demasoni\t5\t200尾",map).length,"5 cm");
  assert.equal(pages.purchaseLine("Venustus\t10cm\t\t150",map).qty,"");
  assert.equal(pages.purchaseLine("Venustus\t10cm\t2 boxes\t100",map).qty,"");
  const csv=["Demasoni, 5cm,20,100","Venustus, 10cm,30,150"];
  const table=pages.columnPlan(csv);
  assert.equal(table.width,4);
  const csvMap=pages.columnMap(table,map,false);
  assert.equal(csv.reduce((sum,line)=>sum+Number(pages.purchaseLine(line,csvMap).qty),0),50);
  for (const line of [...csv,"Demasoni,5cm,20,100","Demasoni， 5cm，20，100"]) {
    const item=pages.purchaseLine(line);
    assert.equal(item.qty,"");
    assert.ok(item.columns && item.issue);
  }
  assert.equal(pages.columnPlan([...order,"Venustus\t30\t150"]).bad,3);
  assert.equal(pages.columnPlan([...csv,'Venustus,"10cm,30,150']).bad,3);
  assert.equal(pages.purchaseLine('Venustus,"10cm","1,200",150',csvMap).qty,"1200");
  assert.equal(pages.purchaseLine("Venustus,10cm,150",csvMap).qty,"");
  for (const [header,raw,expected] of [
    ["Length (mm)","50","5 cm"],["长度（毫米）","100","10 cm"],
    ["Size in cm","5","5 cm"],["Length (mm)","6cm","6 cm"],["Size (inch)","2","5.08 cm"],
    ["Length mm","50–80","5–8 cm"],["Length (mm)","<50","<5 cm"]
  ]){
    const plan=pages.columnPlan(["Fish;"+header+";Qty","Demasoni;"+raw+";20"]);
    assert.ok(plan.heading);
    assert.equal(pages.purchaseLine("Demasoni;"+raw+";20",pages.columnMap(plan,map,true)).length,expected);
  }
  for(const header of ["Boxes","Pairs","价格","Price (USD)","箱数","Prix","Цена","单价","السعر"]){
    const plan=pages.columnPlan(["Fish\tLength\t"+header,"Demasoni\t5cm\t3"]);
    for(const skip of [true,false]){
      const item=pages.purchaseLine("Demasoni\t5cm\t3",pages.columnMap(plan,map,skip));
      assert.equal(item.qty,"",header);
      assert.ok(item.issue);
    }
  }
  for(const price of ["USD 100","USD100","100 USD","€ 200","$120","单价100","ZMW 100","5 boxes","3 pairs"]){
    const item=pages.purchaseLine("Demasoni 5cm "+price);
    assert.ok(item.issue && !item.qty,price);
  }
  assert.ok(pages.purchaseLine("Demasoni 5cm- x20").issue);
  for (const [value,display,grades] of [
    ["under 5cm","<5 cm","s"],["below 8cm","<8 cm","sm"],["up to 5cm","≤5 cm","sm"],
    ["at least 8cm","≥8 cm","l"],["8cm and up","8+ cm","l"],
    ["<5 cm","<5 cm","s"],["≤5cm","≤5 cm","sm"],["<8cm","<8 cm","sm"],
    ["<=8cm","≤8 cm","sml"],[">8cm",">8 cm","l"],["≥8 cm","≥8 cm","l"],
    ["8厘米以下","≤8 cm","sml"],["8+ cm","8+ cm","l"],["8厘米以上","8+ cm","l"],
    ["10–15 cm","10–15 cm","l"],["4–6 cm","4–6 cm","sm"],["2″","5.08 cm","m"],
    ["<50mm","<5 cm","s"],["<3cm","<3 cm",""],["≥5cm","≥5 cm","ml"]
  ]) {
    const parsed=pages.purchaseLine("Demasoni "+value+" x20");
    assert.equal(parsed.name,"Demasoni",value);
    assert.equal(parsed.qty,"20",value);
    assert.equal(parsed.length,display,value);
    const spec=pages.targetLength(parsed.length);
    assert.equal(spec.length,display);
    assert.equal(["s","m","l"].filter(k=>pages.fits(spec,k)).join(""),grades,value);
  }
  for(const word of ["Fry","Blue","Peacock"]) assert.equal(pages.exactSpecies(word),null);
  for(const word of ["电光蓝","Electric Blue Hap","Sciaenochromis fryeri"])
    assert.equal(pages.exactSpecies(word).id,"fryeri");
  for(const fish of list) for(const name of [fish.trade,fish.name]) assert.equal(pages.exactSpecies(name),fish);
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
