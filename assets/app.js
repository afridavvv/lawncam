(function () {
  var CFG = window.LAWNCAM_CONFIG || {};
  var I18N = window.LAWNCAM_I18N;
  var LANGS = window.LAWNCAM_LANGS;
  var SPECIES = window.LAWNCAM_SPECIES;
  var lang = "en";
  var cart = [];
  // WhatsApp number from config.js, digits only. Empty means every WhatsApp button stays hidden.
  var WA = String(CFG.whatsapp || "").replace(/\D/g, "");

  function waLink(text) { return "https://wa.me/" + WA + (text ? "?text=" + encodeURIComponent(text) : ""); }
  function mailLink(subject, body) { return "mailto:" + CFG.email + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body); }

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || I18N.en?.[key] || key;
  }
  function $(sel) { return document.querySelector(sel); }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  const sessionFallback={};
  function storageWarning(){
    const warning=$("#storage-note");
    if (warning) warning.hidden=false;
  }
  function tabState(key,value) {
    const k="lawncam_"+key;
    if (value!==undefined) sessionFallback[k]=value;
    try {
      if (value===undefined) return JSON.parse(sessionStorage.getItem(k));
      if (value===null) sessionStorage.removeItem(k);
      else sessionStorage.setItem(k,JSON.stringify(value));
    } catch (_) { storageWarning(); return sessionFallback[k]||null; }
  }
  function currentFish() { return SPECIES.find(s=>pages.detail(s.id)===route); }
  function clearSelections() {
    tabState("grades",null);
    tabState("grade_choices",null);
    if (currentFish()) bindGrades(currentFish().id,$("#detail-options"),$("#detail-add"));
    delete $("#size-options").dataset.grade;
    setWhatsApp();
  }

  // ---------- language ----------
  // Each language is its own pre-rendered page (/ for English, /zh/, /fr/ ...), built by tools/build.js.
  var pages=window.LAWNCAM_PAGES;
  var route=document.documentElement.dataset.route || "/";
  function langPath(code) { return pages.url(code,route); }

  // The portable preview keeps the path in the fragment. Published pages use normal URLs.
  function previewPath() {
    var parts=location.hash.slice(1).split("#"), path=parts[0];
    if (!path.startsWith("/")) return {route:"/",code:pickLang(),id:path};
    var prefix=path.split("/")[1];
    var code=isLang(prefix)?prefix:"en";
    if (isLang(prefix)) path=path.slice(prefix.length+1);
    return {route:pages.routes.includes(path)?path:"/",code:code,id:parts[1]||""};
  }
  function jumpTo(id) {
    var target=id && document.getElementById(id);
    if (target) {
      target.scrollIntoView({behavior:"instant"});
      if (target.hasAttribute("tabindex")) target.focus({preventScroll:true});
    }
    else window.scrollTo({top:0,behavior:"instant"});
  }
  function previewNavigate() {
    var next=previewPath();
    if (route!==next.route || lang!==next.code) {
      if (profile.open) profile.close();
      if (lang!==next.code) { clearReceipt("quote"); clearReceipt("stock"); }
      route=next.route;
      applyLang(next.code);
      resume();
      updateContact();
    }
    jumpTo(next.id);
  }
  function setupPage(code) {
    var T=Object.assign({},I18N.en,I18N[code]);
    var p=pages.page(route,T);
    document.title=p.title;
    $('meta[name="description"]').content=p.meta_desc;
    if (CFG.standalone) {
      document.documentElement.dataset.route=route;
      document.querySelectorAll("[data-views]").forEach(function(section){
        section.hidden=!section.dataset.views.split(" ").includes(p.type);
      });
      $("#landing").innerHTML=pages.render(code,route,T);
      document.querySelectorAll("[data-go]").forEach(function(a){ a.href=pages.href(code,a.dataset.go); });
      document.querySelectorAll("header a:not([data-go]),footer .brand,footer nav:not(.f-langs) a:not([data-go])").forEach(function(a){
        if (!a.dataset.original) a.dataset.original=a.getAttribute("href");
        a.href=pages.anchor(code,p.type,a.dataset.original);
      });
      document.querySelectorAll(".f-langs a").forEach(function(a){a.href=pages.href(a.hreflang,route);});
    }
    const catalog=["home","stock"].includes(p.type)?"#fish":pages.href(code,"/stock-list/#fish");
    for (const id of ["#browse-order","#skip-fish","#receipt-browse"]) $(id).href=catalog;
    updateFreight();
    if ($("#batch-direct")) $("#batch-direct").onclick=()=>openBatch();
    showBatch();
    setWhatsApp();
    if (p.fish) {
      bindGrades(p.fish.id,$("#detail-options"),$("#detail-add"));
      // The popup may describe a second size, distinct from an existing row.
      const url=new URL(location.href);
      const chosen=CFG.standalone ? profileChoice : url.searchParams.get("size");
      profileChoice=null;
      if (sizes.includes(chosen)) {
        $("#detail-options").children[sizes.indexOf(chosen)].click();
        url.searchParams.delete("size");
        history.replaceState(history.state,"",url);
      }
      track("species_page",{species:p.fish.id});
    } else if (p.type!=="home") track(p.type+"_page");
  }

  function isLang(c) { return LANGS.some(function (l) { return l.code === c; }); }

  function pickLang() {
    var q = new URLSearchParams(location.search).get("lang");
    if (CFG.standalone) return isLang(q) ? q : "en";
    var page = document.documentElement.lang;
    if (q && isLang(q) && q !== page) { location.replace(langPath(q) + location.hash); }
    return isLang(page) ? page : "en";
  }

  function applyLang(code) {
    lang = code;
    var info = LANGS.filter(function (l) { return l.code === code; })[0];
    document.documentElement.lang = code;
    document.documentElement.dir = info.rtl ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach(function (n) { n.textContent = t(n.dataset.i18n); });
    document.querySelectorAll("[data-i18n-attr]").forEach(function (n) {
      var p = n.dataset.i18nAttr.split(":");
      n.setAttribute(p[0], t(p[1]));
    });
    $("#lang").value = code;
    $("#lang-code").textContent = code === "zh" ? "中文" : code.toUpperCase();
    if ($("#quick")) {
      $("#quick [data-i18n=quick_title]").textContent=t(route==="/stock-list/"?"stock_email":"quick_title");
      $("#quick [data-i18n=quick_sub]").textContent=t(route==="/stock-list/"?"stock_note":"quick_sub");
    }
    renderFish();
    renderCart();
    renderSpeciesSelect();
    renderContact();
    setupPage(code);
  }

  // ---------- catalogue ----------
  // Keep the product grid light even when the browser prefetches several screens.
  function showThumbnail(figure) {
    figure.classList.add("near");
    var template=figure.querySelector("template");
    if (template) template.replaceWith(template.content);
  }
  var thumbnails = "IntersectionObserver" in window ? new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if (!entry.isIntersecting) return;
      thumbnails.unobserve(entry.target);
      showThumbnail(entry.target);
    });
  },{rootMargin:"420px 0px"}) : null;
  function observeThumbnails() {
    if(thumbnails) thumbnails.disconnect();
    document.querySelectorAll("#fish-grid .fish-media").forEach(function(figure){
      if(thumbnails) thumbnails.observe(figure);
      else showThumbnail(figure);
    });
  }
  var cachedCatalog=tabState("catalog")||{};
  var filter=["mbuna","peacock","hap"].includes(cachedCatalog.filter)?cachedCatalog.filter:"all";
  function setFilter(value) {
    filter=value;
    document.querySelectorAll(".filters button").forEach(function(b){
      var pressed=b.dataset.filter===filter;
      b.classList.toggle("active",pressed);
      b.setAttribute("aria-pressed",String(pressed));
    });
    renderFish();
  }
  function renderFish() {
    var grid=$("#fish-grid");
    if (!grid) return;
    var query=$("#fish-search").value.trim();
    var T=Object.assign({},I18N.en,I18N[lang]);
    var featured=route==="/" && !query && filter==="all";
    var scope=featured?"featured":"all";
    var matches=SPECIES.filter(s=>pages.matches(s,query,T));
    var found=featured?pages.highlights():matches.filter(s=>filter==="all" || s.group===filter);
    var outside=!found.length && matches.length>0;
    $('.filters [data-filter="all"]').textContent=t(route==="/"&&!query?"short_featured":"filter_all");
    $("#catalog-title").textContent=t(featured?"featured":"fish_title");
    $("#match-count").textContent=t("results").replace("{n}",found.length).replace("{total}",SPECIES.length);
    $("#empty-search").hidden=found.length!==0;
    $("#empty-reason").textContent=t(outside?"other_group":"nothing").replace("{n}",matches.length);
    $("#across-groups").hidden=!outside;
    $("#ask-other").hidden=outside || !query || !!found.length;
    linePreview(query,found);
    $("#size-match").hidden=!found.length || pages.searchName(query)===query;
    $("#reset-search").textContent=t(route==="/"?"restore_featured":"reset_search");
    $("#reset-search").hidden=!query && filter==="all";
    $("#catalog-all").hidden=route!=="/";
    $("#catalog-all").href=pages.href(lang,"/stock-list/#fish");
    $("#catalog-stock").href=route==="/stock-list/"?"#quick":pages.href(lang,"/stock-list/");
    if (grid.dataset.group!==filter || grid.dataset.lang!==lang || grid.dataset.query!==query || grid.dataset.scope!==scope) {
      Object.assign(grid.dataset,{group:filter,lang:lang,query:query,scope:scope});
      grid.innerHTML=found.map(s=>fishCardHTML(s,T,cart.some(c=>c.id===s.id),lang)).join("");
      observeThumbnails();
    }
    grid.querySelectorAll("[data-add]").forEach(function(btn){
      var yes=cart.some(c=>c.id===btn.dataset.add);
      var s=SPECIES.find(x=>x.id===btn.dataset.add);
      btn.classList.toggle("done",yes);
      btn.textContent=t(yes?"added":"add_to_order");
      btn.setAttribute("aria-label",btn.textContent+" · "+s.trade);
    });
  }
  function linePreview(query,found) {
    const parsed=pages.purchaseLine(query);
    const eligible=parsed.structured && found.length>0;
    $("#purchase").hidden=!eligible;
    $("#line-open").onclick=null;
    if (!eligible) return;
    const exact=pages.exactSpecies(parsed.name);
    $("#line-species").textContent=exact?.trade || parsed.name;
    $("#line-summary").textContent=[numericText(parsed.length),parsed.qty && t("col_qty")+" · "+parsed.qty].filter(Boolean).join("  /  ");
    $("#line-open").onclick=()=>parsed.columns ? openBatch(query) : reviewLine(query,exact);
  }
  // A pasted batch lives in this tab only. Only the head line can be committed.
  let batch=tabState("batch");
  // Raw lines stay out of shared cart storage, analytics and outgoing messages.
  let sources=new WeakMap();
  function queueStatus(){
    return t("queue_status").replace("{a}",batch.added).replace("{s}",batch.skipped).replace("{n}",batch.lines.length);
  }
  function showBatch(){
    $("#queue-card").hidden=!batch;
    $("#queue-status").textContent=batch ? queueStatus() : "";
    for (const button of [$("#batch-open"),$("#batch-direct")]) if (button)
      button.textContent=batch ? t("queue_resume")+" · "+batch.lines.length : t("batch_open");
  }
  function saveBatch(value){
    batch=value;
    tabState("batch",batch);
    $("#batch-text").value="";
    showBatch();
  }
  function forgetBatch(){
    sources=new WeakMap();
    $("#review-body").replaceChildren();
    saveBatch(null);
    inspectColumns();
    for (const sel of document.querySelectorAll("#columns select")) sel.replaceChildren();
    $("#map-total").textContent="";
  }
  function dropBatch(){
    if (batch && !window.confirm(queueStatus()+"\n"+t("queue_drop")+"?")) return false;
    if (batch) track("batch_discard");
    saveBatch(null);
    return true;
  }
  function pendingReview(rows,proceed,manual=false){
    if (!batch && !(manual && staged)) return proceed();
    const sheet=$("#partial");
    $("#partial-status").textContent=[batch && queueStatus(),manual && staged && t("pending_item")].filter(Boolean).join("\n");
    $("#partial-resume").onclick=()=>{
      sheet.close();
      if (batch) resumeBatch();
      else {$("#pending-action").hidden=false;$("#resolve-add").focus();}
    };
    $("#partial-use").textContent=t("partial_use")+" · "+summaryFor(rows);
    const copy=JSON.stringify(rows);
    $("#partial-use").onclick=()=>{
      sheet.close();
      if (sending || quotes.sync() || JSON.stringify(rows)!==copy) return;
      track("batch_partial");
      proceed();
    };
    sheet.onclose=()=>{$("#partial-use").onclick=$("#partial-resume").onclick=null;};
    sheet.showModal();
  }
  function rawLines(){
    return $("#batch-text").value.split(/\r\n?|\n/).filter(line=>line.trim());
  }
  let plan=null;
  function mapping(){
    if (!plan || plan.bad) return null;
    const map={name:+$("#map-name").value,length:+$("#map-length").value,qty:+$("#map-qty").value};
    if (map.name<0 || map.qty<0 || new Set(Object.values(map)).size!==3) return null;
    return pages.columnMap(plan,map,$("#skip-heading").checked);
  }
  function columnPreview(){
    const map=mapping(),lines=rawLines().slice($("#skip-heading").checked?1:0);
    const items=map && lines.map(line=>pages.purchaseLine(line,map));
    const ok=items?.length && items.every(row=>!row.issue);
    const output=$("#map-total");
    output.classList.toggle("attention",!!map && !ok);
    output.textContent=!map ? t("map_hint") : !ok ? t(map.invalidCount?"not_count":"line_units") :
      t("col_qty")+" · "+numericText(items.slice(0,4).map(x=>x.qty).join(" + ")+(items.length>4?" …":"")+" = "+totalCount(items.map(x=>({qty:Number(x.qty)}))));
    if (items?.length) {
      const x=items[0];
      output.append(el("bdi",{dir:"auto"},[x.name,x.length,x.qty && t("col_qty")+" · "+x.qty].filter(Boolean).join(" / ")));
    }
    $("#batch-error").hidden=true;
  }
  function batchWarning(message){
    const error=$("#batch-error");
    error.textContent=message;
    error.hidden=false;
  }
  function inspectColumns(){
    const lines=rawLines(),tooLong=lines.some(line=>line.length>120);
    plan=tooLong ? null : pages.columnPlan(lines);
    $("#columns").hidden=!plan || !!plan.bad;
    $("#batch-error").hidden=true;
    $("#skip-heading").checked=false;
    if (tooLong) return batchWarning(t("batch_error"));
    if (plan?.bad) return batchWarning(t("uneven").replace("{n}",plan.bad));
    if (!plan) return;
    $("#skip-heading").checked=plan.heading;
    const samples=plan.rows.slice(0,2);
    for(const key of ["name","length","qty"]){
      const sel=$("#map-"+key);
      sel.replaceChildren(el("option",{value:-1},key==="length"?"—":t("choose_column")));
      for(let i=0;i<plan.width;i++){
        const text=samples.map(row=>row[i]).filter(Boolean).join(" / ");
        sel.append(el("option",{value:i,dir:"auto"},(i+1)+" · "+text));
      }
    }
    $("#map-name").value="0";
    if (plan.lengthIndex>=0) $("#map-length").value=String(plan.lengthIndex);
    else if (samples.some(row=>row[1] && pages.targetLength(row[1]) && /[^\d.,\s]/u.test(row[1])))
      $("#map-length").value="1";
    columnPreview();
  }
  function openBatch(text) {
    if (sending) return;
    if (batch) {
      if (text===undefined) return resumeBatch();
      if (!dropBatch()) return resumeBatch();
    }
    const sheet=$("#batch"),input=$("#batch-text");
    if (text!==undefined) input.value=text;
    inspectColumns();
    sheet.showModal();
    input.focus();
  }
  function reviewBatch(){
    const map=mapping(), lines=rawLines().slice($("#skip-heading").checked?1:0);
    const error=$("#batch-error");
    if (plan?.bad) {
      batchWarning(t("uneven").replace("{n}",plan.bad));
      $("#batch-text").focus();
      return;
    }
    if (!lines.length || lines.some(line=>line.length>120) || (!$("#columns").hidden && !map)) {
      error.textContent=t(!$("#columns").hidden && !map?"map_hint":"batch_error");
      error.hidden=false;
      error.scrollIntoView({block:"nearest"});
      return;
    }
    saveBatch({lines,map,added:0,skipped:0});
    track("batch_start");
    $("#batch").close();
    resumeBatch();
  }
  function resumeBatch(){
    if (!batch || sending) return;
    let latest=null;
    function advance(added) {
      if (added) {latest=added;batch.added++;}
      else {batch.skipped++;track("batch_skip");}
      delete batch.edit;
      batch.lines.shift();
      if (batch.lines.length) {saveBatch(batch);next();}
      else {
        track(batch.added ? "batch_complete" : "batch_skipped_all");
        saveBatch(null);
        $("#line-review").close();
        if (latest) focusRow(latest);
        else if (cart.length) $("#queue-card").parentElement.scrollIntoView({block:"center"});
        else openBatch();
      }
    }
    function next(){
      const line=batch.lines[0],parsed=pages.purchaseLine(line,batch.map);
      const done=batch.added+batch.skipped;
      reviewLine(line,pages.exactSpecies(parsed.name),{advance,index:done+1,total:done+batch.lines.length,parsed});
    }
    next();
  }
  $("#queue-drop").onclick=()=>dropBatch();
  $("#queue-resume").onclick=resumeBatch;
  $("#batch-text").oninput=inspectColumns;
  $("#columns").onchange=columnPreview;
  $("#batch-start").onclick=reviewBatch;
  $("#batch").addEventListener("close",()=>{plan=null;$("#map-total").replaceChildren();for(const sel of document.querySelectorAll("#columns select")) sel.replaceChildren();});
  function consistent(row){
    return pages.fits(pages.targetLength(row.target||""),row.size);
  }
  function checkSizes(spec,grade){
    for (const option of grade.options) if (option.value) option.disabled=!pages.fits(spec,option.value);
    if (grade.value && !pages.fits(spec,grade.value)) grade.value="";
  }
  function focusLine(field){
    field.focus({preventScroll:true});
    field.scrollIntoView({block:"nearest",behavior:"instant"});
  }
  function fitLine(){
    const sheet=$("#line-review"),view=window.visualViewport;
    if (!sheet.open || !view) return;
    sheet.style.setProperty("--available",view.height+"px");
    sheet.style.setProperty("--offset",view.offsetTop+"px");
    sheet.classList.toggle("compact",view.height<540 || sheet.scrollHeight>view.height);
    const field=document.activeElement;
    if (sheet.contains(field) && field.matches("input,select")) field.scrollIntoView({block:"nearest",behavior:"instant"});
  }
  window.visualViewport?.addEventListener("resize",fitLine);
  function focusRow(row) {
    const field=$("#cart-body").children[cart.indexOf(row)]?.querySelector("input");
    if (!field) return;
    field.focus({preventScroll:true});
    field.scrollIntoView({block:"center"});
  }
  function reviewLine(query,fish,{fromEditor,item,advance,index,total,parsed}={}) {
    if (sending) return;
    const part=item ? {name:item.custom,qty:item.qty||"",size:item.size,length:item.target||""} : parsed || pages.purchaseLine(query);
    if (!item && !fish) fish=pages.exactSpecies(part.name);
    const name=$("#line-name"),qty=$("#line-qty"),grade=$("#line-grade"),target=$("#line-length");
    const sheet=$("#line-review"),error=$("#line-error"),merge=$("#line-merge");
    $("#line-title").textContent=t("line_review");
    if (advance) $("#line-title").append(el("bdi",{dir:"ltr"}," · "+index+" / "+total));
    $("#line-confirm").textContent=t(item?"line_save":"line_confirm");
    $("#line-query").textContent=query.replace(/\t/g,"  |  ");
    const compact=$("#line-context");
    compact.textContent=[advance && index+"/"+total, t("source_line"),part.name||fish?.trade,part.length,part.qty && "× "+part.qty].filter(Boolean).join(" · ");
    compact.title=query;
    const ranged=!!(part.range || (part.length && !part.size));
    $("#line-note").textContent=t(ranged?"line_range":"line_hint");
    $("#line-note").classList.toggle("routine",!ranged);
    name.readOnly=!!(fish||item);
    name.value=fish?fish.trade:part.name;
    const choice=$("#line-match");
    function candidates(){
      const value=name.value.trim();
      const matches=!item && !fish && value && !pages.exactSpecies(value)
        ? SPECIES.filter(s=>pages.matches(s,value,I18N[lang])) : [];
      choice.replaceChildren(el("option",{value:""},t("choose_match")));
      for (const s of matches) choice.append(el("option",{value:s.id},s.trade+" · "+s.name));
      choice.append(el("option",{value:"other"},t("keep_name")));
      choice.required=!!matches.length;
      $("#species-choice").hidden=!choice.required;
    }
    name.oninput=candidates;
    candidates();
    grade.replaceChildren(el("option",{value:"",disabled:""},t("choose")));
    for(const key of sizes) grade.appendChild(el("option",{value:key},t("size_"+key)));
    grade.value=part.size;
    target.value=(part.length||"").replace(/ cm$/,"");
    qty.value=part.qty;
    const restored=advance && batch.edit;
    $("#line-draft").hidden=!restored;
    if (restored) {
      if (!name.readOnly) name.value=restored.name;
      candidates();
      choice.value=restored.choice;
      target.value=restored.length;
      grade.value=restored.grade;
      qty.value=restored.qty;
    }
    $("#line-revert").onclick=restored ? ()=>{
      delete batch.edit;
      tabState("batch",batch);
      reviewLine(query,fish,{advance,index,total,parsed});
    } : null;
    checkSizes(pages.targetLength(target.value),grade);
    $("#line-confirm").hidden=false;
    error.hidden=merge.hidden=true;
    const step=$("#line-skip");
    step.hidden=!advance;
    step.onclick=advance?()=>advance(null):null;
    function warn(text){
      error.textContent=text;
      error.hidden=false;
      if (sheet.open) error.scrollIntoView({block:"nearest"});
    }
    if (part.issue) warn(t(part.price || (advance && batch.map?.invalidCount)?"not_count":!pages.targetLength(target.value)?"length_error":"line_units"));
    if (part.issue || choice.required || part.range) track("line_clarify");
    const reset=()=>{merge.hidden=true;merge.onclick=null;error.hidden=true;$("#line-confirm").hidden=false;};
    function edited(){
      reset();
      if (!advance || !batch || !sheet.open || batch.lines[0]!==query) return;
      batch.edit={name:name.value,choice:choice.value,length:target.value,grade:grade.value,qty:qty.value};
      tabState("batch",batch);
    }
    $("#line-form").oninput=$("#line-form").onchange=edited;
    target.oninput=()=>checkSizes(pages.targetLength(target.value),grade);
    target.onchange=()=>{
      const measured=pages.targetLength(target.value);
      if (measured?.size && grade.value!=="mix") grade.value=measured.size;
    };
    function apply(row,prior,merged=false) {
      if (prior) Object.assign(prior,row);
      else cart.push(row);
      if (fromEditor) {unstage();renderSpeciesSelect();}
      if (!item) {
        const original=merged && sources.get(prior);
        sources.set(prior||row,original ? original+"\n"+query : query);
      }
      saveCart();syncGrade(row.id);renderCart();renderFish();
      if (merged) track("line_merge");
      else if (item || prior) track("line_edit");
      else track("quote_add",{species:row.id});
      track("line_confirmed");
      if (advance) return advance(prior||row);
      sheet.close();
      focusRow(prior||row);
    }
    $("#line-form").onsubmit=function(event){
      event.preventDefault();
      if (sending || !sheet.open) return;
      quotes.sync();
      reset();
      if (item && !cart.includes(item)) return warn(t("sync_note"));
      const raw=name.value.trim(),measured=pages.targetLength(target.value);
      if (!raw || (!item && !fish && pages.purchaseLine(raw).structured)) return warn(t("line_name"));
      if (!quantity(qty)) return warn(t("qty_error"));
      if (!pages.fits(measured,grade.value)) return warn(t("length_error"));
      if (!sizes.includes(grade.value)) return;
      const known=fish || (!item && (pages.exactSpecies(raw) || SPECIES.find(s=>s.id===choice.value)));
      if (!fish && known && !choice.value && !window.confirm(t("same_name").replace("{fish}",known.trade))) return;
      if (known && measured.min>parseFloat(known.size) &&
          !window.confirm(known.trade+" · "+t("adult_size")+" "+known.size+"\n"+t("target")+" · "+measured.length+"\n"+t("verify_length"))) return;
      const row={id:known?.id||"other",custom:known?"":raw,size:grade.value,qty:quantity(qty),target:measured.length};
      const existing=cart.find(c=>c!==item && slot(c,row));
      if (existing) {
        if (!item && !existing.qty && window.confirm(t("fill_partial"))) return apply(row,existing);
        warn(t("line_exists"));
        const sum=existing.qty+row.qty;
        if (!item && existing.qty && isQty(sum)) {
          const rev=existing.rev;
          warn(t("same_target"));
          merge.hidden=false;
          $("#line-confirm").hidden=true;
          merge.textContent=t("line_merge")+" · "+numericText(existing.qty+" + "+row.qty+" = "+sum);
          merge.focus();
          merge.onclick=()=>{
            reset();
            if (quotes.sync() || !cart.includes(existing) || existing.rev!==rev) return warn(t("sync_note"));
            apply({...row,qty:sum},existing,true);
          };
        }
        return;
      }
      const blank=cart.find(c=>same(c,row) && !c.size && !c.qty && !c.target);
      if (!item && !blank) {
        const partial=cart.find(c=>same(c,row)&&(!c.size||!c.qty) && (!c.size||c.size===row.size) &&
          (!c.qty||c.qty===row.qty) && (!c.target||c.target===row.target));
        if (partial) {
          if (window.confirm(t("fill_partial"))) apply(row,partial);
          return;
        }
      }
      apply(row,item||blank);
    };
    sheet.onclose=()=>{
      if (sheet.open) return;
      $("#line-form").oninput=$("#line-form").onchange=$("#line-revert").onclick=null;
      compact.textContent=compact.title="";
      $("#line-form").reset();
      $("#line-form").onsubmit=step.onclick=target.onchange=merge.onclick=name.oninput=target.oninput=null;
      choice.replaceChildren();choice.required=false;
      if (advance && batch) track("batch_pause");
      $("#line-query").textContent="";
    };
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop=0;
    fitLine();
    focusLine(restored ? $("#line-draft") : item ? target : choice.required ? choice : !name.readOnly ? name : !grade.value ? grade : qty);
    track("line_review");
  }
  function rememberFilter(){
    var query=$("#fish-search").value;
    tabState("catalog",query||filter!=="all"?{filter,query}:null);
  }
  if ($("#fish-search")) {
    var searchTimer;
    $("#batch-open").onclick=()=>openBatch();
    $("#line-sample").onclick=()=>{
      $("#fish-search").value=$("#line-sample bdi").textContent;
      setFilter("all");rememberFilter();
      $("#line-open").focus();
    };
    $("#fish-search").addEventListener("paste",event=>{
      const raw=event.clipboardData?.getData("text/plain");
      if (raw && (/[\r\n\t]/.test(raw.trim()) || raw.length>100 || pages.purchaseLine(raw).columns)) {
        event.preventDefault();openBatch(raw);
      }
    });
    if (typeof cachedCatalog.query==="string") $("#fish-search").value=cachedCatalog.query.slice(0,100);
    $("#fish-search").oninput=function(){
      renderFish();
      rememberFilter();
      clearTimeout(searchTimer);
      if (this.value.trim()) searchTimer=setTimeout(function(){
        track("catalog_search",{matches:$("#fish-grid").childElementCount});
      },500);
    };
    $("#reset-search").onclick=function(){
      clearTimeout(searchTimer);
      $("#fish-search").value="";
      setFilter("all"); rememberFilter();
      $("#fish-search").focus();
    };
    $("#ask-other").onclick=function(){
      const query=$("#fish-search").value.trim();
      if (!query || sending) return;
      if (pages.purchaseLine(query).structured) return reviewLine(query,null);
      // Stage, never auto-submit or silently replace an unfinished custom row.
      if (!staged) {
        $("#add-species").value="other";
        $("#add-other").value=query;
        stageItem();
        track("catalog_custom");
      } else if (staged.name!==query) {
        $("#pending-action").hidden=false;
      }
      const input=staged.id==="other"?$("#add-other"):$("#add-species");
      input.focus({preventScroll:true});
      input.scrollIntoView({block:"center"});
    };
    $("#across-groups").onclick=function(){
      setFilter("all"); rememberFilter();
      $("#fish-search").focus();
      track("search_recovered");
    };
  }
  document.addEventListener("click",function(e){
    const all=e.target.closest("#catalog-all,.related-head .full-list");
    if (!all || e.ctrlKey || e.metaKey || e.shiftKey) return;
    tabState("catalog",null);
    if (CFG.standalone && $("#fish-search")) {
      $("#fish-search").value="";
      setFilter("all");
    }
    track("catalog_all");
  });
  $("#fish-grid")?.addEventListener("click", function (e) {
    var b = e.target.closest("[data-add]");
    if (b) {
      var id = b.dataset.add;
      const query=$("#fish-search").value;
      if (pages.purchaseLine(query).structured) {
        reviewLine(query,SPECIES.find(f=>f.id===id));
        return;
      }
      addItem(id);
      if (!b.isConnected) $("[data-add='"+id+"']").focus({preventScroll:true});
    }
  });

  document.querySelectorAll(".filters button").forEach(function (b) {
    b.setAttribute("aria-pressed",String(b.dataset.filter===filter));
    b.classList.toggle("active",b.dataset.filter===filter);
    b.onclick=function(){
      setFilter(b.dataset.filter);
      rememberFilter();
    };
  });

    // ---------- cart ----------
  function speciesLabel(item) {
    if (item.id === "other") return item.custom;
    var s = SPECIES.filter(function (x) { return x.id === item.id; })[0];
    return s ? s.trade + " (" + s.name + ")" : item.id;
  }

  var sizes = ["s", "m", "l", "mix"];
  function keyOf(item) {
    return item.id === "other" ? "other:" + item.custom.trim().toLowerCase() : item.id;
  }
  function same(a, b) { return keyOf(a) === keyOf(b); }
  function slot(a,b) { return same(a,b) && a.size===b.size && (a.target||"")===(b.target||""); }
  // Isolate mixed units and numbers in RTL text, including the plain WhatsApp draft.
  function numericText(text) {
    return text && lang==="ar" ? "\u2066"+text+"\u2069" : text;
  }
  function sizeLabel(row,english=false) {
    const grade=english ? SIZE_EN[row.size]||"-" : t(row.size?"size_"+row.size:"choose");
    return row.target ? grade+" · "+(english?row.target:numericText(row.target)) : grade;
  }
  function quantityLabel(row) {
    const suffix=" × "+(row.qty||"—");
    if (!row.target) return sizeLabel(row)+suffix;
    return t(row.size?"size_"+row.size:"choose")+" · "+numericText(row.target+suffix);
  }
  function isQty(value) { return Number.isSafeInteger(value) && value > 0; }

  function addItem(id, custom, extra) {
    var item = { id: id, custom: custom || "", size: "", qty: null };
    var rows = cart.filter(function (c) { return same(c, item); });
    var pending = rows.find(function (c) { return !c.size; });
    if (rows.length && (!extra || pending || sizes.every(k=>rows.some(c=>c.size===k&&!c.target)))) {
      track("quote_view",{source:"item"});
      var index = cart.indexOf(pending || rows[0]);
      var row = $("#cart-body").children[index];
      row.scrollIntoView({block: "center"});
      row.querySelector(pending ? "select" : "input").focus({preventScroll:true});
      return;
    }
    cart.push(item);
    saveCart();
    renderCart();
    renderFish();
    track("quote_add", {species: id});
    if (extra || id === "other") $("#cart-body").lastElementChild.querySelector("select").focus();
  }

  function totals(){ return summaryFor(cart); }
  function quantity(input) {
    return Number(pages.countValue(input.value)) || null;
  }
  function saveCart() {
    if (!pending.quote && !sending) clearReceipt("quote");
    quotes.save(cart);
    $("#totals").textContent=totals();
    updateRetryLabel();
    updateLocalCopy();
  }
  function updateLocalCopy(){
    updateFreight();
    const btn=$("#copy-list");
    btn.hidden=!cart.length || !cart.every(consistent);
    const box=$("#manual-list");
    box.hidden=true;
    box.value="";
    btn.textContent=t("copy_list");
  }
  $("#copy-list").onclick=async function(){
    if (!cart.every(consistent)) return;
    const text=cart.map(c=>speciesLabel(c)+" | "+sizeLabel(c,true)+" | "+(c.qty||"-")).join("\n");
    try {await navigator.clipboard.writeText(text);this.textContent=t("copied");}
    catch(_){const box=$("#manual-list");box.value=text;box.hidden=false;box.focus();box.select();}
  };
  function renderCart() {
    updateLocalCopy();
    updateRetryLabel();
    refreshGradeAction();
    var body = $("#cart-body");
    $("#cart-empty").textContent=t("cart_empty");
    body.replaceChildren();
    $("#cart-empty").hidden = cart.length > 0;
    $("#cart-table").hidden = $("#totals").hidden = $(".basket").hidden = !cart.length;
    $("#totals").textContent = totals();
    $("#basket-count").textContent = cart.length;
    $(".basket").setAttribute("aria-label",t("cart_title")+" ("+cart.length+")");
    cart.forEach(function (item, i) {
      var tr = el("tr", {"data-uid":item.uid});
      var label = speciesLabel(item);
      var name = el("td", { "data-label": t("col_species") }, label);
      const edit=el("button",{type:"button",class:"row-target","aria-label":t("target")+" · "+label+" · "+sizeLabel(item)},numericText(item.target)||"+ "+t("target"));
      edit.onclick=()=>reviewLine(label,SPECIES.find(s=>s.id===item.id),{item});
      name.append(edit);
      tr.appendChild(name);
      label=(i+1)+" · "+label+" · "+sizeLabel(item);
      var tdSize = el("td", { "data-label": t("col_size") });
      var sel = el("select", { "aria-label": label+" · "+t("col_size"), required:"" });
      sel.appendChild(el("option",{value:"",disabled:""},t("choose")));
      sizes.forEach(function (k) {
        var o = el("option", { value:k }, t("size_"+k));
        o.disabled = cart.some(function (c) { return c!==item && slot(c,{...item,size:k}); });
        if (!consistent({...item,size:k})) o.disabled=true;
        sel.appendChild(o);
      });
      sel.value = item.size;
      if (item.size && !consistent(item)) {
        sel.value="";
        sel.setCustomValidity(t("length_error"));
        tdSize.append(el("span",{class:"change-alert"},t("length_error")));
      }
      sel.onchange = function () {
        item.size = sel.value;
        track("line_edit");
        syncGrade(item.id);
        saveCart();
        renderCart();
        body.children[i].querySelector("input").focus();
      };
      tdSize.appendChild(sel);
      var tdQty = el("td", { "data-label": t("col_qty") });
      var qty = el("input", { type:"text", required:"", inputmode:"numeric", autocomplete:"off",
        value:isQty(item.qty) ? item.qty : "", placeholder:"—", "aria-label":label+" · "+t("col_qty") });
      qty.oninput = function () {
        item.qty = quantity(qty);
        qty.setCustomValidity(item.qty === null ? t("qty_error") : "");
        saveCart();
      };
      qty.onchange=()=>track("line_edit");
      tdQty.appendChild(qty);
      var controls = el("td", {"class":"row-actions"});
      var rm = el("button", { type:"button", "class":"link-remove", "aria-label":t("remove")+" "+label }, t("remove"));
      rm.onclick = function () {
        cart.splice(i,1); syncGrade(item.id); saveCart(); renderCart(); renderFish();
        var next = body.children[Math.min(i, cart.length-1)];
        (next ? next.querySelector("select") : $("#add-species")).focus();
      };
      var rows = cart.filter(function(c) {return same(c,item);});
      if (!sizes.every(k=>rows.some(c=>c.size===k&&!c.target)) && rows[rows.length-1]===item) {
        var more = el("button",{type:"button","class":"add-size","aria-label":t("size_extra")+" · "+label}, "+ "+t("size_extra"));
        more.onclick = function () {
          if (!item.size) { sel.reportValidity(); return; }
          addItem(item.id,item.custom,true);
        };
        controls.appendChild(more);
      }
      controls.appendChild(rm);
      tr.append(tdSize,tdQty,controls);
      body.appendChild(tr);
    });
  }

  // Only explicit edits are pending additions, never the default on a species page.
  var staged=tabState("adding");
  function renderSpeciesSelect() {
    var sel=$("#add-species"), fish=currentFish();
    sel.innerHTML="";
    sel.appendChild(el("option",{value:"",disabled:""},t("pick_species")));
    SPECIES.forEach(function(s){sel.appendChild(el("option",{value:s.id},s.trade+" ("+s.name+")"));});
    sel.appendChild(el("option",{value:"other"},t("other_species")));
    sel.value=staged?staged.id:fish?fish.id:"";
    $("#add-other").value=staged?.name||"";
    $("#add-other").hidden=sel.value!=="other";
    $("#pending-action").hidden=true;
    refreshSelection();
  }
  function refreshSelection() {
    const fish=currentFish(), selected=fish && (tabState("grades")||{})[fish.id];
    const label=$("#selected-grade");
    label.hidden=!fish || $("#add-species").value!==fish.id || !sizes.includes(selected);
    label.textContent=label.hidden?"":fish.trade+" · "+t("size_"+selected);
    $("#add-btn").disabled=!$("#add-species").value;
  }
  function stageItem(){
    const id=$("#add-species").value;
    const name=id==="other"?$("#add-other").value:"";
    staged=id?{id,name}:null;
    tabState("adding",staged);
    updateRetryLabel();
    $("#pending-action").hidden=true;
    $("#add-other").hidden=id!=="other";
    refreshSelection();
  }
  function unstage() {
    staged=null;
    tabState("adding",null);
    updateRetryLabel();
    $("#pending-action").hidden=true;
    $("#add-other").value="";
  }
  $("#add-species").onchange=stageItem;
  $("#add-other").addEventListener("input",stageItem);
  $("#add-other").addEventListener("keydown",function(e){
    if (e.key==="Enter" && !e.isComposing) {e.preventDefault();$("#add-btn").click();}
  });
  $("#discard-add").onclick=function(){unstage();renderSpeciesSelect();$("#submit-btn").focus();};
  $("#resolve-add").onclick=function(){$("#add-btn").click();};
  $("#add-btn").onclick = function () {
    var id=$("#add-species").value;
    if (!id) return;
    const name=id==="other"?$("#add-other").value.trim():"";
    if (id==="other") {
      if (!name) {$("#add-other").focus();return;}
      if (pages.purchaseLine(name).structured) return reviewLine(name,null,{fromEditor:true});
      const catalog=SPECIES.find(s=>[s.trade,s.name,s.trade+" ("+s.name+")"].some(x=>x.toLowerCase()===name.toLowerCase()));
      if (catalog) {
        if (!window.confirm(t("same_name").replace("{fish}",catalog.trade))) {
          $("#add-other").focus();return;
        }
        id=catalog.id;
      }
    }
    unstage();
    renderSpeciesSelect();
    if (currentFish()?.id===id && $("#detail-add") && !$("#detail-add").disabled) {
      $("#detail-add").click();
      return;
    }
    addItem(id,id==="other"?name:"");
    const row=cart.findIndex(c=>same(c,{id,custom:name})&&!c.size);
    if (row>=0) $("#cart-body").children[row].querySelector("select").focus();
  };

  // ---------- submit ----------
  var SIZE_EN = { s: "Small (3 to under 5 cm)", m: "Medium (5 to under 8 cm)", l: "Large (8 cm+)", mix: "Mixed / any" };

  function orderRef() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return "LC-" + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + "-" +
      Array.from(crypto.getRandomValues(new Uint8Array(4)),v=>v.toString(16).padStart(2,"0")).join("").toUpperCase();
  }

  function orderText(ref, f) {
    var lines = [
      "New quote request " + ref,
      "",
      "Company: " + (f.company || "-"),
      "Contact: " + f.name,
      "Email: " + f.email,
      "Phone/WhatsApp: " + (f.phone || "-"),
      "Country: " + f.country,
      "Destination airport or city: " + f.airport,
      "Preferred shipping date: " + (f.date || "-"),
      "Website language: " + lang,
      "",
      "Items:"
    ];
    cart.forEach(function (c, i) {
      lines.push((i + 1) + ". " + speciesLabel(c) + " | " + sizeLabel(c,true) + " | " + c.qty + " pcs");
    });
    lines.push("Total: " + totalCount(cart) + " pcs");
    if (f.mixed) lines.push("Please check mixed-box options.");
    lines.push("", "Notes:", f.notes || "-");
    return lines.join("\n");
  }

  // Sends one message to the site inbox through Web3Forms. Resolves on success, rejects on any failure.
  function sendForm(subject, ref, replyto, text) {
    if (CFG.preview) {
      return CFG.previewSend ? CFG.previewSend() : Promise.resolve();
    }
    var controller = new AbortController();
    var timeout = setTimeout(function(){controller.abort();},15000);
    return fetch("https://api.web3forms.com/submit", {
      method: "POST", signal:controller.signal,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: CFG.web3formsKey,
        subject: subject,
        from_name: "LAWNCAM website",
        replyto: replyto,
        order_ref: ref,
        message: text
      })
    }).then(function (r) { if (!r.ok) throw Error("Delivery unconfirmed"); return r.json(); }).then(function (res) {
      if (!res.success) throw new Error(res.message);
    }).finally(function(){clearTimeout(timeout);});
  }

  function track(name, data) {
    // Only event names, a language and predefined catalogue/guide identifiers.
    data = Object.assign({language:lang,page:route},data);
    if (CFG.preview) {
      var summary=tabState("metrics")||{};
      summary[name]=(summary[name]||0)+1;
      tabState("metrics",summary);
    }
    if (!CFG.preview && /^(stock|quote)_(start|review|submit|retry|success|failed|shared|recovered)$|^(freight_review|catalog_custom|whatsapp_click|buyer_compare|draft_resumed|line_review|line_confirmed|stock_to_quote|quote_add|quote_revised|batch_start|batch_complete|batch_skipped_all|batch_skip|batch_partial|batch_discard|batch_pause|line_edit|line_merge|line_clarify)$/.test(name)) {
      const counts=tabState("funnel")||{};
      counts[name]=(Number(counts[name])||0)+1;
      tabState("funnel",counts);
    }
    document.dispatchEvent(new CustomEvent("lawncam:event",{detail:{name:name,data:data}}));
    if (CFG.preview) return;
    try {
      if (window.umami) window.umami.track(name, data);
      if (window.gtag) window.gtag("event", name, data);
    } catch (e) {}
  }

  // Retry the same enquiry with its original reference, even after a page reload.
  // A different quantity, address or other detail starts a separate request.
  var started={};
  function begin(type){
    if (started[type]) return;
    started[type]=true;
    track(type+"_start");
  }
  var sending = false;
  var pending = {};
  function pendingKey(type) { return "lawncam_pending_" + type; }
  function keepPending(type, value) {
    pending[type] = value;
    try {
      if (value) sessionStorage.setItem(pendingKey(type), JSON.stringify(value));
      else sessionStorage.removeItem(pendingKey(type));
    } catch(e) {}
  }

  function publicRows(rows=cart) {
    // Preserve the keys of pre-upgrade drafts that have no target length.
    return rows.map(({id,custom,size,qty,target})=>({id,custom:custom||"",size,qty,...(target?{target}:{})}));
  }
  function payload(type, fields) {
    var quote = type === "quote";
    var key = JSON.stringify([fields,quote ? publicRows() : []]);
    if (pending[type]?.key===key && (!quote || !differentList(pending[type]))) return pending[type];
    const previous=quote && relatedQuote(fields);
    var ref = orderRef().replace("LC-",quote ? "LC-" : "LQ-");
    var subject = quote ? "LAWNCAM quote request " + ref + " - " + (fields.company || fields.name)
                        : "LAWNCAM stock list request " + ref;
    var text = quote ? orderText(ref, fields) : [
      "Stock list and price request " + ref, "",
      "Email: " + fields.email, "Phone/WhatsApp: " + (fields.phone || "-"),
      "Country: " + fields.country, "Website language: " + lang
    ].join("\n");
    // Only a canonical route, never the search term, query string or referrer.
    if (pages.routes.includes(route)) text+="\n\nWebsite page: "+pages.url(lang,route);
    if (previous) text+="\n\nPrevious request reference: "+previous;
    return {fields:{...fields},rows:quote?cart.map(row=>({...row})):[],lang:lang,
      previous:previous||null, key:key, ref:ref, subject:subject + " ("+fields.country+")", text:text, email:fields.email};
  }

  function channel(type) {
    var quote = type === "quote";
    return {
      form: $(quote ? "#order-form" : "#quick"),
      msg: $(quote ? "#form-msg" : "#quick-msg"),
      button: $(quote ? "#submit-btn" : "#quick-btn"),
      prefix: quote ? "#order-" : "#stock-"
    };
  }
  function clearReceipt(type) {
    var ui = channel(type);
    if (!ui.form) return;
    ui.msg.textContent = "";
    ui.msg.className = "form-msg";
    $(ui.prefix+"after").hidden = true;
    $(ui.prefix+"after textarea").value = "";
    $(ui.prefix+"copy").onclick = null;
    $(ui.prefix+"retry").onclick=null;
    delete $(ui.prefix+"wa").dataset.sample;
    if (type==="stock") {
      $("#reuse-details").hidden=true;
      $("#reuse-details").onclick=null;
    } else {
      $("#past-order").hidden=true;
      updateRetryLabel();
    }
    ["wa","mail"].forEach(function(k){$(ui.prefix+k).removeAttribute("href");});
  }
  function totalCount(rows) {
    if (!rows.every(row=>isQty(row.qty))) return "—";
    const sum=rows.reduce((total,row)=>total+BigInt(row.qty),0n);
    return sum<=Number.MAX_SAFE_INTEGER ? Number(sum) : String(sum);
  }
  function summaryFor(rows) {
    return t("summary").replace("{n}",new Set(rows.map(keyOf)).size)
      .replace("{q}",totalCount(rows));
  }
  function countLabel(key, rows) {
    const count=totalCount(rows);
    return t(key).replace("{q}",count);
  }
  function differentList(data) {
    // Recreating a removed row is a new request even with identical quantities.
    return JSON.stringify(publicRows())!==JSON.stringify(JSON.parse(data.key)[1]) ||
      cart.some((row,i)=>row.uid!==data.rows[i]?.uid);
  }
  // Retrying a frozen request can acknowledge every row without sending the
  // buyer's edited destination, date or notes. Keep those edits tab-local.
  function changedFields(data,fields) {
    return [...new Set([...Object.keys(fields), "mixed"])].filter(k=>fields[k]!==data.fields[k]);
  }
  function revisionFor(data,form) {
    const fields=readDetails(form);
    if (!sameBuyer(data,fields) || !changedFields(data,fields).length) return null;
    return {ref:data.ref,fields,rows:publicRows(cart.length?cart:data.rows)};
  }
  function matchesEdit(edit,fields,rows) {
    return !changedFields(edit,fields).length &&
      JSON.stringify(publicRows(edit.rows))===JSON.stringify(publicRows(rows));
  }
  function finishRevision(data) {
    // Both the main form and the resume action can submit the same edit.
    // Match the submitted snapshot, never whatever the buyer is typing now.
    const items=tabState("revisions")||[];
    const remaining=items.filter(edit=>!(edit.ref===data.previous && matchesEdit(edit,data.fields,data.rows)));
    if (remaining.length!==items.length) tabState("revisions",remaining.length?remaining:null);
    if (tabState("editing")?.ref===data.previous) tabState("editing",null);
  }
  function retainRevision(data,revision) {
    finishRevision(data);
    if (revision && matchesEdit(revision,readDetails($("#order-form")),cart)) {
      // These edits are already live, so do not create a second resumable copy.
      tabState("editing",{ref:revision.ref,fields:revision.fields});
    } else if (revision) saveRevision(revision);
    renderRevisions();
  }
  function saveRevision(edit) {
    if (!edit) return;
    const items=tabState("revisions")||[];
    tabState("revisions",[edit,...items.filter(v=>v.ref!==edit.ref)]);
    renderRevisions();
  }
  function renderRevisions() {
    const box=$("#unsent"),items=tabState("revisions")||[];
    // A reload can flush the cart in pagehide before the Web Lock promise
    // settles. Reconcile only after both halves of that exact draft are back.
    const active=tabState("editing");
    if (active && items[0]?.ref===active.ref &&
        matchesEdit(items[0],readDetails($("#order-form")),cart)) {
      items.shift();
      tabState("revisions",items.length?items:null);
    }
    box.hidden=!items.length;
    const edit=items[0],status=$("#unsent-status"),summary=$("#unsent-summary");
    status.textContent=summary.textContent="";
    $("#drop-draft").onclick=$("#resume-draft").onclick=null;
    if (!edit) return;
    status.textContent=t("edit_saved").replace("{ref}",edit.ref);
    summary.textContent=[summaryFor(edit.rows),edit.fields.airport,edit.fields.date].filter(Boolean).join(" · ");
    function remove() {
      tabState("revisions",items.length>1?items.slice(1):null);
      renderRevisions();
    }
    $("#drop-draft").onclick=function(){
      if (window.confirm(t("edit_discard")+"?")) remove();
    };
    $("#resume-draft").onclick=async function(){
      await quotes.idle();quotes.sync();
      if (sending || (tabState("revisions")||[])[0]?.ref!==edit.ref) return;
      const form=$("#order-form"),fields=readDetails(form);
      const differs=Object.keys(fields).some(k=>fields[k] && fields[k]!==edit.fields[k]);
      const conflict=cart.some(c=>!edit.rows.some(r=>slot(c,r) && c.qty===r.qty));
      if (conflict || differs || pending.quote || staged) {
        status.textContent=t("edit_conflict");
        return;
      }
      for (const row of edit.rows) {
        if (!cart.some(c=>slot(c,row))) cart.push({...row});
      }
      for (const [k,v] of Object.entries(edit.fields)) {
        if (k==="mixed") form.elements.mixed.checked=!!v;
        else form.elements[k].value=v;
      }
      tabState("shipment_owners",null);
      rememberShipment(form);
      draft(form,"save");checkDate();validateText(form);
      tabState("editing",{ref:edit.ref,fields:edit.fields});
      clearReceipt("quote");saveCart();
      await quotes.idle();
      renderRevisions();renderCart();renderFish();
      track("draft_resumed");jumpTo("order-form");
    };
  }
  function relatedQuote(fields) {
    const prior=pending.quote||tabState("editing");
    if (sameBuyer(prior,fields)) return prior.ref;
    // Include drafts saved by the previous release.
    return (tabState("revisions")||[]).find(edit=>matchesEdit(edit,fields,cart))?.ref||null;
  }
  function sameBuyer(data,fields) {
    return !!data?.fields && ["name","email","company","phone"].every(k=>data.fields[k]===fields[k]);
  }
  function todayInMalawi(){
    return new Intl.DateTimeFormat("sv-SE",{timeZone:"Africa/Blantyre"}).format(new Date());
  }
  function expired(data) {
    return !!data?.fields?.date && data.fields.date<todayInMalawi();
  }
  function checkOriginal(original) {
    const past=expired(original);
    $("#date-block").hidden=!past;
    $("#confirm").disabled=past;
    return !past;
  }
  function updateRetryLabel() {
    const completed=!cart.length && !staged && !batch && $("#form-msg").classList.contains("ok");
    $("#receipt-browse").hidden=!completed;
    $("#submit-btn").hidden=completed;
    const prev=pending.quote;
    const visible=prev && !$("#order-after").hidden;
    const changedRows=visible && differentList(prev);
    const changed=changedRows || (visible && JSON.stringify(prev.fields)!==JSON.stringify(readDetails($("#order-form"))));
    if (!sending) $("#submit-btn").textContent=changed && cart.length?countLabel("new_list",cart):t("review");
    $("#retry-diff").hidden=!changed;
    if (changed) $("#retry-diff").textContent=t(changedRows?"changed_list":"draft_change").replace("{ref}",prev.ref);
    const past=visible && expired(prev);
    $("#past-order").hidden=!past;
    if (visible) {
      const invalid=!prev.rows.every(consistent);
      $("#order-retry").hidden=invalid;
      if (invalid) {
        $("#retry-diff").hidden=false;
        $("#retry-diff").textContent=t("length_error");
        for(const id of ["wa","mail","copy","hint"]) $("#order-"+id).hidden=true;
        $("#order-after textarea").hidden=true;
        return;
      }
      $("#order-wa").hidden=!!past || !WA;
      $("#order-mail").hidden=!!past;
      $("#order-copy").hidden=!!past;
      $("#order-hint").hidden=!!past;
      if (past) {
        $("#order-retry").textContent=t("original_title").replace("{ref}",prev.ref);
        $("#order-after textarea").hidden=true;
      }
    }
  }
  const receiptTimers={};
  const receiptLifetime=30*60*1000;
  function forgetReceipt(type) {
    clearTimeout(receiptTimers[type]);
    tabState("last_"+type,null);
  }
  // A reload restores just the reference and count, never the full message.
  function showReceipt(type, data) {
    const key="last_"+type, ui=channel(type);
    const last=data ? {ref:data.ref,at:Date.now(),
      count:totalCount(data.rows)} : tabState(key);
    if (!last) return;
    const remaining=receiptLifetime-(Date.now()-last.at);
    if (!(remaining>0 && remaining<=receiptLifetime) || !/^L[CQ]-\d{6}-[0-9A-F]{8}$/.test(last.ref)) {
      forgetReceipt(type);
      return;
    }
    if (data) tabState(key,last);
    clearTimeout(receiptTimers[type]);
    receiptTimers[type]=setTimeout(function(){
      if (tabState(key)?.at!==last.at) return;
      forgetReceipt(type);
      if (ui.msg?.querySelector("bdi")?.textContent===last.ref) clearReceipt(type);
    },remaining);
    if (!ui.form || (!data && ui.msg.textContent)) return;
    const line=el("span",{class:"receipt-line"});
    const code=el("bdi",{dir:"ltr"},last.ref);
    const copy=el("button",{type:"button"},t("copy_ref"));
    copy.onclick=async function(){
      try {
        await navigator.clipboard.writeText(last.ref);
        copy.textContent=t("copied");
        setTimeout(()=>{copy.textContent=t("copy_ref");},1800);
      } catch (_) {
        const range=document.createRange();
        range.selectNodeContents(code);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
    };
    line.append(code,copy);
    const label=t(type==="quote"?"last_quote":"last_stock").replace("{q}",last.count);
    const info=t(CFG.preview?"preview":type==="quote"?"success":"quick_ok");
    ui.msg.className="form-msg ok";
    ui.msg.replaceChildren(el("span",{class:"receipt-head"},label),el("span",{class:"receipt-info"},info),line);
    if (type==="quote") updateRetryLabel();
  }
  const shipmentKeys=["airport","date","mixed","notes"];
  const identityKeys=["name","email","country","company"];
  function rememberShipment(form,edited) {
    const now=readDetails(form), owners=tabState("shipment_owners")||{};
    for (const key of shipmentKeys) {
      if (!now[key]) {delete owners[key];continue;}
      if (key===edited || !owners[key]) owners[key]={};
      // A contact entered for the first time can complete an unfinished draft.
      for (const k of identityKeys) if (!owners[key][k] && now[k]) owners[key][k]=now[k];
    }
    tabState("shipment_owners",Object.keys(owners).length?owners:null);
  }
  function shippingOptions(now,keys) {
    const box=$("#buyer-shipping");
    box.replaceChildren();
    for (const key of keys) {
      if (!now[key]) continue;
      const label=el("label",{class:"mixed-box"});
      const text=t(key==="mixed"?"mix_boxes":"f_"+key);
      label.append(el("input",{type:"checkbox",value:key}),
        el("span",{dir:"auto"},text+(key==="mixed"?"":" · "+now[key])));
      box.append(label);
    }
    box.hidden=!box.childElementCount;
    return box;
  }
  function applyShipping(form,keys) {
    for (const key of keys) {
      if ($("#buyer-shipping").querySelector('input[value="'+key+'"]:checked')) continue;
      if (key==="mixed") form.elements.mixed.checked=false;
      else form.elements[key].value="";
    }
    tabState("shipment_owners",null);
    rememberShipment(form);
    checkDate();
  }
  // A buyer can also replace details manually, including after a page reload.
  function shipmentReady(proceed) {
    const owners=tabState("shipment_owners");
    if (!owners) return true;
    const form=$("#order-form"),now=readDetails(form);
    const stale=shipmentKeys.filter(key=>now[key] && owners[key] &&
      identityKeys.some(k=>owners[key][k] && owners[key][k]!==now[k]));
    if (!stale.length) return true;
    const sheet=$("#buyer-choice"),box=shippingOptions(now,stale);
    $("#buyer-compare").replaceChildren();
    $("#buyer-warn").textContent=t("verify_shipping");
    $("#buyer-keep").textContent=t("close");
    $("#buyer-use").textContent=t("line_save");
    $("#buyer-keep").onclick=()=>sheet.close();
    $("#buyer-use").onclick=()=>{
      applyShipping(form,stale);
      draft(form,"save");
      validateText(form);
      sheet.close();
      proceed();
    };
    sheet.onclose=()=>{
      if (sheet.open) return;
      box.replaceChildren();
      $("#buyer-use").onclick=$("#buyer-keep").onclick=null;
    };
    sheet.showModal();
    return false;
  }
  function reuseBuyer(data,button) {
    if (sending) return;
    const form=$("#order-form"),now=readDetails(form),next=data.fields;
    const sheet=$("#buyer-choice"),notice=$("#buyer-notice");
    const sameContact=now.email===next.email && now.country===next.country;
    function finish(use) {
      if (sheet.open) sheet.close();
      if (use) {
        forgetBatch();
        $("#buyer-notice").hidden=true;
        // Apply both requested fields together. Do not retain another person's
        // contact details or silently keep an airport from a different shipment.
        const changes={company:"",name:"",phone:"",airport:"",email:next.email,country:next.country};
        for (const [key,val] of Object.entries(changes)) form.elements[key].value=val;
        applyShipping(form,["date","mixed","notes"]);
        tabState("editing",null);
        form.elements.email.dispatchEvent(new Event("input",{bubbles:true}));
        validateText(form);
      }
      notice.textContent=t(use||sameContact?"buyer_used":"buyer_old");
      notice.hidden=false;
      button.hidden=true;
      button.onclick=null;
      track("stock_to_quote");
      jumpTo(cart.length?"order-form":"fish");
      if (cart.length && use) form.elements.name.focus();
    }
    if (sameContact) return finish(false);
    const shipping=shippingOptions(now,["date","mixed","notes"]);
    $("#buyer-warn").textContent=t("buyer_warn")+(batch?" "+queueStatus()+" · "+t("queue_drop"):"");
    $("#buyer-keep").textContent=t("buyer_old");
    $("#buyer-use").textContent=t("buyer_new");
    if (!Object.values(now).some(Boolean)) return finish(true);
    const panel=$("#buyer-compare");
    panel.replaceChildren();
    for(const [label,values] of [["details_title",now],["stock_link",next]]) {
      const block=el("div",{"class":"buyer-group"});
      block.append(el("b",{},t(label)));
      for(const key of ["name","company","email","country","airport","phone"]) {
        if (!values[key] || (values===next && key==="phone")) continue;
        const row=el("div",{"class":"review-row"});
        row.append(el("span",{},t("f_"+key)),el("bdi",{dir:"auto"},values[key]));
        block.append(row);
      }
      panel.append(block);
    }
    $("#buyer-keep").onclick=()=>finish(false);
    $("#buyer-use").onclick=()=>finish(true);
    sheet.onclose=()=>{panel.replaceChildren();shipping.replaceChildren();$("#buyer-use").onclick=$("#buyer-keep").onclick=null;};
    sheet.showModal();
    track("buyer_compare");
  }
  function receipt(type, data, ok) {
    var ui = channel(type), p = ui.prefix;
    if (ok) showReceipt(type,data);
    else {
      ui.msg.textContent=t("delivery")+" · "+data.ref;
      ui.msg.className="form-msg err";
    }
    $(p+"after").hidden = false;
    $(p+"retry").hidden = ok;
    $(p+"retry").textContent=type==="quote" ? countLabel("original",data.rows) : t("retry");
    $(p+"retry").onclick = ok ? null : function () {
      if (sending) return;
      if (type==="quote") pendingReview(data.rows,()=>showReview(data.rows,data.fields,data),true);
      else ui.form.requestSubmit();
    };
    if (type==="quote") {
      $("#order-hint").hidden=false;
      $("#order-copy").hidden=false;
      $("#order-hint").textContent=ok?t("retry_hint"):t("original_hint").replace("{ref}",data.ref);
      updateRetryLabel();
    } else {
      const reuse=$("#reuse-details");
      reuse.hidden=!ok;
      reuse.onclick=ok?()=>reuseBuyer(data,reuse):null;
    }
    $(p+"wa").hidden = ok || !WA;
    $(p+"mail").hidden = ok;
    if (!ok) {
      $(p+"wa").href = CFG.preview ? "#preview" : waLink(data.text);
      $(p+"mail").href = CFG.preview ? "#preview" : mailLink(data.subject,data.text);
      if (CFG.preview) $(p+"wa").dataset.sample=data.text;
    }
    $(p+"copy").textContent = t("copy_request");
    $(p+"copy").onclick = async function () {
      var btn = this;
      track(type+"_copy");
      try {
        await navigator.clipboard.writeText(data.text);
        btn.textContent = t("copied");
        setTimeout(function(){btn.textContent=t("copy_request");},1800);
      } catch(e) {
        var manual = $(p+"after textarea");
        manual.hidden = false;
        manual.value = data.text;
        manual.focus();
        manual.select();
      }
    };
    $(p+"after textarea").hidden = true;
    if (type==="quote") updateRetryLabel();
  }

  const gate=window.createEnquiryGate(storageWarning);
  // A different tab may have successfully retried this exact failed request.
  // Do not acknowledge rows here: only the sender knows which revisions it reviewed.
  async function reconcile(type) {
    const data=pending[type], ui=channel(type);
    if (sending || !data || !ui.form) return;
    if (!await gate.confirmed(data) || sending || pending[type]!==data) return;
    if (type==="quote" && replay===data) {
      if (dialog.open) dialog.close();
      replay=null;
      $("#review-body").replaceChildren();
    }
    const fields=type==="stock"?stockDetails():readDetails(ui.form);
    const unchanged=JSON.stringify(fields)===JSON.stringify(data.fields);
    keepPending(type,null);
    if (type==="quote") retainRevision(data,revisionFor(data,ui.form));
    if (!unchanged) {
      if(type==="quote") {
        clearReceipt(type);
        if (sameBuyer(data,fields)) showReceipt(type,data);
      }
      return;
    }
    clearReceipt(type);
    started[type]=false;
    if (type==="quote") $("#sync-note").hidden=!cart.length;
    if (type==="stock" || (!cart.length && !staged && !batch)) {
      draft(ui.form,"clear");
      ui.form.reset();
    }
    showReceipt(type,data);
  }
  function checkPending() {
    for (const type of ["quote","stock"]) reconcile(type).catch(storageWarning);
  }
  gate.watch(checkPending);
  async function deliver(type, fields, original, reviewedRows) {
    if (sending) return;
    var ui = channel(type), data = original || payload(type,fields);
    var isQuote = type==="quote";
    if (isQuote && !data.rows.every(consistent)) return;
    var retry=!!original || data===pending[type];
    const revisionRef=isQuote && !retry && relatedQuote(fields);
    const revision=isQuote && retry && revisionFor(data,ui.form);
    // An original retry must not remove unchanged siblings from an edited list.
    const keepList=isQuote && retry && cart.length && sameBuyer(data,readDetails(ui.form)) && differentList(data);
    forgetReceipt(type);
    keepPending(type,data);
    draft(ui.form,"save");
    clearReceipt(type);
    if (!CFG.preview && !CFG.web3formsKey) {
      track(type+"_mail_open");
      receipt(type,data,false);
      ui.msg.textContent = t("mail_fallback")+" · "+data.ref;
      location.href = mailLink(data.subject,data.text);
      return;
    }
    sending = true;
    ui.button.textContent = t("sending");
    ui.form.inert = true;
    $("#lang").disabled = true;
    document.querySelectorAll("#quick-btn,#submit-btn,#clear-local").forEach(function(b){b.disabled=true;});
    if (isQuote) document.querySelectorAll("#landing,#fish-grid").forEach(function(n){n.inert=true;});
    var ok=false, shared=false;
    try {
      ok=await gate.run(data, retry, async function(){
        if (retry) track(type+"_retry");
        track(type+"_submit");
        try { await sendForm(data.subject,data.ref,data.email,data.text); return true; }
        catch (_) { return false; }
      },function(record){
        shared=true;
        data.subject=data.subject.replace(data.ref,record.ref);
        data.text=data.text.replace(data.ref,record.ref).replace("Website language: "+data.lang,"Website language: "+record.lang);
        data.ref=record.ref;
        data.lang=record.lang;
        keepPending(type,data);
        ui.msg.textContent=t("waiting").replace("{ref}",record.ref);
        ui.msg.className="form-msg waiting";
        track(type+"_shared");
      });
      if (ok && isQuote && !keepList) await quotes.acknowledge(reviewedRows || data.rows);
    } catch (_) {
      // Leave the saved request available if the outcome is unknown.
    } finally {
      sending = false;
      ui.form.inert = false;
      $("#lang").disabled = false;
      document.querySelectorAll("#landing,#fish-grid").forEach(function(n){n.inert=false;});
      ui.button.textContent = t(isQuote ? "review" : "quick_send");
      document.querySelectorAll("#quick-btn,#submit-btn,#clear-local").forEach(function(b){b.disabled=false;});
    }
    if (ok) {
      keepPending(type,null);
      if (isQuote) $("#buyer-notice").hidden=true;
      started[type]=false;
      if (isQuote) {
        retainRevision(data,revision);
        if (keepList && !revision) tabState("editing",{ref:data.ref,fields:data.fields});
        $("#review-body").replaceChildren();
        $("#sync-note").hidden=!cart.length;
      }
      // If a newer list remains after sending the original, keep the buyer's
      // current draft available for review, without deleting unsent rows.
      if (!isQuote || (!cart.length && !staged && !batch)) {
        draft(ui.form,"clear");
        ui.form.reset();
        if (isQuote) {
          $("#add-other").hidden=true;
          clearSelections();
          renderSpeciesSelect();
        }
      }
      if (isQuote) { renderCart(); renderFish(); }
    }
    receipt(type,data,ok);
    checkPending();
    if (!shared) {
      track(type+(ok?"_success":"_failed"));
      if (ok && retry) track(type+"_recovered");
      if (ok && !retry && isQuote && revisionRef) track("quote_revised");
    }
    ui.msg.scrollIntoView({block:"center"});
  }

  var dateField = $('#order-form [name=date]');
  function checkDate() {
    var today = todayInMalawi();
    dateField.min = today;
    dateField.setCustomValidity(dateField.value && dateField.value < today ? t("date_error") : "");
  }
  dateField.addEventListener("input", checkDate);
  checkDate();

  var dialog = $("#review");
  function refreshDateRules(){
    checkDate();
    if (pending.quote) updateRetryLabel();
    if (dialog.open) checkOriginal(replay);
    if ($("#freight-review").open) renderFreightMessage();
  }
  window.addEventListener("focus",refreshDateRules);
  document.addEventListener("visibilitychange",()=>{if (!document.hidden) refreshDateRules();});
  setInterval(refreshDateRules,60000);
  $("#edit").onclick = function () {
    dialog.close();
    if (expired(replay)) {
      checkDate();
      dateField.focus();
      dateField.scrollIntoView({block:"center"});
    }
  };
  function readDetails(form) {
    var fields = {};
    ["company","name","email","phone","country","airport","date","notes"].forEach(function(k){
      fields[k] = form.elements[k].value.trim();
    });
    if (form.elements.mixed.checked) fields.mixed=true;
    return fields;
  }
  function validateText(form) {
    const email=form.elements.email;
    email.setCustomValidity(email.value && !/^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(email.value)?t("email_check"):"");
    Array.from(form.elements).forEach(function(input){
      if (input.type==="text" && input.required) input.setCustomValidity(input.value.trim() ? "" : t("required"));
    });
  }
  function validateQuote(form) {
    checkDate();
    validateText(form);
    if (!cart.length) {
      $("#form-msg").className = "form-msg err";
      $("#form-msg").textContent = t("need_items");
      $("#cart-empty").textContent = t("need_items");
      $("#add-species").focus();
      return false;
    }
    if (pending.quote) updateRetryLabel();
    cart.forEach(function(item,i) {
      var row = $("#cart-body").children[i];
      var qty = row.querySelector("input");
      item.qty = quantity(qty);
      qty.setCustomValidity(item.qty===null ? t("qty_error") : "");
      var dupe = item.size && cart.slice(0,i).some(function(c){return slot(c,item);});
      row.querySelector("select").setCustomValidity(dupe ? t("duplicate") : item.size && !consistent(item) ? t("length_error") : "");
    });
    saveCart();
    return !form.elements.botcheck.checked && form.reportValidity();
  }
  var replay=null, replayRows=null;
  function showReview(rows,fields,snapshot) {
    if (dialog.open || sending || !rows.every(consistent)) return;
    replay=snapshot || null;
    checkOriginal(replay);
    // If the buyer edited a quantity and put it back, use the row versions
    // visible at review. Preserve edits made while the dialog is open or sending.
    replayRows=snapshot && !differentList(snapshot) ? cart.map(row=>({...row})) : null;
    $("#review-heading").textContent=snapshot?t("original_title").replace("{ref}",snapshot.ref):t("review");
    const box=$("#review-body");
    box.replaceChildren();
    if (snapshot && differentList(snapshot)) box.appendChild(el("p",{class:"sync-note"},t("changed_list").replace("{ref}",snapshot.ref)));
    if (snapshot) {
      const current=readDetails($("#order-form"));
      const changes=changedFields(snapshot,current);
      if (changes.length) {
        const note=el("div",{class:"change-alert"});
        note.append(el("b",{},t("edit_diff")));
        for(const k of changes) {
          const value=v=>k==="mixed"?(v?"✓":"—"):(v||"—");
          const row=el("div",{"class":"review-row"});
          row.append(el("span",{},t(k==="mixed"?"mix_boxes":"f_"+k)),
            el("bdi",{dir:"auto"},value(fields[k])+" → "+value(current[k])));
          note.append(row);
        }
        box.append(note);
      }
    } else if (relatedQuote(fields)) {
      box.appendChild(el("p",{class:"sync-note"},t("prev_ref")+" · "+relatedQuote(fields)));
    }
    rows.forEach(function(c) {
      const row=el("div",{"class":"review-row"});
      row.append(el("b",{dir:"auto"},speciesLabel(c)),el("span",{},quantityLabel(c)));
      box.appendChild(row);
      if (!snapshot) {
        const line=sources.get(c);
        const actions=el("div",{class:"review-check"});
        if (line) actions.append(el("bdi",{dir:"auto"},t("source_line")+" · "+line.replace(/\t/g," | ")));
        const edit=el("button",{type:"button",class:"text-link","aria-label":t("edit")+" · "+speciesLabel(c)},t("edit"));
        edit.onclick=()=>{
          dialog.close();
          if (!quotes.sync() && cart.includes(c)) reviewLine(line||speciesLabel(c),SPECIES.find(x=>x.id===c.id),{item:c});
        };
        actions.append(edit);
        box.append(actions);
      }
    });
    box.appendChild(el("p",{"class":"totals"},summaryFor(rows)));
    Object.keys(fields).forEach(function(k){
      if (!fields[k]) return;
      const row=el("div",{"class":"review-row"});
      if (k==="mixed") row.append(el("span",{},t("mix_boxes")),el("b",{},"✓"));
      else row.append(el("span",{},t("f_"+k)),el("b",{dir:"auto"},fields[k]));
      box.appendChild(row);
    });
    $("#sync-note").hidden=true;
    reviewed=JSON.stringify([rows,fields]);
    dialog.showModal();
    dialog.scrollTop=0;
    track("quote_review",{original:!!snapshot});
  }
  $("#order-form").addEventListener("submit",async function(e){
    e.preventDefault();
    await quotes.idle();
    quotes.sync();
    if (sending || dialog.open || $("#submit-btn").disabled || $("#submit-btn").hidden) return;
    if (staged) {
      $("#pending-action").hidden=false;
      $("#resolve-add").focus();
      track("quote_invalid");
      return;
    }
    if (!pending.quote) clearReceipt("quote");
    if (!validateQuote(this)) {track("quote_invalid");return;}
    if (!shipmentReady(()=>this.requestSubmit())) return;
    begin("quote");
    const fields=readDetails(this);
    const original=pending.quote?.key===JSON.stringify([fields,publicRows()]) &&
      !differentList(pending.quote) ? pending.quote : null;
    pendingReview(cart,()=>showReview(original?original.rows:cart,fields,original));
  });

  $("#confirm").onclick = async function () {
    await quotes.idle();
    quotes.sync();
    if (!dialog.open || sending) return;
    if (!checkOriginal(replay)) return;
    dialog.close();
    if (replay) {
      const original=replay;
      replay=null;
      if (original===pending.quote) deliver("quote",original.fields,original,replayRows);
      return;
    }
    var form = $("#order-form"), fields=readDetails(form);
    if (!validateQuote(form)) return;
    if (reviewed!==JSON.stringify([cart,fields])) {
      $("#sync-note").hidden=false;
      form.requestSubmit();
      return;
    }
    deliver("quote",fields);
  };

  function stockDetails() {
    var fields = $("#quick").elements;
    return {email:fields.email.value.trim(), country:fields.country.value.trim(), phone:fields.phone.value.trim()};
  }
  $("#quick")?.addEventListener("submit", function(e) {
    e.preventDefault();
    var form = e.target;
    if (sending || form.elements.botcheck.checked) return;
    validateText(form);
    if (!form.reportValidity()) {track("stock_invalid");return;}
    begin("stock");
    deliver("stock",stockDetails());
  });

  // Shipping sizes describe a request; they do not imply available inventory.
  var profile = $("#profile"), profileChoice=null;
  $("#profile-link").addEventListener("click",function(){
    if (CFG.standalone) profileChoice=$("#size-options").dataset.grade;
  });
  function showSpecies(id) {
    var species = SPECIES.find(function(s){return s.id===id;});
    if (!species) return;
    var image = $("#profile-image");
    var variants=(window.LAWNCAM_VARIANTS||{})[species.photo];
    var oldSource=image.parentElement.querySelector("source");
    if(oldSource) oldSource.remove();
    if(variants) image.insertAdjacentHTML("beforebegin",sourcesFor(species.photo,"(max-width: 480px) 95vw, 540px"));
    image.src = commonsImg(species.photo,900);
    image.alt = species.trade;
    $("#profile-name").textContent=species.trade;
    $("#profile-sci").textContent=species.name;
    $("#profile-group").textContent=t("filter_"+species.group);
    $("#profile-wa").dataset.species=id;
    $("#profile-length").textContent=t("adult_size")+" · "+species.size;
    var path=pages.detail(id), link=$("#profile-link");
    link.hidden=!path;
    if (path) link.href=pages.href(lang,path);
    else link.removeAttribute("href");
    bindGrades(id,$("#size-options"),$("#profile-add"));
    setWhatsApp();
    profile.showModal();
    profile.scrollTop=0;
    track("species_view",{species:id});
  }
  function bindGrades(id,options,add) {
    var isDetail=options.id==="detail-options";
    if (!isDetail && pages.detail(id)) $("#profile-link").href=pages.href(lang,pages.detail(id));
    const gradesInCart=cart.filter(c=>c.id===id && c.size);
    // A selection for an additional size is independent of the first cart row.
    // Invalidate it when another page changes the sizes, not the quantities.
    const shape=JSON.stringify(gradesInCart.map(row=>[row.uid,row.size]));
    const choices=tabState("grade_choices")||{};
    options.dataset.species=id;
    var selected = "";
    if (!options.children.length) sizes.forEach(function(k){
      options.appendChild(el("button",{type:"button","aria-pressed":"false"},t("size_"+k)));
    });
    delete options.dataset.grade;
    add.disabled = true;
    if (isDetail) Array.from(options.children).forEach(n=>n.setAttribute("aria-pressed","false"));
    add.textContent = t("choose");
    sizes.forEach(function(size,i){
      var button=options.children[i];
      button.setAttribute("aria-pressed","false");
      button.textContent=t("size_"+size);
      button.onclick=()=>selectSize(size,button,true);
    });
    function selectSize(size,button,manual) {
      selected=size;
      if (isDetail) {
        if (manual) {
          choices[id]={size,shape};
          tabState("grade_choices",choices);
        }
        var grades=tabState("grades")||{};
        grades[id]=size;
        tabState("grades",grades);
        if (!staged) {
          $("#add-species").value=id;
          $("#add-other").hidden=true;
        }
        refreshSelection();
      }
      if (!isDetail && !CFG.standalone && pages.detail(id)) {
        $("#profile-link").href=pages.href(lang,pages.detail(id))+"?size="+size;
      }
      options.dataset.grade=size;
      setWhatsApp();
      Array.from(options.children).forEach(function(node){node.setAttribute("aria-pressed",String(node===button));});
      add.textContent=t(cart.some(function(c){return c.id===id && c.size===size;})?"added":"add_to_order");
      add.disabled=false;
    }
    if (isDetail && choices[id] && choices[id].shape!==shape) {
      delete choices[id];
      tabState("grade_choices",choices);
    }
    const last=(tabState("grades")||{})[id];
    const explicit=isDetail && choices[id]?.size;
    const prefer=explicit || (gradesInCart.length===1?gradesInCart[0].size:
      (!gradesInCart.length && isDetail?last:""));
    if (gradesInCart.length>1 && isDetail && !explicit) {
      var history=tabState("grades")||{};
      delete history[id];
      tabState("grades",history);
      refreshSelection();
    }
    const restored=sizes.indexOf(prefer);
    if (restored>=0) selectSize(prefer,options.children[restored],false);
    else setWhatsApp();
    add.onclick=function(){
      if (!selected || sending) return;
      var target=cart.find(function(c){return c.id===id && c.size===selected;});
      if (target) track("quote_view",{source:"size"});
      if (!target) {
        target=cart.find(function(c){return c.id===id && !c.size;});
        if (!target) {
          target={id:id,custom:"",size:selected,qty:null};
          cart.push(target);
          track("quote_add",{species:id});
        }
        target.size=selected;
        if (staged?.id===id) unstage();
        // Assign a stable row ID before binding a new selection to this list.
        saveCart();
        syncGrade(id);
        renderCart();
        renderFish();
      }
      if (profile.open) profile.close();
      refreshGradeAction();
      var field=$("#cart-body").children[cart.indexOf(target)].querySelector("input");
      field.focus({preventScroll:true});
      field.scrollIntoView({block:"center"});
    };
  }
  // Synchronize the grade when the list changes. With several sizes the buyer
  // chooses explicitly before asking about an individual grade.
  function syncGrade(id) {
    if (id==="other") return;
    const grades=tabState("grades")||{};
    const rows=cart.filter(row=>row.id===id && row.size);
    if (rows.length===1) grades[id]=rows[0].size;
    else if (rows.length>1) delete grades[id];
    tabState("grades",grades);
    if (currentFish()?.id===id && $("#detail-options")?.dataset.species===id) {
      bindGrades(id,$("#detail-options"),$("#detail-add"));
      refreshSelection();
    }
    if (profile?.open && $("#size-options").dataset.species===id) {
      bindGrades(id,$("#size-options"),$("#profile-add"));
    }
    setWhatsApp();
  }
  function refreshGradeAction() {
    var active=$('#detail-options button[aria-pressed="true"]');
    if (active) {
      var size=sizes[Array.from(active.parentNode.children).indexOf(active)];
      $("#detail-add").textContent=t(cart.some(c=>c.id===currentFish()?.id && c.size===size)?"added":"add_to_order");
    }
  }
  document.addEventListener("click",function(e){
    var button=e.target.closest("[data-profile]");
    if (button) showSpecies(button.dataset.profile);
  });
  document.querySelectorAll(".dismiss").forEach(function(btn){
    btn.onclick=function(){btn.closest("dialog").close();};
  });
  document.querySelectorAll(".privacy-open").forEach(function(btn){
    btn.onclick=function(){$("#privacy").showModal();};
  });
  $("#clear-local").onclick=function(){
    if (sending || !window.confirm(t("clear")+"?")) return;
    cart=[];
    saveCart();
    renderCart();
    renderFish();
    ["stock","quote"].forEach(function(type){
      forgetReceipt(type);
      var form=channel(type).form;
      if (!form) {
        draft({id:"quick"},"clear");
        keepPending(type,null);
        return;
      }
      form.reset();
      Array.from(form.elements).forEach(function(input){if(input.setCustomValidity) input.setCustomValidity("");});
      draft(form,"clear");
      keepPending(type,null);
      clearReceipt(type);
    });
    $("#add-other").hidden=true;
    $("#review-body").replaceChildren();
    clearSelections();
    unstage();
    gate.clear();
    started={};
    $("#buyer-notice").hidden=true;
    $("#line-query").textContent="";
    $("#line-form").reset();
    forgetBatch();
    tabState("catalog",null);
    if ($("#fish-search")) { $("#fish-search").value=""; setFilter("all"); }
    renderSpeciesSelect();
    $("#sync-note").hidden=true;
    tabState("editing",null);
    tabState("revisions",null);
    renderRevisions();
    tabState("metrics",null);
    tabState("funnel",null);
    $("#privacy").close();
  };
  document.querySelectorAll("[data-scene]").forEach(function(btn){
    btn.onclick=function(){
      document.querySelectorAll("[data-scene]").forEach(function(tab){
        tab.setAttribute("aria-expanded",String(tab===btn));
        tab.nextElementSibling.hidden=tab!==btn;
        $("#scene-"+tab.dataset.scene).hidden=tab!==btn;
      });
      track("handling_view",{scene:btn.dataset.scene});
    };
  });
  document.querySelectorAll(".questions details").forEach(function(node){
    node.ontoggle=function(){if(node.open)track("faq_open",{topic:node.querySelector("summary").dataset.i18n});};
  });

  // ---------- contact ----------
  function updateFreight() {
    const sheet=$("#freight-review");
    if (sheet.open) sheet.close();
    const ready=!!WA && cart.length>0 && cart.every(row=>row.size && isQty(row.qty) && consistent(row));
    const full=$(".shipping-head .info-actions a[href='#order']");
    if (full) {
      full.classList.toggle("btn-primary",!ready);
      full.classList.toggle("btn-ghost",ready);
      full.firstChild.textContent=t(ready?"quote_full":"freight");
    }
    for(const button of [$("#air-list"),$("#contact-freight")]) {
      if (!button) continue;
      button.hidden=!ready;
      button.textContent=ready?t("air_list")+" · "+totals():"";
      button.onclick=function(){
        if (quotes.sync() || sending || button.hidden || sheet.open) return;
        if (!shipmentReady(()=>button.click())) return;
        pendingReview(cart,openFreight,true);
      };
      function openFreight(){
        const form=$("#order-form").elements;
        const airport=$("#air-destination");
        airport.value=form.airport.value.trim();
        $("#air-date").checked=false;
        $("#air-date-choice bdi").textContent=form.date.value;
        renderFreightMessage();
        sheet.showModal();
        if (!airport.value) airport.focus();
        track("freight_review",{destination:!!airport.value});
      };
    }
  }
  function renderFreightMessage(){
    const form=$("#order-form").elements;
    const airport=$("#air-destination").value.trim();
    const date=form.date.value;
    const expired=!!date && date<todayInMalawi();
    const needsChoice=expired && $("#air-date").checked;
    $("#air-expiry").hidden=!needsChoice;
    $("#air-date-choice").hidden=expired || !date;
    const lines=[t("air_intro")];
    if (airport) lines.push(t("f_airport")+" · "+airport);
    if ($("#air-date").checked && date && date>=todayInMalawi()) lines.push(t("f_date")+" · "+date);
    for (const row of cart) lines.push(speciesLabel(row)+(row.target?"\n":" · ")+quantityLabel(row));
    lines.push(summaryFor(cart));
    if (form.mixed.checked) lines.push(t("mix_boxes"));
    const message=lines.join("\n");
    const link=$("#freight-send");
    $("#freight-body").textContent=message;
    $("#air-prompt").hidden=!!airport;
    link.setAttribute("aria-disabled",String(!airport || needsChoice));
    if (!airport || needsChoice) {
      link.removeAttribute("href");
      delete link.dataset.sample;
      return;
    }
    link.href=CFG.preview?"#preview":waLink(message);
    if (CFG.preview) {link.dataset.sample=message;link.removeAttribute("target");}
  }
  $("#air-cancel").onclick=()=>$("#freight-review").close();
  $("#skip-air-date").onclick=function(){
    $("#air-date").checked=false;
    renderFreightMessage();
    $("#freight-send").focus();
  };
  $("#air-destination").oninput=renderFreightMessage;
  $("#air-date").onchange=renderFreightMessage;
  function saveDestination(){
    const field=$("#order-form").elements.airport;
    const value=$("#air-destination").value.trim();
    if (value && field.value!==value) {
      field.value=value;
      field.dispatchEvent(new Event("input",{bubbles:true}));
    }
  }
  $("#freight-send").onclick=function(e){
    if (quotes.sync() || !$("#freight-review").open || !$("#air-destination").value.trim() || sending) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    renderFreightMessage();
    if (!this.hasAttribute("href")) {
      e.preventDefault();
      e.stopPropagation();
      $("#skip-air-date").focus();
      return;
    }
    saveDestination();
  };
  $("#freight-edit").onclick=function(){
    saveDestination();
    $("#freight-review").close();
    jumpTo("order-form");
  };
  $("#freight-review").onclose=function(){
    if (this.open) return;
    $("#freight-body").textContent="";
    $("#air-destination").value="";
    $("#air-date-choice bdi").textContent="";
    $("#freight-send").removeAttribute("href");
    delete $("#freight-send").dataset.sample;
  };
  function setWhatsApp() {
    document.querySelectorAll(".c-whatsapp,#quick-wa,#wa-float,#footer-whatsapp,[data-chat]").forEach(function(link){
      if (link.id!=="wa-float") link.hidden=!WA;
      if (!WA) return;
      var modal=link.id==="profile-wa";
      var fish=modal?SPECIES.find(s=>s.id===link.dataset.species):currentFish();
      var topic=link.id==="quick-wa"?"stock":link.dataset.chat ||
        (fish?"fish":route==="/shipping/"?"air":"stock");
      var grade=$(modal?"#size-options":"#detail-options")?.dataset.grade;
      var text=t("wa_text");
      if (link.classList.contains("c-whatsapp")) {
        link.querySelector(".c-label").textContent=t(fish?"single_wa":topic==="air"?"air_route":"c_whatsapp");
      }
      if (topic==="fish" && fish) {
        text=t("wa_fish").replace("{fish}",fish.trade+" ("+fish.name+")"+(grade?" · "+t("size_"+grade):""));
      } else if (topic==="air" || topic==="issue") text=t("wa_"+topic);
      link.dataset.topic=topic;
      if (CFG.preview) {
        link.dataset.sample=text;
        link.href="#preview";
        link.removeAttribute("target");
      } else link.href=waLink(text);
    });
  }
  function renderContact() {
    var list = $("#contact-list");
    list.innerHTML = "";
    var add = function (key, icon, val, href) {
      if (!val) return;
      var item = el(href ? "a" : "div", { "class": "c-item" });
      if(key==="c_whatsapp") item.classList.add("c-whatsapp");
      if (href) item.setAttribute("href", href);
      item.innerHTML = '<span class="c-ico"><svg class="ico" aria-hidden="true"><use href="#' + icon + '"></use></svg></span>';
      item.appendChild(el("span", { "class": "c-label", "data-i18n": key }, t(key)));
      item.appendChild(el("span", { "class": "c-val", dir: "ltr" }, val));
      list.appendChild(item);
    };
    add("c_email", "i-mail", CFG.email, "mailto:" + CFG.email);
    add("c_phone", "i-phone", CFG.phone, "tel:" + (CFG.phone || "").replace(/\s/g, ""));
    add("c_whatsapp", "i-chat", WA && "+" + WA, waLink(t("wa_text")));
    add("c_address", "i-pin", CFG.address);
    var fe = $("#footer-email");
    if (CFG.email) { fe.textContent = CFG.email; fe.href = "mailto:" + CFG.email; }
    $("#footer-address").textContent = CFG.address || "";

    var fw = $("#footer-whatsapp");
    if (WA) fw.textContent="WhatsApp +" + WA;
    var fp = $("#footer-phone");
    fp.hidden = !CFG.phone;
    if (CFG.phone) { fp.textContent = CFG.phone; fp.href = "tel:" + CFG.phone.replace(/\s/g, ""); }
  }

  // ---------- look and feel ----------
  function fillPhotos() {
    document.querySelectorAll("img[data-photo]").forEach(function (img) {
      if (!img.getAttribute("src")) img.src = commonsImg(img.dataset.photo, +img.dataset.width || 900);
    });
  }

  function watchHeader() {
    var bar = $("#topbar");
    var update = function () { bar.classList.toggle("scrolled", window.scrollY > 30); };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  function reveal() {
    var items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) { items.forEach(function (n) { n.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (n) { io.observe(n); });
  }

  // ---------- init ----------
  var reviewed="";
  function validRow(c) {
    if (!c || !(SPECIES.some(s=>s.id===c.id) ||
        (c.id==="other" && typeof c.custom==="string" && c.custom.trim()))) return false;
    if (c.target && (typeof c.target!=="string" || pages.targetLength(c.target)?.length!==c.target)) return false;
    if (!sizes.includes(c.size)) c.size="";
    if (!isQty(c.qty)) c.qty=null;
    return true;
  }
  function conflict(local,remote) {
    var describe=row=>row ? speciesLabel(row)+" · "+quantityLabel(row) : t("removed");
    return window.confirm(t("conflict").replace("{a}",()=>describe(local)).replace("{b}",()=>describe(remote)));
  }
  function onCartChange(rows) {
    var field=document.activeElement, tr=field?.closest("#cart-body tr");
    var focusId=tr?.dataset.uid;
    var oldIndex=tr ? Array.from(tr.parentNode.children).indexOf(tr) : -1;
    const touched=new Set(cart.concat(rows).map(c=>c.id));
    const old=cart;
    cart=rows;
    for (const id of touched) {
      const grades=list=>list.filter(c=>c.id===id).map(c=>c.size).join("|");
      if (grades(old)!==grades(cart)) syncGrade(id);
    }
    if (dialog.open && !replay) {dialog.close();reviewed="";}
    if (!sending) {
      const completed=!cart.length && $("#form-msg").classList.contains("ok");
      if (!pending.quote && !completed) clearReceipt("quote");
      $("#sync-note").hidden=completed;
    }
    renderCart();
    renderFish();
    if (focusId) {
      var index=rows.findIndex(r=>r.uid===focusId);
      var next=$("#cart-body").children[index<0?oldIndex:index];
      if (next) next.querySelector(field.tagName==="SELECT"?"select":"input").focus({preventScroll:true});
    }
  }
  var quotes=window.createQuoteStore(same,validRow,onCartChange,conflict,storageWarning);
  function loadCart() {cart=quotes.load();}
  loadCart();
  // A page restored from back/forward cache may predate an enquiry on another page.
  window.addEventListener("pageshow",function(e){
    if (!e.persisted || sending) return;
    if (profile.open) profile.close();
    if (dialog.open) dialog.close();
    loadCart();
    staged=tabState("adding");
    batch=tabState("batch");
    if ($("#batch").open) $("#batch").close();
    if ($("#line-review").open) $("#line-review").close();
    if ($("#partial").open) $("#partial").close();
    saveBatch(batch);
    if (currentFish()) syncGrade(currentFish().id);
    pending={};
    ["stock","quote"].forEach(function(type){
      var form=channel(type).form;
      if (!form) return;
      form.reset();
      clearReceipt(type);
      draft(form,"restore");
    });
    $("#add-other").hidden=true;
    renderCart();
    renderFish();
    renderSpeciesSelect();
    resume();
  });
  var langSel = $("#lang");
  LANGS.forEach(function (l) { langSel.appendChild(el("option", { value: l.code }, l.label)); });


  fillPhotos();
  watchHeader();
  reveal();
  $("#year").textContent = new Date().getFullYear();

  var menuBtn = $(".menu-btn");
  function menu(open) {
    document.body.classList.toggle("menu-open",open);
    menuBtn.setAttribute("aria-expanded",String(open));
  }
  menuBtn.onclick = function () {
    var opening = !document.body.classList.contains("menu-open");
    menu(opening);
    if (opening) $(".nav a").focus();
  };
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".menu-btn")) menu(false);
  });
  document.addEventListener("keydown",function(e) {
    if (e.key==="Escape" && document.body.classList.contains("menu-open")) {
      menu(false); menuBtn.focus();
    }
  });
  document.addEventListener("focusin",function(e) {
    if (!e.target.closest(".nav,.menu-btn")) menu(false);
  });
  window.matchMedia("(max-width: 1150px)").addEventListener("change",function(){ menu(false); });

  var portraits = ["lombardoi","eurekared","fryeri","demasoni"].map(function(id){
    return SPECIES.find(function(s){return s.id===id;});
  });
  var current = 0;
  function portrait(step) {
    current = (current+step+portraits.length)%portraits.length;
    var s = portraits[current];
    var photo = $(".hero-img");
    var source = $(".hero-photo source");
    var versions = (window.LAWNCAM_VARIANTS||{})[s.photo];
    if (source) source.srcset=versions ? versions.map(function(x){return x[1]+" "+x[0]+"w";}).join(", ") : "";
    if (photo.dataset.photo!==s.photo || !photo.getAttribute("src")) photo.src = commonsImg(s.photo,900);
    photo.dataset.photo = s.photo;
    photo.alt = s.trade;
    $(".portrait b").textContent = s.trade;
    $(".portrait i").textContent = s.name;
    $("#prev-fish").setAttribute("aria-label",portraits[(current+portraits.length-1)%portraits.length].trade);
    $("#next-fish").setAttribute("aria-label",portraits[(current+1)%portraits.length].trade);
  }
  if ($("#prev-fish")) {
    $("#prev-fish").onclick = function(){ portrait(-1); };
    $("#next-fish").onclick = function(){ portrait(1); };
    portrait(0);
  }

  // Keep the floating contact away from inputs, receipts and the catalogue.
  function updateContact() {
    if (!$("#export") || $("#export").hidden) {$("#wa-float").hidden=true;return;}
    var about = $("#export").getBoundingClientRect();
    var order = $("#faq").getBoundingClientRect();
    $("#wa-float").hidden = !WA || !(about.top < innerHeight-100 && order.top>innerHeight);
  }
  window.addEventListener("scroll",updateContact,{passive:true});
  window.addEventListener("resize",updateContact);

  // Contact fields stay in this tab and survive reloads until cleared or sent.
  function draft(form, mode) {
    if (!form) return;
    if (form.id==="order-form" && mode==="clear") tabState("shipment_owners",null);
    var k = "lawncam_draft_"+form.id;
    try {
      if (mode==="clear") { sessionStorage.removeItem(k); return; }
      var data = JSON.parse(sessionStorage.getItem(k)||"{}");
      if (mode==="save") data = {};
      Array.from(form.elements).forEach(function(input){
        if (!input.name || input.name==="botcheck") return;
        if (input.type==="checkbox") {
          if (mode==="save") data[input.name]=input.checked;
          else input.checked=!!data[input.name];
        } else if (mode==="save") data[input.name] = input.value;
        else if (data[input.name]) input.value = data[input.name];
      });
      if (mode==="save") sessionStorage.setItem(k,JSON.stringify(data));
    } catch(e) { storageWarning(); }
  }
  function switchLanguage(code) {
    if (sending || !isLang(code) || lang===code) return;
    if (CFG.standalone) {
      var toast = $(".preview-toast");
      if (toast) toast.hidden = true;
      clearReceipt("stock"); clearReceipt("quote");
      var id=previewPath().id;
      history.replaceState(null,"",pages.href(code,route)+(id?"#"+id:""));
      applyLang(code);
      resume();
      updateContact();
      return;
    }
    draft($("#order-form"),"save");
    draft($("#quick"),"save");
    var anchor=location.hash;
    var catalog=$("#fish");
    if (catalog && catalog.getBoundingClientRect().top<innerHeight && catalog.getBoundingClientRect().bottom>100 &&
        ($("#fish-search").value || filter!=="all")) anchor="#fish";
    location.href = langPath(code)+anchor;
  }
  langSel.onchange = function(){ switchLanguage(this.value); };
  document.querySelectorAll(".f-langs a").forEach(function (a) {
    a.onclick = function (e) { e.preventDefault(); switchLanguage(a.hreflang); };
  });
  document.addEventListener("click",function(e){
    if (e.target.closest('a[href="#quick"],a[data-go="/stock-list/"],#catalog-stock,.fish-stock')) track("stock_open");
    const link=e.target.closest('a[href="#order"],a[href="#order-form"]');
    if (link) track("quote_view",{source:link.classList.contains("basket")?"basket":link.closest("header")?"header":"page"});
  });

  ["#quick","#order-form"].forEach(function(selector){
    var form = $(selector);
    if (!form) return;
    draft(form,"restore");
    if (form.id==="order-form") rememberShipment(form);
    validateText(form);
    const type=selector==="#quick"?"stock":"quote";
    form.addEventListener("input",function(){ begin(type); });
    form.addEventListener("input",function(e) {
      if(type==="quote") $("#buyer-notice").hidden=true;
      if (e.target.name && e.target.name!=="botcheck") {
        if (type==="quote") rememberShipment(form,e.target.name);
        draft(form,"save");
        if(e.target.type==="email") e.target.setCustomValidity("");
        if (type==="quote" && pending.quote && !sending && sameBuyer(pending.quote,readDetails(form))) {
          if ($("#order-after").hidden) receipt(type,pending.quote,false);
          else updateRetryLabel();
        } else clearReceipt(type);
      }
      if (e.target.name && e.target.required && e.target.type==="text") {
        e.target.setCustomValidity(e.target.value.trim() ? "" : t("required"));
      }
    });
  });
  document.addEventListener("click", function(e) {
    var link=e.target.closest("a[data-topic],#stock-wa,#order-wa");
    if (link && link.hasAttribute("href") && !e.defaultPrevented) track("whatsapp_click",{topic:link.dataset.topic||"retry"});
  });
  // A confirmed change of buyer also expires unreviewed spreadsheet data.
  const buyerEmail=$("#order-form").elements.email;
  let previousEmail="";
  buyerEmail.addEventListener("focus",()=>{previousEmail=buyerEmail.value.trim().toLowerCase();});
  buyerEmail.addEventListener("change",()=>{
    if (!previousEmail || previousEmail===buyerEmail.value.trim().toLowerCase()) return;
    if (batch && !dropBatch()) {
      buyerEmail.value=previousEmail;
      buyerEmail.dispatchEvent(new Event("input",{bubbles:true}));
      return;
    }
    forgetBatch();
  });
  function resume() {
    renderRevisions();
    ["quote","stock"].forEach(function(type){
      var prev=pending[type];
      try { prev=prev||JSON.parse(sessionStorage.getItem(pendingKey(type))); } catch(e) {}
      if (!prev || !prev.ref || !prev.text) {showReceipt(type);return;}
      var ui=channel(type);
      if (!ui.form) return;
      var fields=type==="stock"?stockDetails():readDetails(ui.form);
      if (!prev.key) return;
      let source;
      try {source=JSON.parse(prev.key);} catch(_){return;}
      if (!prev.fields) prev.fields=source[0];
      if (!prev.rows) prev.rows=source[1]||[];
      if (type==="quote") pending.quote=prev;
      if (type==="quote" ? sameBuyer(prev,fields) : JSON.stringify(prev.fields)===JSON.stringify(fields)) {
        pending[type]=prev;
        receipt(type,prev,false);
      }
    });
    checkPending();
  }
  var prebuilt = $("#fish-grid");
  if(prebuilt && prebuilt.children.length) {
    prebuilt.dataset.scope=route==="/"?"featured":"all";
    prebuilt.dataset.query="";
    prebuilt.dataset.lang=document.documentElement.lang;
    prebuilt.dataset.group="all";
    observeThumbnails();
  }
  if (CFG.standalone) {
    var start=previewPath();
    route=start.route;
    window.addEventListener("hashchange",previewNavigate);
    document.addEventListener("click",function(e){
      var a=e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      var href=a.getAttribute("href");
      if (href==="#preview") return;
      if (href.startsWith("#/")) {
        if (href===location.hash) previewNavigate();
        return;
      }
      e.preventDefault();
      history.pushState(null,"",pages.href(lang,route)+href);
      jumpTo(href.slice(1));
    });
    applyLang(start.code);
    if (start.id) document.fonts.ready.then(function(){jumpTo(start.id);});
  } else applyLang(pickLang());
  document.querySelectorAll("form[inert]").forEach(form=>form.inert=false);
  document.documentElement.classList.add("ready","js");
  document.documentElement.classList.remove("boot");
  resume();
  updateContact();
})();
