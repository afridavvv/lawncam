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
    redzebra:"红斑马", lombardoi:"肯尼", auratus:"黄金姆布纳",
    eurekared:"红孔雀 尤里卡红", baenschi:"黄孔雀 黄色孔雀 金色孔雀 бенши Sunshine Peacock Benga Peacock",
    steveni:"乌西西亚孔雀", fryeri:"电光蓝 电蓝 蓝色 朴丽鱼 фрайери",
    borleyi:"红鳍", venustus:"长颈鹿", electra:"深水"
  };
  function normalize(s) {
    return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
      .replace(/[^\p{L}\p{N}]+/gu," ").trim();
  }
  const groups=window.LAWNCAM_GROUPS || Object.fromEntries(["mbuna","peacock","hap"].map(group=>
    [group,Object.values(window.LAWNCAM_I18N).map(t=>t["filter_"+group])]));
  // Only drop explicit size qualifiers, never guess the requested shipping grade.
  function searchName(input) {
    const clean=input.trim().replace(/\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:cm\b|см(?!\p{L})|公分|厘米|سم)/giu," ")
      .replace(/慈鲷(?:鱼)?\s*$/u,"").trim();
    return normalize(clean) ? clean : input.trim();
  }
  function matches(s, input, t) {
    const haystack=normalize([s.trade,s.name,s.id,aliases[s.id],keywords[s.id],s.group,...groups[s.group]].join(" "));
    const terms=normalize(searchName(input));
    if (!terms) return !input.trim();
    return terms.split(" ").every(word => haystack.includes(word));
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
  function page(route,t) {
    const fish=species.find(s => detail(s.id)===route);
    if (fish) return {
      type:"fish", fish, label:fish.trade, image:fish.photo,
      title:fish.trade+" · "+t.wholesale+" · "+fish.name+" | LAWNCAM",
      meta_desc:t.profile_desc.replace("{fish}",fish.trade+" ("+fish.name+")")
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
        '<div class="info-actions"><a class="btn btn-primary" href="'+(shipping?'#order':'#quick')+'">'+esc(shipping?t.freight:t.stock_short)+icon("arrow")+'</a>'+
        '<a class="btn btn-ghost" href="'+(shipping?'#faq':'#fish')+'">'+esc(shipping?t.faq:t.stock_browse)+'</a></div>'+
        (shipping?'<a class="air-ask" data-chat="air" hidden target="_blank" rel="noopener">'+icon("chat")+esc(t.quick_wa)+'</a>'+
          '<button id="air-list" type="button" class="btn btn-ghost" hidden>'+esc(t.air_list)+'</button>':'')+'</div>'+aside+'</div></div></section>';
    }
    const s=p.fish;
    const similar=species.filter(x=>x.group===s.group && x!==s).slice(0,2).map(x=>
      '<button class="sibling" type="button" data-profile="'+x.id+'">'+picture(x.photo,x.trade,"120px",false)+
      '<span dir="ltr"><b>'+esc(x.trade)+'</b><i>'+esc(x.name)+'</i><small>'+esc(x.size)+'</small></span>'+icon("arrow")+'</button>').join("");
    const more=species.filter(x=>featured.includes(x.id) && x!==s).map(x=>link(detail(x.id),x.trade,"species-link")).join("");
    return '<article class="specimen"><div class="wrap">'+crumbs+'<div class="specimen-grid">'+
      '<figure class="specimen-photo">'+picture(s.photo,s.trade+" ("+s.name+")","(max-width:760px) 92vw, 560px",true)+
      '<figcaption><span>'+esc(t.photo_note)+'</span><span>'+icon("ruler")+esc(t.adult_size)+' <bdi>'+s.size+'</bdi></span></figcaption></figure>'+
      '<div class="specimen-text"><p class="eyebrow">'+esc(t["filter_"+s.group])+'</p><h1 dir="ltr">'+esc(s.trade)+'</h1>'+
      '<p class="latin"><i dir="ltr">'+esc(s.name)+'</i>'+
      (aliases[s.id]?'<span>'+esc(t.also)+' <bdi>'+esc(aliases[s.id])+'</bdi></span>':'')+'</p>'+
      '<a class="grade-jump" href="#detail-options">'+esc(t.choose)+icon("arrow")+'</a>'+
      '<p class="specimen-note">'+esc(t["about_"+s.id])+'</p>'+
      '<h2>'+esc(t.sizes)+'</h2><p class="grade-help">'+esc(t.grade_note)+'</p>'+
      '<div class="grade-options" id="detail-options" tabindex="-1" role="group" aria-label="'+esc(t.sizes)+'">'+
      ["s","m","l","mix"].map(k=>'<button type="button" aria-pressed="false">'+esc(t["size_"+k])+'</button>').join("")+'</div>'+
      '<div class="detail-actions"><button class="btn btn-primary" type="button" id="detail-add" disabled>'+esc(t.choose)+'</button>'+
      '<a class="more-link ask-fish" data-chat="fish" hidden target="_blank" rel="noopener">'+icon("chat")+esc(t.quick_wa)+'</a></div>'+
      link("/stock-list/",t.hero_cta,"more-link fish-stock")+'</div></div></div></article>'+
      '<section class="compare"><div class="wrap"><div class="related-head"><h2>'+esc(t.compare)+'</h2>'+
      link("/stock-list/#fish",t.all_catalog,"more-link full-list")+'</div><div class="siblings">'+similar+'</div>'+
      '<div class="other-links"><strong>'+esc(t.more_species)+'</strong>'+more+link("/shipping/",t.shipping_link)+'</div></div></section>';
  }
  return {groups, routes, highlights, anchor, url, href, page, render, detail, matches, searchName};
})();
