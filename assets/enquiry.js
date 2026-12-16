// Coordinate identical submissions between tabs of this origin. Contact data and
// message bodies stay in the tab. Shared records contain a digest and receipt
// metadata only. This is a browser guard, not a substitute for inbox deduplication.
window.createEnquiryGate = function (storageWarning) {
  const prefix = "lawncam_send_v1_";
  const memory = new Map();
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const inFlight = 30000;
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch (_) { storageWarning(); return memory.get(key); }
  }
  function write(key, record) {
    memory.set(key, record);
    try { localStorage.setItem(key, JSON.stringify(record)); }
    catch (_) { storageWarning(); }
  }
  function clean(clear = false) {
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue;
        const r = read(key);
        if (!r || r.until <= Date.now() || (clear && r.status !== "waiting")) {
          localStorage.removeItem(key);
          memory.delete(key);
        }
      }
    } catch (_) { storageWarning(); }
    if (clear) memory.clear();
  }
  function atomic(key, action) {
    if (!navigator.locks?.request) return action();
    let ran = false;
    return navigator.locks.request(key, () => { ran = true; return action(); })
      .catch(error => { if (ran) throw error; return action(); });
  }
  async function fingerprint(data) {
    if (!window.crypto?.subtle) return null;
    const [contact, items] = JSON.parse(data.key);
    contact.email = contact.email.toLowerCase();
    // A newly created list after a successful enquiry is a new intent.
    const versions = (data.rows || []).map(row => [row.uid, row.rev]);
    const bytes = new TextEncoder().encode(JSON.stringify([contact, items, versions]));
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return prefix + Array.from(new Uint8Array(digest), n=>n.toString(16).padStart(2,"0")).join("");
  }
  async function run(data, retry, send, follow) {
    const key = await fingerprint(data);
    if (!key) { storageWarning(); return send(); }
    clean();
    const claim = await atomic(key, () => {
      const old = read(key);
      if (old && old.until > Date.now()) {
        if (old.status !== "failed" || !retry || old.ref !== data.ref) return { owner:false, record:old };
      }
      const record = { ref:data.ref, lang:data.lang, status:"waiting", until:Date.now()+inFlight };
      write(key, record);
      return { owner:true, record };
    });
    if (!claim.owner) {
      let record = claim.record;
      follow(record);
      const end = record.until;
      while (record?.status === "waiting" && Date.now() < end) {
        await pause(150);
        record = read(key);
      }
      return !!record && record.ref === claim.record.ref && record.status === "ok";
    }
    const ok = await send();
    await atomic(key, () => {
      if (read(key)?.ref === data.ref) {
        write(key, {ref:data.ref, lang:data.lang, status:ok?"ok":"failed",
          until:Date.now()+(ok?60000:1800000)});
      }
    });
    return ok;
  }
  clean();
  // Observe the result of a retry from another tab without claiming a send.
  async function confirmed(data) {
    const key = await fingerprint(data);
    const r = key && read(key);
    return !!r && r.status === "ok" && r.ref === data.ref && r.until > Date.now();
  }
  function watch(check) {
    window.addEventListener("storage", event => {
      if (event.key?.startsWith(prefix) && event.newValue) check();
    });
    window.addEventListener("focus", check);
  }
  return {run, confirmed, watch, clear:()=>clean(true)};
};
