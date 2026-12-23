// Builds the published site into a folder: one pre-rendered page per route and language
// (English at /, others at /zh/, /fr/ ...), plus sitemap.xml and robots.txt, so search engines
// can index every language. Usage: node tools/build.js _site
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const hash = require("node:crypto").createHash("sha256");
for (const file of ["index.html","assets/style.css","assets/app.js","assets/pages.js","assets/i18n.js","assets/enquiry.js","assets/quote-store.js","assets/species.js","tools/build.js"]) {
  hash.update(fs.readFileSync(path.join(ROOT,file)));
}
const revision = hash.digest("hex").slice(0,12);
const OUT = path.resolve(process.argv[2] || "_site");
const SITE = "https://www.lawncammw.com";

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ["config.js", "assets/i18n.js", "assets/species.js", "assets/photos/manifest.js", "assets/photos/variants.js", "assets/pages.js"]) {
  const p = path.join(ROOT, f);
  if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, "utf8"), ctx);
}
const { LAWNCAM_I18N: I18N, LAWNCAM_LANGS: LANGS, LAWNCAM_SPECIES: SPECIES, LAWNCAM_CONFIG: CFG } = ctx.window;
const LOCAL = ctx.window.LAWNCAM_LOCAL_PHOTOS || {};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LOCALE = { en: "en_US", zh: "zh_CN", fr: "fr_FR", pt: "pt_PT", es: "es_ES", de: "de_DE", ru: "ru_RU", ar: "ar_AR" };
const pages = ctx.window.LAWNCAM_PAGES;
const photo = (file, width) => (LOCAL[file] ? LOCAL[file].src : ctx.window.commonsImg(file, width));
const absolute = (src) => (src.startsWith("/") ? SITE + src : src);

function seoHead(code, t, route) {
  const urlFor = (lang) => SITE + pages.url(lang,route);
  const alts = LANGS.map((l) => `  <link rel="alternate" hreflang="${l.code}" href="${urlFor(l.code)}">`);
  alts.push(`  <link rel="alternate" hreflang="x-default" href="${urlFor("en")}">`);
  const org = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "LAWNCAM",
    url: SITE + "/",
    logo: SITE + "/assets/logo.jpg",
    description: I18N.en.meta_desc,
    address: { "@type": "PostalAddress", addressLocality: "Salima", addressCountry: "MW" },
    areaServed: "Worldwide",
    knowsAbout: ["Lake Malawi cichlids", "African cichlids", "Ornamental fish export", "Mbuna", "Aulonocara peacock cichlids"],
  };
  if (CFG.email && !/example\.com$/.test(CFG.email)) org.email = CFG.email;
  // phone / WhatsApp from config.js, when set, so search engines can show a number
  const wa = String(CFG.whatsapp || "").replace(/\D/g, "");
  const tel = CFG.phone ? CFG.phone.replace(/[^\d+]/g, "") : wa ? "+" + wa : "";
  if (tel) {
    org.telephone = tel;
    org.contactPoint = { "@type": "ContactPoint", contactType: "sales", telephone: tel };
    if (org.email) org.contactPoint.email = org.email;
  }
  const crumbs = [{name:"LAWNCAM",item:SITE+pages.url(code,"/")}];
  if (t.fish) crumbs.push({name:t.eb_fish, item:SITE+pages.url(code,"/stock-list/")});
  if (t.label) crumbs.push({name:t.label, item:urlFor(code)});
  const subject = SPECIES.find(fish=>fish.photo===t.image);
  const cover=route==="/" ? "home" : route==="/stock-list/" ? "stock" : "";
  const leadingPhoto=ctx.window.LAWNCAM_VARIANTS?.[t.image];
  const sizes=route==="/" ? "(max-width:760px) 100vw, 77vw" : "(max-width:760px) 100vw, 50vw";
  const socialImage=cover ? SITE+"/assets/photos/share/"+cover+"-"+code+".jpg" : absolute(photo(t.image,1600));
  const alt=cover==="home" ? t.hero_title+" · Demasoni" : cover==="stock" ? t.stock_title+" · Deep Water Hap" : subject ? (pages.page(pages.detail(subject.id),I18N[code]).label+" ("+subject.name+")") : t.shipping_title;
  const webPage = {"@context":"https://schema.org","@type":"WebPage",url:urlFor(code),
    name:t.title,description:t.meta_desc,inLanguage:code,
    isPartOf:{"@type":"WebSite","@id":SITE+"/#website",url:SITE+"/",name:"LAWNCAM"}};
  const breadcrumb = {"@context":"https://schema.org","@type":"BreadcrumbList",
    itemListElement:crumbs.map((crumb,i)=>({"@type":"ListItem", position:i+1, ...crumb}))};
  return [
    `  <link rel="canonical" href="${urlFor(code)}">`,
    ...alts,
    ...(cover && leadingPhoto ? [
      '  <link rel="preload" as="image" type="image/webp" fetchpriority="high" imagesizes="'+sizes+'" imagesrcset="'+
        leadingPhoto.map(([width,src])=>src+" "+width+"w").join(", ")+'">'
    ] : []),
    `  <meta property="og:type" content="website">`,
    `  <meta property="og:site_name" content="LAWNCAM">`,
    `  <meta property="og:title" content="${esc(t.title)}">`,
    `  <meta property="og:description" content="${esc(t.meta_desc)}">`,
    `  <meta property="og:url" content="${urlFor(code)}">`,
    `  <meta property="og:image" content="${esc(socialImage)}">`,
    ...(cover ? ['  <meta property="og:image:width" content="1200">','  <meta property="og:image:height" content="630">'] : []),
    `  <meta name="twitter:image" content="${esc(socialImage)}">`,
    `  <meta property="og:image:alt" content="${esc(alt)}">`,
    `  <meta name="twitter:card" content="summary_large_image">`,
    `  <meta name="twitter:image:alt" content="${esc(alt)}">`,
    `  <meta property="og:locale" content="${LOCALE[code] || code}">`,
    `  <script type="application/ld+json">${JSON.stringify(org)}</script>`,
    `  <script type="application/ld+json">${JSON.stringify(webPage)}</script>`,
    ...(route==="/" ? [] : [`  <script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>`]),
  ].join("\n");
}

