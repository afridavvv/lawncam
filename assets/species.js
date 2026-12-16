// Fish catalogue. "photo" is a Wikimedia Commons file name; credits are listed on credits.html.
window.LAWNCAM_SPECIES = [
  { id: "demasoni",   name: "Chindongo demasoni",       trade: "Demasoni",                 group: "mbuna", size: "8 cm",  photo: "Pseudotropheus_demasoni.jpg" },
  { id: "yellowlab",  name: "Labidochromis caeruleus",       trade: "Electric Yellow Lab",      group: "mbuna", size: "10 cm", photo: "Electric_Yellow_Lab_Cichlid.jpg" },
  { id: "redzebra",   name: "Maylandia estherae",            trade: "Red Zebra",                group: "mbuna", size: "12 cm", photo: "Red_zebra_cichlid.jpg" },
  { id: "lombardoi",  name: "Maylandia lombardoi",           trade: "Kenyi / Lombardoi",        group: "mbuna", size: "13 cm", photo: "Maylandia_lombardoi_male_Lake_Malawi_Cichlid_yellow.jpg" },
  { id: "auratus",    name: "Melanochromis auratus",         trade: "Golden Mbuna",             group: "mbuna", size: "11 cm", photo: "Melanochromis_auratus_(male).jpg" },
  { id: "eurekared",  name: "Aulonocara jacobfreibergi",     trade: "Peacock 'Eureka Red'",     group: "peacock", size: "13 cm", photo: "Aulonocara_jacobfreibergi_eureka_red.jpg" },
  { id: "baenschi",   name: "Aulonocara baenschi",           trade: "Yellow Regal Peacock",     group: "peacock", size: "12 cm", photo: "Aulonocara_baenschi_20241123.jpg" },
  { id: "steveni",    name: "Aulonocara steveni",            trade: "Peacock 'Usisya'",         group: "peacock", size: "14 cm", photo: "Aulonocara_steveni_Usisya.jpg" },
  { id: "fryeri",     name: "Sciaenochromis fryeri",         trade: "Electric Blue Hap",        group: "hap", size: "16 cm", photo: "Fryeri6.jpg" },
  { id: "borleyi",    name: "Copadichromis borleyi",         trade: "Redfin Hap",               group: "hap", size: "15 cm", photo: "Copadichromis_borleyi2.jpg" },
  { id: "venustus",   name: "Nimbochromis venustus",         trade: "Venustus / Giraffe Hap",   group: "hap", size: "25 cm", photo: "Nimbochromis_venustus.JPG" },
  { id: "electra",    name: "Placidochromis electra",        trade: "Deep Water Hap",           group: "hap", size: "16 cm", photo: "Placidochromis_electra_Aquarium_fish_stock_photo.jpg" }
];

window.LAWNCAM_PHOTOS = {
  hero: "Maylandia_lombardoi_male_Lake_Malawi_Cichlid_yellow.jpg",
  canoes: "Canoes_on_Lake_Malawi.jpg"
};

// Local copies (assets/photos/) are downloaded at deploy time by tools/fetch_photos.py;
// without them the browser loads the photo straight from Wikimedia Commons.
window.commonsImg = function (file, width) {
  var local = (window.LAWNCAM_LOCAL_PHOTOS || {})[file];
  if (local) return local.src;
  return "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(file) + "?width=" + (width || 800);
};
window.commonsPage = function (file) {
  return "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(file);
};

// Shared by the static renderer and the carousel. Older browsers still have the JPEG.
window.sourcesFor = function (file, sizes) {
  var files = (window.LAWNCAM_VARIANTS || {})[file];
  if (!files) return "";
  return '<source type="image/webp" sizes="' + sizes + '" srcset="' +
    files.map(function(x) {return x[1] + " " + x[0] + "w";}).join(", ") + '">';
};

// One fish card as HTML, shared by the browser (assets/app.js) and the page builder (tools/build.js).
window.fishCardHTML = function (s, t, inCart, code) {
  var esc = function (v) { return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var path = window.LAWNCAM_PAGES.detail(s.id);
  var group = String(t["filter_" + s.group] || "").replace(/\s*[(（].*[)）]\s*$/, "");
  return '<article class="fish" data-group="' + s.group + '">' +
    '<figure class="fish-media"><template><picture>' + window.sourcesFor(s.photo, "(max-width: 560px) 95vw, (max-width: 960px) 46vw, 320px") + '<img src="' + esc(window.commonsImg(s.photo, 640)) + '" alt="' + esc(s.trade + " (" + s.name + ")") +
    '" loading="lazy" width="640" height="480"></picture></template>' +
    '<noscript><picture>' + window.sourcesFor(s.photo, "(max-width: 560px) 95vw, 320px") + '<img src="' + esc(window.commonsImg(s.photo,640)) + '" alt="' + esc(s.trade) + '" loading="lazy" width="640" height="480"></picture></noscript>' +
    '<button type="button" class="open-fish" data-profile="' + s.id + '" aria-label="' + esc(s.trade+" · "+t.sizes) + '"><svg class="ico" aria-hidden="true"><use href="#i-expand"></use></svg></button><span class="tag">' + esc(group) + '</span></figure>' +
    '<div class="fish-body"><h3 dir="ltr">' + (path ? '<a class="detail-link" href="' + window.LAWNCAM_PAGES.href(code,path) + '">' + esc(s.trade) + ' <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></a>' : esc(s.trade)) + '</h3><p class="sci">' + esc(s.name) + '</p>' +
    '<p class="meta"><svg class="ico" aria-hidden="true"><use href="#i-ruler"></use></svg>' + esc(t.adult_size + ": " + s.size) + '</p>' +
    '<button type="button" class="size-link" aria-label="' + esc(t.sizes+" · "+s.trade) + '" data-profile="' + s.id + '">' + esc(t.sizes) + ' <svg class="ico flip" aria-hidden="true"><use href="#i-arrow"/></svg></button>' +
    '<button type="button" class="btn btn-card' + (inCart ? ' done' : '') + '" aria-label="' + esc((inCart?t.added:t.add_to_order)+" · "+s.trade) + '" data-add="' + s.id + '">' +
    (inCart ? '<svg class="ico" aria-hidden="true"><use href="#i-check"></use></svg>' + esc(t.added) : esc(t.add_to_order)) +
    '</button></div></article>';
};
