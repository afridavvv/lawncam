// Exercise independent browser tabs without network, a DOM or real customer data.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../assets/quote-store.js"), "utf8");

async function check(useLocks) {
  const legacy = { id: "demasoni", size: "s", qty: 20 };
  let value = JSON.stringify([legacy]), serial = 0, conflicts = 0;
  const localStorage = { getItem: () => value, setItem: (_, data) => { value = data; } };
  let queue = Promise.resolve();
  const locks = { request: (_, action) => (queue = queue.then(action)) };
  function tab() {
    const events = {};
    const window = { addEventListener: (event, fn) => { events[event] = fn; } };
    vm.runInNewContext(source, {
      window, document: { addEventListener() {} }, localStorage,
      crypto: { randomUUID: () => String(++serial) },
      navigator: useLocks ? { locks } : {}
    });
    const store = window.createQuoteStore((a,b) => a.id === b.id, () => true,
      () => {}, () => { conflicts++; return false; });
    return { store, events, rows: store.load() };
  }
  const a = tab(), b = tab();
  a.rows.push({ id: "fryeri", size: "l", qty: 9 });
  b.rows.push({ id: "demasoni", size: "m", qty: 30 });
  await Promise.all([a.store.save(a.rows), b.store.save(b.rows)]);
  const quantities = () => JSON.parse(value).map(row => row.qty);
  assert.deepEqual(quantities(), [20,9,30]);
  const sent = a.store.load();
  const next = b.store.load();
  next[1].qty = 15;
  next.push({ id: "eurekared", size: "s", qty: 5 });
  await b.store.save(next);
  await a.store.acknowledge(sent);
  assert.deepEqual(quantities(), [15,5]);

  const left = a.store.load(), right = b.store.load();
  left[0].qty = 12;
  right[0].qty = 22;
  await Promise.all([a.store.save(left), b.store.save(right)]);
  assert.equal(conflicts, 1);
  assert.deepEqual(quantities(), [12,5]);
  const last = a.store.load();
  last[0].qty = 21;
  const queued = a.store.save(last);
  a.events.pagehide();
  assert.deepEqual(quantities(), [21,5]);
  await queued;
  const deleting = a.store.load();
  const adding = b.store.load();
  deleting.shift();
  adding.push({ id:"demasoni", size:"l", qty:42 });
  await Promise.all([b.store.save(adding), a.store.save(deleting)]);
  assert.deepEqual(quantities(), [5,42]);
  const lengths=a.store.load();
  lengths.push({id:"venustus",size:"l",target:"10 cm",qty:20},
               {id:"venustus",size:"l",target:"15 cm",qty:10});
  await a.store.save(lengths);
  assert.deepEqual(quantities(),[5,42,20,10]);
  const before=a.store.load(),edited=b.store.load();
  edited[2].target="11 cm";
  await b.store.save(edited);
  await a.store.acknowledge(before);
  assert.deepEqual(quantities(),[20]);
  assert.equal(a.store.load()[0].target,"11 cm");
}
Promise.all([check(true),check(false)])
  .then(() => console.log("Quote merge, confirmation, conflicts and navigation passed with and without locks."))
  .catch(error => { console.error(error); process.exitCode = 1; });