// Tracking script for the analytics service configured in config.js (nothing when all empty).
function analyticsHead() {
  const a = CFG.analytics || {};
  const out = [];
  if (a.umamiWebsiteId) out.push(`  <script defer src="${esc(a.umamiHost || "https://cloud.umami.is")}/script.js" data-website-id="${esc(a.umamiWebsiteId)}"></script>`);
  if (a.ga4MeasurementId) {
    const id = esc(a.ga4MeasurementId);
    out.push(`  <script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>`);
    out.push(`  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","${id}");</script>`);
  }
  if (a.cloudflareToken) out.push(`  <script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${esc(a.cloudflareToken)}"}'></script>`);
  return out.join("\n");
}

const fishCards = (t, code, route) => (route==="/"?pages.highlights():SPECIES).map((s) => ctx.window.fishCardHTML(s, t, false, code)
  // Render responsive native lazy images even if the browser cannot start app.js.
  .replace(/<template>(.*?)<\/template>\s*<noscript>.*?<\/noscript>/g,"$1")).join("\n");

function render(code, route) {
  const t = Object.assign({}, I18N.en, I18N[code]);
  const page = pages.page(route,t);
  Object.assign(t,page);
  const info = LANGS.find((l) => l.code === code);
  let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  html = html.replace('<html lang="en" dir="ltr">', `<html data-route="${route}" lang="${code}" dir="${info.rtl ? "rtl" : "ltr"}">`);
  html = html.replace(/    <(?:section|div) data-views="([^"]+)"[\s\S]*?    <!--end-view-->\n/g,
    (block, views) => views.split(" ").includes(page.type) ? block.replace("    <!--end-view-->\n","") : "");
  html = html.replace('<span id="lang-code" aria-hidden="true"></span>', '<span id="lang-code" aria-hidden="true">'+(code==="zh"?"中文":code.toUpperCase())+'</span>');
  html = html.replace('<div id="landing"></div>', '<div id="landing">'+pages.render(code,route,t)+'</div>');
  html = html.replace(/<a [^>]*>/g, tag => {
    const locale=tag.match(/hreflang="(\w+)"/);
    const target=tag.match(/data-go="([^"]+)"/);
    const anchor=tag.match(/href="(#[\w-]+)"/);
    const dest=locale ? pages.url(locale[1],route) : target ? pages.url(code,target[1])
      : anchor ? pages.anchor(code,page.type,anchor[1]) : null;
    return dest ? tag.replace(/href="[^"]*"/, 'href="'+dest+'"') : tag;
  });
  html = html.replace('/assets/i18n.js','/assets/locales/'+code+'.js');
  html = html.replace(/<img class="(logo-mark|logo-text)"[^>]+>/g, (image,name)=>
    '<picture class="brand-file"><source type="image/webp" srcset="/assets/'+name+'.webp">'+image+'</picture>');
  html = html.replace("  <!--SEO-->", [seoHead(code, t, route), analyticsHead()].filter(Boolean).join("\n"));
  if (code==="zh" || code==="ar") html=html.replace(/  <link rel="preload" href="[^"]*playfair[^"]*".*\n/,"");
  if (route==="/") html=html.replace('data-i18n="filter_all"','data-i18n="short_featured"').replace('id="catalog-title" data-i18n="fish_title"', 'id="catalog-title" data-i18n="featured"');
  if (route==="/stock-list/") html=html.replace('id="catalog-stock" href="/stock-list/"','id="catalog-stock" href="#quick"');
  else html=html.replace('id="catalog-stock" href="/stock-list/"','id="catalog-stock" href="'+pages.url(code,"/stock-list/")+'"');
  html=html.replace('id="catalog-all" href="/stock-list/#fish"', 'id="catalog-all" href="'+pages.url(code,"/stock-list/#fish")+'"');
  // fill text of every data-i18n element (they contain plain text only)
  html = html.replace(/(<(\w+)[^>]*\sdata-i18n="(\w+)"[^>]*>)[^<]*(<\/\2>)/g, (m, open, tag, key, close) => open + esc(t[key] || "") + close);
  // fill translated attributes
  html = html.replace(/<[^>]*data-i18n-attr="([\w-]+):(\w+)"[^>]*>/g, (tagText, attr, key) => {
    const cleaned = tagText.replace(new RegExp(`\\s${attr}="[^"]*"`), "");
    return cleaned.replace(/\s*\/?>$/, (end) => ` ${attr}="${esc(t[key] || "")}"${end}`);
  });
  // photos referenced as data-photo="<Commons file>" get their local (or Commons) URL
  html = html.replace(/<img([^>]*?) data-photo="([^"]+)"(?: data-width="(\d+)")?([^>]*)>/g, (m, before, file, w, rest) => {
    const isHero = before.includes("hero-img");
    const sizes = isHero ? "(max-width:760px) 100vw, 77vw" : "(max-width:760px) 92vw, 540px";
    return `<picture class="${isHero ? "hero-photo" : "about-photo"}">${ctx.window.sourcesFor(file,sizes)}<img${before} data-photo="${file}" src="${esc(photo(file,+w || 900))}"${rest}></picture>`;
  });
  html = html.replaceAll('<a class="backup-address" href="#contact"></a>',
    `<a class="backup-address" href="mailto:${esc(CFG.email)}">${esc(CFG.email)}</a>`);
  if (CFG.email) html = html.replace('<a id="footer-email" dir="ltr" href="#contact"></a>', `<a id="footer-email" dir="ltr" href="mailto:${esc(CFG.email)}">${esc(CFG.email)}</a>`);
  html = html.replace('<span id="footer-address"></span>', `<span id="footer-address">${esc(CFG.address || "")}</span>`);
  const contacts=[
    ["c_email","i-mail",CFG.email,"mailto:"+CFG.email],
    ["c_phone","i-phone",CFG.phone,"tel:"+String(CFG.phone).replace(/\s/g,"")],
    ["c_address","i-pin",CFG.address,""]
  ].filter(([, ,val])=>val).map(([key,icon,val,href])=>{
    const tag=href?"a":"div";
    return `<${tag} class="c-item"${href?' href="'+esc(href)+'"':''}><span class="c-ico"><svg class="ico" aria-hidden="true"><use href="#${icon}"></use></svg></span><span class="c-label">${esc(t[key])}</span><span class="c-val" dir="ltr">${esc(val)}</span></${tag}>`;
  });
  html=html.replace('<div class="contact" id="contact-list"></div>','<div class="contact" id="contact-list">'+contacts.join("")+'</div>');
  html = html.replace('<div class="grid" id="fish-grid"></div>', `<div class="grid" id="fish-grid">\n${fishCards(t,code,route)}\n</div>`);
  html=html.replace(/((?:src|href)="\/assets\/[^"]+\.(?:js|css))"/g, '$1?v='+revision+'"');
  const dir = path.join(OUT, pages.url(code,route));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
}

