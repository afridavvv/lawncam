// Keep the original localStorage array readable by older builds. Row versions are
// local only. Never include them, or any address/phone fields, in analytics.
window.createQuoteStore = function (same, valid, onUpdate, resolveConflict, warn = () => {}) {
  const key = "lawncam_cart";
  const clone = rows => rows.map(row => ({...row}));
  const token = () => crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
  const slot = (a,b) => same(a,b) && a.size === b.size && (a.target||"")===(b.target||"");
  const equal = (a,b) => !!a && !!b && slot(a,b) && a.qty===b.qty;
  const unchanged = (a,b) => equal(a,b) && a.rev===b.rev && a.uid===b.uid;
  let shadow=[], base=[], pending=0, tail=Promise.resolve(), memoryOnly=false;

  function read() {
    if (memoryOnly) return clone(shadow);
    let raw;
    try { raw=localStorage.getItem(key); } catch (_) { memoryOnly=true; warn(); return clone(shadow); }
    let rows;
    try { rows=JSON.parse(raw || "[]"); } catch (_) { return []; }
    if (!Array.isArray(rows)) return [];
    return rows.filter(valid).map((row,index) => {
      // Stable slots let two tabs open a pre-upgrade cart without a migration.
      row.uid=row.uid || "legacy-"+index;
      row.rev=row.rev || "legacy";
      return row;
    });
  }
  function write(rows) {
    shadow=clone(rows);
    if (!memoryOnly) {
      try { localStorage.setItem(key,JSON.stringify(rows)); } catch (_) { memoryOnly=true; warn(); }
    }
  }
  function load() {
    base=read();
    return clone(base);
  }
  function sync() {
    if (pending) return false;
    const saved=read();
    if (base.length===saved.length && saved.every((x,i)=>unchanged(x,base[i]))) return false;
    base=saved;
    onUpdate(clone(base));
    return true;
  }
  // A fast Back action can unload the page before a Web Lock is granted.
  // Flush only this tab's remaining changes in order, once, on pagehide.
  const waiting=new Set();
  window.addEventListener("pagehide",()=>{for (const flush of waiting) flush();});
  function enqueue(change) {
    function commit() {
      if (waiting.delete(commit)) change();
    }
    waiting.add(commit);
    pending++;
    // Separate readers cannot safely perform read/modify/write simultaneously.
    // Fall back to an immediate read/merge on origins without Web Locks.
    function job() {
      if (navigator.locks?.request) {
        let started=false;
        return navigator.locks.request(key,()=>{started=true;commit();})
          .catch(error=>{if (started) throw error; commit();});
      }
      commit();
    }
    tail=tail.then(job).finally(()=>{pending--;sync();});
    return tail;
  }
  function save(rows) {
    const before=base;
    for (const row of rows) {
      row.uid=row.uid || token();
      if (!equal(row,before.find(x=>x.uid===row.uid))) row.rev=token();
    }
    const after=clone(rows);
    const edits=after.filter(row=>!before.some(old=>unchanged(row,old)));
    const removed=before.filter(old=>!after.some(row=>row.uid===old.uid));
    if (!edits.length && !removed.length) return tail;
    base=after;
    return enqueue(()=>{
      const latest=read();
      for (const old of removed) {
        const i=latest.findIndex(x=>x.uid===old.uid);
        if (i!==-1 && (unchanged(latest[i],old) || resolveConflict(null,latest[i]))) latest.splice(i,1);
      }
      for (const row of edits) {
        const old=before.find(x=>x.uid===row.uid);
        const i=latest.findIndex(x=>x.uid===row.uid);
        const other=latest.findIndex((x,j)=>j!==i && slot(x,row));
        if (other!==-1) {
          if (!equal(row,latest[other]) && !resolveConflict(row,latest[other])) continue;
          if (i!==-1) latest.splice(i,1);
          latest[latest.findIndex(x=>slot(x,row))]=row;
        } else if (!old || unchanged(old,latest[i]) || equal(row,latest[i]) || resolveConflict(row,latest[i])) {
          if (i===-1) latest.push(row);
          else latest[i]=row;
        }
      }
      write(latest);
    });
  }
  function acknowledge(sent) {
    return enqueue(()=>write(read().filter(row=>!sent.some(old=>unchanged(old,row)))));
  }
  window.addEventListener("storage",e=>{if (!e.key || e.key===key) sync();});
  window.addEventListener("focus",sync);
  document.addEventListener("visibilitychange",()=>{if (!document.hidden) sync();});
  return {load, save, sync, acknowledge, idle:()=>tail};
};
