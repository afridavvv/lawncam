// Optional offline renderer for the committed Open Graph cards. Requires Playwright and Chrome.
const fs = require("node:fs");
const path = require("node:path");
const {chromium}=require("playwright");
global.window={};
require("../assets/i18n.js");
require("../assets/photos/manifest.js");
const assets=path.resolve(__dirname,"../assets");
const output=path.join(assets,"photos/share");
const photos=window.LAWNCAM_LOCAL_PHOTOS;
async function generate(){
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const page=await browser.newPage({viewport:{width:1200,height:630}});
    await page.route("**/*",route=>{
      const url=new URL(route.request().url());
      if (url.origin!=="https://cards.invalid") return route.abort();
      if (url.pathname==="/") return route.fulfill({contentType:"text/html",body:"<!doctype html><title>LAWNCAM</title>"});
      const file=path.resolve(assets,"..","."+url.pathname);
      return file.startsWith(assets+path.sep) ? route.fulfill({path:file}) : route.abort();
    });
    await page.goto("https://cards.invalid/");
    for (const [lang,t] of Object.entries(window.LAWNCAM_I18N)) for(const type of ["home","stock"]){
      const stock=type==="stock";
      const picture=photos[stock?"Placidochromis_electra_Aquarium_fish_stock_photo.jpg":"Pseudotropheus_demasoni.jpg"];
      const title=stock && lang==="zh" ? t.stock_title.replace("批发","<br>批发") : stock?t.stock_title:t.hero_title;
      const card=type+"-"+lang;
      await page.setContent(`<!doctype html><html lang="${lang}"><link rel="stylesheet" href="/assets/fonts/fonts.css">
        <style>
          *{box-sizing:border-box}
          body{display:grid;grid-template-columns:600px 600px;grid-template-rows:630px;background:#fefbf4;margin:0;color:#0a2d44;font-family:"Manrope Variable","IBM Plex Sans Arabic",sans-serif}
          article{min-width:0;padding:60px 42px 48px 56px;display:grid;grid-template-rows:auto 1fr auto}
          header{display:flex;gap:15px;align-items:center}
          h1{font:680 76px/1.13 "Playfair Display Variable","IBM Plex Sans Arabic",sans-serif;letter-spacing:-1px;margin:10px 0;text-wrap:balance}
          h1:lang(zh),h1:lang(ar){line-height:1.32;letter-spacing:0}
          p{color:#046968;font-size:22px;font-weight:700;margin:0 0 20px}
          main{align-self:center;min-width:0}
          footer{display:flex;align-items:center;gap:20px;font-size:26px;color:#14445a;font-weight:750}
          footer:before{content:"";width:72px;border-top:7px solid ${stock?"#0e8983":"#ffbf39"}}
          figure{position:relative;margin:0;height:630px}
          figure img{display:block;width:100%;height:100%;object-fit:cover;object-position:center}
          small{position:absolute;right:0;bottom:0;padding:8px 12px;background:#051822c9;color:white;font-size:15px}
          .stock{background:#0a2d44;color:#fff}
          .stock img{height:494px}
          .stock b{display:block;padding:21px 32px 0;font-size:25px;font-weight:650}
          .stock small{position:static;display:block;background:none;padding:10px 32px;color:#bbdeda;font-size:16px}
        </style>
        <article><header><img width="78" src="/assets/logo-mark.png"><img width="330" src="/assets/logo-text.png"></header>
          <main dir="auto"><p>${t.hero_kicker}</p><h1>${title}</h1></main>
          <footer>www.lawncammw.com</footer></article>
        <figure class="${type}"><img src="${picture.src}">${stock?"<b>Deep Water Hap · <i>Placidochromis electra</i></b>":""}<small>${picture.author} · Wikimedia Commons · ${picture.license}</small></figure></html>`);
      const size=await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.all(Array.from(document.images,i=>i.decode()));
        const h=document.querySelector("h1");
        let size=76;
        while(h.scrollWidth>h.clientWidth+1||h.offsetHeight>295){
          h.style.fontSize=(--size)+"px";
          if(size<34) throw Error(h.textContent);
        }
        if(document.body.scrollHeight>630||document.body.scrollWidth>1200) throw Error(JSON.stringify([document.body.scrollWidth,document.body.scrollHeight,h.offsetHeight,h.innerText]));
        return size;
      });
      await page.screenshot({path:path.join(output,card+".jpg"),quality:90});
      console.log(card,size);
    }
  } finally {await browser.close();}
}
generate().catch(e=>{console.error(e);process.exitCode=1;});