// Reject a stale output tree before writing anything. Never remove old user files.
const expected=new Set(pages.routes.flatMap(route=>LANGS.map(l=>pages.url(l.code,route))));
function checkExisting(dir) {
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    if (entry.isDirectory()) checkExisting(path.join(dir,entry.name));
    if (entry.isFile() && entry.name==="index.html") {
      const route="/"+path.relative(OUT,dir).split(path.sep).filter(Boolean).map(x=>x+"/").join("");
      if (!expected.has(route)) throw Error("Unexpected old route "+route+". Build into a new empty directory.");
    }
  }
}
if (fs.existsSync(OUT)) checkExisting(OUT);
fs.mkdirSync(OUT, { recursive: true });
fs.copyFileSync(path.join(ROOT, "config.js"), path.join(OUT, "config.js"));
const credits = fs.readFileSync(path.join(ROOT, "credits.html"), "utf8");
fs.writeFileSync(path.join(OUT, "credits.html"), analyticsHead() ? credits.replace("</head>", analyticsHead() + "\n</head>") : credits);
fs.cpSync(path.join(ROOT, "assets"), path.join(OUT, "assets"), {
  recursive: true, filter: p=>!(/ \d+\.(js|css|webp|png|jpg)$/i.test(path.basename(p)))
});

