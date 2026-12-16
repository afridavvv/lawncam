// Run after updating assets/photos: node tools/webp.js (libwebp cwebp CLI).
// Keep original files with their licence information for JPEG fallback.
const {execFileSync}=require("node:child_process");
const fs=require("node:fs");
const path=require("node:path");
const dir=path.join(__dirname,"../assets/photos");
const out=path.join(dir,"webp");
fs.mkdirSync(out,{recursive:true});
global.window={};
require(path.join(dir,"manifest.js"));
function jpegWidth(file) {
  const data=fs.readFileSync(file);
  for(let i=2; i+9<data.length && data[i]===0xff; i+=2+data.readUInt16BE(i+2)) {
    if([0xc0,0xc1,0xc2].includes(data[i+1])) return data.readUInt16BE(i+7);
  }
  throw Error("Cannot read JPEG width: "+file);
}
const variants={};
for(const [source,info] of Object.entries(window.LAWNCAM_LOCAL_PHOTOS)){
  if(source.startsWith("Frankfurt_Zoo")) continue; // historic share image only
  const file=path.basename(info.src);
  const original=jpegWidth(path.join(dir,file));
  const widths=[...new Set([400,640,900].map(w=>Math.min(w,original)))];
  variants[source]=widths.map(width=>{
    const dest=path.parse(file).name+"-"+width+".webp";
    execFileSync("cwebp",["-quiet","-q",width===900?"83":"79","-m","6","-resize",String(width),"0",path.join(dir,file),"-o",path.join(out,dest)]);
    if (fs.statSync(path.join(out,dest)).size === 0) throw Error(dest);
    return [width,"/assets/photos/webp/"+dest];
  });
}
fs.writeFileSync(path.join(dir,'variants.js'),'window.LAWNCAM_VARIANTS = '+JSON.stringify(variants,null,2)+';\n');
