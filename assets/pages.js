// Shared by the static build, catalogue and single-file local preview.
window.LAWNCAM_PAGES = (function () {
  const species = window.LAWNCAM_SPECIES;
  const featured = ["demasoni", "eurekared", "fryeri"];
  const highlights=()=>featured.map(id=>species.find(s=>s.id===id));
  const aliases = {
    demasoni:"Pseudotropheus demasoni", eurekared:"Eureka Red Peacock", fryeri:"Electric Blue Haplochromis",
    yellowlab:"Yellow Lab", baenschi:"Sunshine Peacock / Benga Peacock"
  };
  const keywords = {
    demasoni:"蓝黑竖纹 德马森 демасони", yellowlab:"非洲王子 黄王子 yellow lab",
    redzebra:"红斑马", lombardoi:"肯尼 隆氏拟丽鱼", auratus:"黄金姆布纳",
    eurekared:"红孔雀 尤里卡红", baenschi:"黄孔雀 黄色孔雀 金色孔雀 бенши Sunshine Peacock Benga Peacock",
    steveni:"乌西西亚孔雀", fryeri:"电光蓝 电蓝 蓝色 朴丽鱼 фрайери",
    borleyi:"红鳍 博氏槳鰭麗魚", venustus:"长颈鹿", electra:"深水 紫水晶 琥珀柔麗鯛"
  };
  function normalize(s) {
    return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
      .replace(/[^\p{L}\p{N}]+/gu," ").trim();
  }
  const groups=window.LAWNCAM_GROUPS || Object.fromEntries(["mbuna","peacock","hap"].map(group=>
    [group,Object.values(window.LAWNCAM_I18N).map(t=>t["filter_"+group])]));
  // Read the entire numeric token before interpreting it. Never treat a suffix
  // of a malformed count (or an amount in boxes or pairs) as a fish count.
  function digits(input) {
    return input.replace(/″|′′/gu,'"').normalize("NFKC").replace(/[٠-٩۰-۹]/g,d=>d.charCodeAt(0)%16)
      .replace(/٬/g,",").replace(/٫/g,".").trim();
  }
  function countValue(input) {
    const text=digits(input);
    if (!/^(?:\d+|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d{0,2}(?: \d{3})+)$/.test(text)) return "";
    const n=Number(text.replace(/[ ,]/g,""));
    return Number.isSafeInteger(n) && n>0 ? String(n) : "";
  }
  // Keep inequality signs and inclusivity in the value used for display and row identity.
  const measure=/(?:(<=|>=|[<>≤≥]|小于|大于|不超过|至少|至多|不足|低于|高于)\s*)?(\d+(?:[.,]\d+)?)\s*(\+)?\s*(?:(cm|mm|公分|厘米|毫米|см|мм|سم|in(?:ch(?:es)?)?|["”″]|英寸)?\s*(?:[-–—~至]|to|à|bis|a)\s*(\d+(?:[.,]\d+)?)\s*)?(cm|mm|см|мм|公分|厘米|毫米|سم|in(?:ch(?:es)?)?|["”″]|英寸)(?:\s*(\+|以上|以下|以内))?/iu;
  function measurement(term) {
    const text=digits(term), m=text.match(measure);
    if (!m || m[0]!==text) return null;
    const [,prefix,low,before,unit1,high,unit2,after]=m;
    if ([prefix,before,high,after].filter(Boolean).length>1) return null;
    const sign=({"<=":"≤",">=":"≥","小于":"<","不足":"<","低于":"<","大于":">","高于":">",
      "至多":"≤","不超过":"≤","至少":"≥","以上":"+","以下":"≤","以内":"≤"})[prefix||after] || prefix || before || after || "";
    function cm(value,unit) {
      if (!/^\d{1,3}(?:[.,]\d{1,2})?$/.test(value)) return 0;
      const factor=/^(?:mm|мм|毫米)$/iu.test(unit)?0.1:/^(?:in|["”″]|英寸)/iu.test(unit)?2.54:1;
      return +((Number(value.replace(",","."))*factor).toFixed(2));
    }
    const a=cm(low,unit1||unit2), b=high && cm(high,unit2);
    if (!a || a>=1000 || (high && (!b || b<=a || b>=1000))) return null;
    const range=!!(high || sign), upper=sign==="<" || sign==="≤";
    const length=(sign==="+" ? a+"+" : sign+a+(high?"–"+b:""))+" cm";
    return {length,range,min:upper?0:a,max:b || (sign && !upper?Infinity:a),openEnd:sign==="<",
      size:range || a<3 ? "" : a<5 ? "s" : a<8 ? "m" : "l"};
  }
  function targetLength(value) {
    const v=digits(value);
    if (!v) return {length:"",size:"",range:false};
    return measurement(v) || measurement(v+" cm");
  }
  // Stock sizes are half-open [3,5), [5,8), [8,infinity). A range may
  // intersect several options. Always let the buyer explicitly choose or split.
  function fits(spec,grade) {
    if (!spec) return false;
    if (!spec.length || grade==="mix") return true;
    const [floor,ceiling]=({s:[3,5],m:[5,8],l:[8,Infinity]})[grade] || [];
    return spec.min<ceiling && (spec.max>floor || (spec.max===floor && !spec.openEnd));
  }
  const pieceUnit=/^(?:[x×*]\s*)?(\d[\d, .]*?)(?:\s*(?:pcs?\.?|pieces|fish|尾|条|只|шт\.?|unidades|pièces|Stück|سمكة))?$/iu;
  function columnCount(value){
    return countValue(digits(value).match(pieceUnit)?.[1] || "");
  }
  function cells(input){return input.split("\t").map(digits);}
  function simpleColumns(row){
    if (!row[0] || /\d/.test(row[0])) return null;
    if (row.length===2 && columnCount(row[1])) return {name:0,length:-1,qty:1};
    if (row.length===3 && measurement(row[1]) && columnCount(row[2])) return {name:0,length:1,qty:2};
    return null;
  }
  function sheetLine(input,columns) {
    const row=cells(input), map=columns || simpleColumns(row);
    // Never join spreadsheet cells before countValue processes a single cell.
    const name=row[map?.name??0] || "", value=row[map?.length] || "";
    const spec=targetLength(value);
    const qty=map ? columnCount(row[map.qty] || "") : "";
    return {name,qty,length:spec?.length ?? value,size:spec?.size||"",range:!!spec?.range,
      structured:true,issue:!qty || !map || !spec || !name,columns:!map};
  }
  function purchaseLine(input,columns) {
    if (columns || input.includes("\t")) return sheetLine(input,columns);
    let name=digits(input).replace(/ +/g," ");
    let target=null, qty="", issue=false;
    const m=name.match(measure);
    if (m) {
      target=measurement(m[0]);
      if (!target || /[\d.,+\-]$/.test(name.slice(0,m.index))) issue=true;
      name=name.replace(measure," ").trim();
    }
    // Unsupported units need a manual fish count. Keep the original line on screen.
    const units=/(?:\s|^)(?:[x×*]\s*)?[\d., ]+\s*(?:box(?:es)?|pairs?|箱|对)$/iu;
    if (units.test(name)) { issue=true; name=name.replace(units,"").trim(); }
    const end=name.match(/(?:^|\s|[,;]\s*)([x×*]?)\s*([0-9][\d., ]*?)\s*(pcs?\.?|pieces|fish|尾|条|只|шт\.?|unidades|pièces|Stück|سمكة)?$/iu);
    if (end && (end[1] || end[3] || m)) {
      qty=countValue(end[2]);
      // Whitespace-only columns can also arrive without the original tabs.
      // Bare grouped digits need an explicit count marker or a unit.
      if (end[2].includes(" ") && !end[1] && !end[3]) issue=true;
      name=name.slice(0,end.index).trim();
      if (!qty) issue=true;
    }
    name=name.replace(/[,;]+$/,"").trim().replace(/\s+/g," ");
    // A second measurement or count requires manual correction, not a guess.
    if ((m || qty) && /\d/.test(name)) issue=true;
    if (issue) qty="";
    return {name,qty,length:target?.length||"",size:target?.size||"",range:!!target?.range,
      structured:!!(m||qty||issue),issue};
  }
  function searchName(input) {
    const clean=purchaseLine(input).name.replace(/慈鲷(?:鱼)?\s*$/u,"").replace(/\s+cichlids?$/i,"").trim();
    return normalize(clean) ? clean : input.trim();
  }
  function matches(s, input, t) {
    const haystack=normalize([s.trade,s.name,s.id,aliases[s.id],keywords[s.id],...Object.values(commonNames).map(names=>names[s.id]),s.group,...groups[s.group]].join(" "));
    const terms=normalize(searchName(input));
    if (!terms) return !input.trim();
    return terms.split(" ").every(word => haystack.includes(word));
  }
  function exactSpecies(input) {
    const key=normalize(input);
    if (!key) return null;
    const found=species.filter(s=>{
      const names=[s.trade,s.name,s.trade+" ("+s.name+")",s.id,...s.trade.split(" / "),
        ...(aliases[s.id]||"").split(" / "),...Object.values(commonNames).map(map=>map[s.id])];
      if (s.id==="fryeri") names.push("电光蓝","电蓝");
      if (s.id==="venustus") names.push("长颈鹿");
      if (s.id==="lombardoi") names.push("肯尼");
      return names.some(name=>name && normalize(name)===key);
    });
    return found.length===1 ? found[0] : null;
  }
  function detail(id) { return species.some(s=>s.id===id) ? "/fish/"+id+"/" : ""; }
  const routes = ["/", "/stock-list/", "/shipping/"].concat(species.map(s=>detail(s.id)));
  function url(code,route) { return (code==="en" ? "" : "/"+code)+route; }
  function href(code,route) {
    return ((window.LAWNCAM_CONFIG||{}).standalone ? "#" : "") + url(code, route);
  }
  function anchor(code,type,hash) {
    if (hash==="#top" && type!=="home") return href(code,"/");
    if (hash==="#about" && type!=="home") return href(code,"/#about");
    if (hash==="#fish" && !["home","stock"].includes(type)) return href(code,"/stock-list/#fish");
    if (hash==="#faq" && !["home","shipping"].includes(type)) return href(code,"/shipping/#faq");
    return hash;
  }
  // Existing trade aliases, displayed alongside the scientific name.
  const commonNames={
    zh:{fryeri:"电光蓝慈鲷",yellowlab:"黄王子",redzebra:"红斑马",demasoni:"德马森",venustus:"长颈鹿慈鲷",
      auratus:"黄金姆布纳",baenschi:"黄孔雀",steveni:"乌西西亚孔雀",eurekared:"尤里卡红孔雀",
      lombardoi:"伦巴多非洲凤凰",borleyi:"博氏桨鳍丽鱼",electra:"琥珀柔丽鲷"},
    ru:{demasoni:"Демасони",baenschi:"Бенши",fryeri:"Фрайери"}
  };
  function page(route,t) {
    const fish=species.find(s => detail(s.id)===route);
    const common=fish && commonNames[t.locale]?.[fish.id];
    const fishLabel=fish && (common ? common+" · "+fish.trade : fish.trade);
    if (fish) return {
      type:"fish", fish, label:fishLabel, image:fish.photo,
      title:fishLabel+" · "+t.wholesale+" · "+fish.name+" | LAWNCAM",
      meta_desc:t.profile_desc.replace("{fish}",fishLabel+" ("+fish.name+")")
    };
    if (route==="/") return {type:"home", title:t.title, meta_desc:t.meta_desc, image:window.LAWNCAM_PHOTOS.hero};
    const stock=route==="/stock-list/";
    const label=stock?t.stock_title:t.shipping_title;
    return {type:stock?"stock":"shipping", label, title:label+" | LAWNCAM",
      meta_desc:stock?t.quick_sub:t.a_flight, image:stock?species.find(x=>x.id==="lombardoi").photo:window.LAWNCAM_PHOTOS.canoes};
  }
  function esc(v) {
    return String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }
  function icon(id) { return '<svg class="ico" aria-hidden="true"><use href="#i-'+id+'"></use></svg>'; }
  function picture(file,alt,sizes,priority) {
    return '<picture>'+window.sourcesFor(file,sizes)+'<img src="'+esc(window.commonsImg(file,900))+'" alt="'+esc(alt)+'" '+
      (priority?'fetchpriority="high"':'loading="lazy"')+'></picture>';
  }
  function render(code,route,t) {
    const p=page(route,t);
    if (p.type==="home") return "";
    const link=(path,label,cls="")=>'<a class="'+cls+'" href="'+href(code,path)+'">'+esc(label)+'</a>';
    const crumbs='<div class="crumbs">'+link("/","LAWNCAM")+'<span>›</span>'+
      (p.fish?link("/stock-list/#fish",t.eb_fish)+'<span>›</span>':'')+
      '<bdi aria-current="page">'+esc(p.fish?p.label:p.type==="stock"?t.stock_link:t.shipping_link)+'</bdi></div>';
    if (!p.fish) {
      const shipping=p.type==="shipping";
      const aside=shipping?'<div class="flight-card"><div class="ticket"><div><small>'+esc(t.departure)+'</small><strong dir="ltr">LLW</strong></div>'+
        '<div class="flight-path">'+icon("plane")+'</div>'+icon("globe")+'</div><p dir="ltr">Kamuzu International Airport · Lilongwe</p></div>':
        '<div class="stock-art">'+picture(p.image,"","(max-width:760px) 100vw, 50vw",true)+'</div>';
      return '<section class="info-head '+p.type+'-head"><div class="wrap">'+crumbs+'<div class="info-grid"><div class="info-text">'+
        '<p class="eyebrow">'+esc(t.hero_kicker)+'</p><h1>'+esc(p.label)+'</h1><p>'+esc(shipping?t.a_flight:t.stock_intro)+'</p>'+
        (shipping?'<button id="air-list" type="button" class="btn btn-primary" hidden></button>':'')+
        '<div class="info-actions"><a class="btn btn-primary" href="'+(shipping?'#order':'#quick')+'">'+esc(shipping?t.freight:t.stock_short)+icon("arrow")+'</a>'+
        '<a class="btn btn-ghost" href="'+(shipping?'#faq':'#fish')+'">'+esc(shipping?t.faq:t.stock_browse)+'</a></div>'+
        (shipping?'<a class="air-ask" data-chat="air" hidden target="_blank" rel="noopener">'+icon("chat")+esc(t.air_route)+'</a>':'<button class="batch-direct" type="button" id="batch-direct">'+esc(t.batch_open)+'</button>')+'</div>'+aside+'</div></div></section>';
    }
    const s=p.fish;
    const similar=species.filter(x=>x.group===s.group && x!==s).slice(0,2).map(x=>
      '<button class="sibling" type="button" data-profile="'+x.id+'">'+picture(x.photo,x.trade,"120px",false)+
      '<span dir="ltr"><b>'+esc(x.trade)+'</b><i>'+esc(x.name)+'</i><small>'+esc(x.size)+'</small></span>'+icon("arrow")+'</button>').join("");
    const more=species.filter(x=>featured.includes(x.id) && x!==s).map(x=>link(detail(x.id),x.trade,"species-link")).join("");
    return '<article class="specimen"><div class="wrap">'+crumbs+'<div class="specimen-grid">'+
      '<figure class="specimen-photo">'+picture(s.photo,s.trade+" ("+s.name+")","(max-width:760px) 92vw, 560px",true)+
      '<figcaption><span>'+esc(t.photo_note)+'</span><span>'+icon("ruler")+esc(t.adult_size)+' <bdi>'+s.size+'</bdi></span></figcaption></figure>'+
      '<div class="specimen-text"><p class="eyebrow">'+esc(t["filter_"+s.group])+'</p><h1 dir="ltr">'+esc(p.label)+'</h1>'+
      '<p class="latin"><i dir="ltr">'+esc(s.name)+'</i>'+
      (aliases[s.id]?'<span>'+esc(t.also)+' <bdi>'+esc(aliases[s.id])+'</bdi></span>':'')+'</p>'+
      '<a class="grade-jump" href="#detail-options">'+esc(t.choose)+icon("arrow")+'</a>'+
      '<p class="specimen-note">'+esc(t["about_"+s.id])+'</p>'+
      '<h2>'+esc(t.sizes)+'</h2><p class="grade-help">'+esc(t.grade_note)+'</p>'+
      '<div class="grade-options" id="detail-options" tabindex="-1" role="group" aria-label="'+esc(t.sizes)+'">'+
      ["s","m","l","mix"].map(k=>'<button type="button" aria-pressed="false">'+esc(t["size_"+k])+'</button>').join("")+'</div>'+
      '<div class="detail-actions"><button class="btn btn-primary" type="button" id="detail-add" disabled>'+esc(t.choose)+'</button>'+
      '<a class="more-link ask-fish" data-chat="fish" hidden target="_blank" rel="noopener">'+icon("chat")+esc(t.single_wa)+'</a></div>'+
      link("/stock-list/",t.hero_cta,"more-link fish-stock")+
      '<p class="batch-note">'+icon("chat")+esc(t.proof)+'</p></div></div></div></article>'+
      '<section class="compare"><div class="wrap"><div class="related-head"><h2>'+esc(t.compare)+'</h2>'+
      link("/stock-list/#fish",t.all_catalog,"more-link full-list")+'</div><div class="siblings">'+similar+'</div>'+
      '<div class="other-links"><strong>'+esc(t.more_species)+'</strong>'+more+link("/shipping/",t.shipping_link)+'</div></div></section>';
  }
  return {groups, routes, highlights, anchor, url, href, page, render, detail, matches, searchName, purchaseLine, targetLength, countValue, fits, exactSpecies};
})();