// Serve the native 404 status with absolute site links, even at a deeply nested URL.
const recovery = LANGS.map(({code})=>{
  const t=I18N[code];
  return '<section lang="'+code+'" dir="'+(code==="ar"?"rtl":"ltr")+'"'+(["en","zh"].includes(code)?"":" hidden")+'>'+
    '<h2>'+esc(t.missing)+'</h2><nav><a href="'+pages.url(code,"/stock-list/")+'">'+esc(t.stock_link)+'</a>'+
    '<a href="'+pages.url(code,"/shipping/")+'">'+esc(t.shipping_link)+'</a>'+
    '<a href="'+pages.url(code,"/#contact")+'">'+esc(t.nav_contact)+'</a>'+
    '<a href="'+pages.url(code,"/")+'">'+esc(t.home_link)+'</a></nav></section>';
}).join("");
fs.writeFileSync(path.join(OUT,"404.html"),'<!doctype html><html lang="en"><head><meta charset="utf-8">'+
  '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">'+
  '<title>404 | LAWNCAM</title><style>body{margin:0;background:#fcf8ee;color:#082a3b;font:16px/1.5 system-ui,sans-serif}'+
  'main{max-width:640px;padding:7vh 6vw;margin:auto}img{max-width:74%;width:236px}h1{font-size:5rem;line-height:1;margin:45px 0 15px}'+
  'section{padding:12px 0 26px;border-bottom:1px solid #b3c8c9}a{display:inline-block;padding:12px 14px;color:#075563;font-weight:600}'+
  'a:first-child{color:#082a3b;background:#ffca56;text-decoration:none;border-radius:26px}</style></head><body><main>'+
  '<img alt="LAWNCAM" src="/assets/logo-text.webp"><h1>404</h1>'+recovery+'</main>'+
  '<script>const lang=location.pathname.split("/")[1];const blocks=[...document.querySelectorAll("section")];'+
  'const first=blocks.find(n=>n.lang===lang);if(first){first.hidden=false;blocks[0].before(first)}'+
  '</script></body></html>');
// Keep static pages light. Ship the current language and the small cross-language
// category index. The portable preview still loads the complete dictionary.
const localeDir=path.join(OUT,"assets","locales");
fs.mkdirSync(localeDir,{recursive:true});
for (const {code} of LANGS) {
  const catalog=I18N[code];
  for (const [key,english] of Object.entries(I18N.en)) {
    const vars=s=>(s.match(/\{\w+\}/g)||[]).sort().join(" ");
    if (!catalog[key] || vars(english)!==vars(catalog[key])) throw Error("Missing translation or placeholder: "+code+"/"+key);
  }
  fs.writeFileSync(path.join(localeDir,code+".js"),
    "window.LAWNCAM_LANGS="+JSON.stringify(LANGS)+";\n"+
    "window.LAWNCAM_GROUPS="+JSON.stringify(pages.groups)+";\n"+
    "window.LAWNCAM_I18N="+JSON.stringify({[code]:catalog})+";\n");
}
const entries = [];
for (const route of pages.routes) {
  const localized = code => SITE+pages.url(code,route);
  const links = [...LANGS.map(l=>l.code), "x-default"].map(code =>
    `    <xhtml:link rel="alternate" hreflang="${code}" href="${localized(code==="x-default"?"en":code)}"/>`).join("\n");
  for (const {code} of LANGS) {
    render(code,route);
    entries.push(`  <url>\n    <loc>${localized(code)}</loc>\n${links}\n  </url>`);
  }
}
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(OUT, "sitemap.xml"), sitemap);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
console.log(`built ${entries.length} localized pages into ${OUT}`);
