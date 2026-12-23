# LAWNCAM website

Static website for LAWNCAM, a Lake Malawi ornamental fish exporter. English by default, plus Chinese, French, Portuguese, Spanish, German, Russian and Arabic (right-to-left).

## Files

- `index.html`: shared page template, navigation and enquiry forms
- `credits.html`: photo credits
- `config.js`: **edit this** for the order email key (Web3Forms), contact email, WhatsApp, phone, address
- `assets/i18n.js`: all text in 8 languages
- `assets/species.js`: fish catalogue and photo file names (Wikimedia Commons)
- `assets/pages.js` defines the stock list, shipping guide, all 12 species profiles and catalogue aliases.
- `assets/quote-store.js` synchronizes list items between tabs on the same origin. Customer details, selected grades and filters use separate tab storage.
- `tools/check_pages.py` checks the built HTML, local assets and sitemap offline.
- `tools/check_quote_store.cjs` tests concurrent changes and submission acknowledgement with synthetic data.
- `tools/fetch_photos.py`: downloads the photos plus author and licence into `assets/photos/`
- `tools/build.js`: builds each route in eight languages (`/`, `/zh/`, `/fr/` ...) with hreflang tags, plus `sitemap.xml` and `robots.txt`, for Google indexing
- `.github/workflows/deploy.yml`: on every push to `main`, uses the committed photos when available and publishes to GitHub Pages

## Orders

The order form emails each order through [Web3Forms](https://web3forms.com). Put the access key for the receiving inbox in `config.js`. Without a key the form opens the buyer's mail app with the order filled in, addressed to `email` in `config.js`.

### Request versions and delivery

- The order review and original retry use a saved set of items and contact details. A revised list gets its own confirmation. Success removes only rows with the submitted revision.
- `assets/enquiry.js` coordinates equal requests in tabs of one browser profile and origin. Where supported it uses Web Locks and a digest of the request. Only the short-lived digest, status, language, reference and expiry are shared by that module. There is a 30-second wait limit, a 60-second success window, and a 30-minute failed-request marker. Expired entries are removed on a subsequent load or submission. Without browser storage, copying the list is the fallback. Server-side receipt reconciliation is still needed across browsers and devices.
- A failed request in another open tab can reconcile its matching reference during the success window. Editing the active list does not change the original request. The receipt restored after a reload is limited to a reference, count and timestamp in the current tab for 30 minutes. Starting another submission or clearing local data discards it. It does not confirm inbox delivery.
- Changing quantities, notes, dates or the destination keeps the original failed quote visible to the same buyer. A changed request carries its previous reference. A past shipping date in Malawi blocks resubmission of the original. Update or clear the date before requesting a new quote.
- The freight message requires a city or airport. The requested date is opt-in. Check the selection, destination and optional mixed-box request before continuing. Contact fields and private notes are excluded.
- The original sales inbox, contact configuration and deployment triggers are unchanged. The local workflow now runs both Node checks and the page checker before upload. Include all new modules, images and checks when assembling a release.

### Contact and draft checks

- The stock request has an explicit action for carrying an email and country into a quote. If contact details are already present and the pair does not match, compare both sets before choosing. Switching clears the old contact, organization, phone and airport. The buyer must explicitly opt in to keeping a date, packing note or mixed-box request. Manual changes to the buyer also trigger a check before quote or freight review. Ownership is tab-local and cleared with the draft.
- Retrying a failed original must preserve unsent edits. Test a new airport, shipping date, mixed-box preference or notes separately. Confirm the original reference and payload in a local simulation. The edited draft can be restored in the same tab, reviewed and sent with a new reference. Also test cancelling, refreshing immediately, switching language, another tab changing the list, and clearing local data.
- The shipping page promotes list-based freight review only for complete rows. The route-only link stays separate. Verify city, date rollover, cancellation, the single-species contact and the list preview.
- With the main script unavailable, the static catalogue contains native lazy images, profile links, telephone, email and address. Keep all eight dictionaries, the static markup and interactive labels in sync.

## Preview locally

```
node tools/check_quote_store.cjs
node tools/check_enquiries.cjs
node tools/build.js _site
python3 tools/check_pages.py _site
cd _site && python3 -m http.server 8000 --bind 127.0.0.1
```


Start with an empty output directory. The builder rejects obsolete page paths. The checker compares all 120 localized pages against the sitemap and checks the image variants, font files and internal links.

A standard build uses the configured external services. The separate single-file preview disables form delivery, messaging links and analytics.

## Catalogue maintenance

The homepage features three profiles. Search covers all 12 species and the stock list shows the complete catalogue. Before publication, confirm how sizes are measured, any tolerances and the two-business-day response estimate. The preview assigns 5 cm to medium and 8 cm to large. Keep the translated labels in `assets/i18n.js` and the outgoing English labels in `assets/app.js` aligned.

Check each profile from an empty list and with a different existing grade. Selecting another grade in the popup should carry through to the profile and WhatsApp text without changing previous quantities. A single purchased length can suggest a grade in the purchase-line dialog. Ranges and open-ended lengths require the buyer to choose a grade. The buyer must confirm before a line enters the list. An optional target length in centimetres distinguishes lines within one grade. An exact match offers an explicit quantity merge and never silently replaces existing quantities.

Try `Demasoni 5cm x 20`, `Yellow Lab 50 mm` and `电光蓝 5-8 厘米 20尾`. Check the grade and quantity against the full review and freight message. Test an unlisted species as well. Local trade aliases on profiles are reference names. Keep the scientific name and the canonical route stable.

The directory paths are stable IDs. Search accepts the common and scientific names as well as aliases. Demasoni uses the [current name in Eschmeyer’s Catalog of Fishes](https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?spid=62069) and remains searchable by the older genus. See also the [Electric Blue Haplochromis profile](https://cichlidae.com/article.php?id=260) and [Yellow Regal Peacock trade names](https://www.seriouslyfish.com/species/aulonocara-baenschi).

The catalogue illustrates species. Confirm source, grades and availability separately for each batch. The [FishBase entry for A. baenschi](https://www.fishbase.org/summary/2179) warrants particular care. Photo credits remain in `credits.html`. After changing local photos, regenerate responsive sources with `node tools/webp.js` using the cwebp utility.

## Languages and analytics

The build writes one dictionary per language under `assets/locales/` with a shared index of category terms. The portable offline version uses the complete dictionary. All 12 catalogue species are searchable from the homepage. An explicit full-list action resets the catalogue, while ordinary back navigation retains the search.

`stock_start` and `quote_start` begin each form entry cycle. Shared requests have a separate event and do not count as additional successful requests. WhatsApp clicks and freight reviews are separate from form submissions. Reconcile actual delivery and qualified enquiries with the sales inbox by reference. Do not send contact details, references or raw search terms to analytics.

For local diagnostics the published build counts selected events per tab in session storage under `lawncam_funnel` when storage is available. This stores event names and counts. Clearing local data also clears these counters. A successful retry increments both `*_success` and `*_recovered`. Count it once. A revised enquiry with a new reference is a new request. Inspect the `lawncam:event` events for individual interactions. Site-wide funnel reporting requires a configured event destination. No new analytics service is enabled by this release.

Quote and stock messages include a canonical page path, excluding search terms and URL parameters. Review `buyer_compare`, `draft_resumed`, `line_review`, `line_confirmed`, `quote_revised` and `freight_review` separately from actual form completions. Revisions are a subset of successful requests. Website counters cannot prove delivery, a WhatsApp conversation or a sales reply. Keep sales records outside the public site.

For an authorized delivery test, send one clearly identified stock request and one detailed quote. Record each reference, confirm the inbox received exactly one matching message, and check that the reply reaches the test address. Track those tests separately from real enquiries.

## Reviewing the new pages

After publication, compare the first 28 days with the previous 28 days. Group Search Console impressions, non-brand queries, clicks and CTR by route and language. Check indexing and the selected canonical URL first. Measure stock list requests and completed quote requests separately from contact button clicks. The optional event hooks use a catalogue result count and species IDs. They omit raw search text and customer details.


### Phase eight and nine regression checks

- Paste multiple lines in the catalogue search or open the list editor. Each non-empty line (up to 120 characters) is reviewed individually. Confirmed rows are saved. Skipping a line adds nothing. After a pause the remaining lines and column choices stay in this tab across navigation or reload. Resume or discard them from the order list. Clearing local data or switching buyer clears the batch.
- Compare 1200, 1,200 and 1 200. Incorrect grouping, decimal counts and amounts in boxes or pairs must never populate a partial count. Verify that blank rows are reused and partially filled rows require confirmation.
- Check Venustus at 10 cm × 20 and 15 cm × 10. Expect two lines, one species and 30 fish in the review, freight text and simulated email. Repeat with an equivalent length in mm. The merge must show both quantities and the sum.
- After a failed request change both quantity and airport, retry the original, then submit the edited version. Check its previous reference and reload. There must be no second copy of that edit. Repeat while another tab updates a quantity in flight.
- The static stock list keeps native lazy images. With JavaScript enabled, only media near the viewport is revealed. Test scrolling, filtering and the static fallback with the main script blocked.
- Chinese reference labels were cross-checked against [Maylandia lombardoi](https://tropicals.cn/species/maylandia-lombardoi), [Copadichromis borleyi](https://www.fishbase.se/ComNames/scriptlist.php?resultPage=33&script=Chinese) and [Placidochromis electra](https://fishdb.sinica.edu.tw/chi/import_already_pic.php?id=2499). Retain scientific names as the identification reference.


### Spreadsheet and purchase review

- Paste tab-separated rows or comma- or semicolon-delimited records in the batch editor. The first three columns may be species, length with units and fish count. With extra columns or unclear units, select distinct columns for each field. Length is optional. Check the detected header before proceeding. Bare lengths inherit mm or inches from the header and otherwise use cm. Explicit cell units override the header. Keep empty placeholders so field positions are preserved. Correct rows of different widths before starting. Each row must fit on one line.
- Check two rows with quantities 20 and 30 followed by extra cells 100 and 150. The preview should total 50 after choosing column 3. Inside one quantity cell, 1 200 remains 1200. For a space-grouped count in free text, use a marker such as x 1 200 or 1 200 pcs.
- Require an explicit choice for Blue, Fry and Peacock. A buyer can keep the original trade wording for sales to clarify. Use the catalogue entry only after an exact match or a deliberate selection.
- Preserve <, ≤, > and ≥. Check <5 cm and 5 cm as separate lines. A 10–15 cm range excludes small and medium. Ranges may intersect multiple grades, so confirm the requested grade or split the line. A historical conflict must be corrected before review. Check both the freight preview and the simulated form payload.
- Pause after the first line of a 20/30/40 batch, reload, check the prompt before freight and quote review, then resume. Expect 90 in all, or 20 if the buyer explicitly uses just the confirmed rows. Check a new buyer and clear-local independently.
- Session counters include batch_start, batch_pause, batch_discard, batch_skip, batch_partial, batch_complete, line_clarify, line_edit and line_merge. A completed batch must include at least one confirmed row. Skipping all rows increments batch_skipped_all instead. Compare quote_review, quote_submit, quote_success and sales receipts separately. A form provider response alone does not prove inbox delivery. Review the counts with successful enquiries and sales feedback. Events contain no pasted cells, contact details or free text. Check the existing analytics configuration before drawing conclusions about aggregate traffic.

- Test both 'Demasoni, 5cm,20,100' and 'Venustus, 10cm,30,150'. With column 3 selected, expect 50 in both the freight and email reviews. Check a skipped header containing Boxes, Price or USD. Ask the buyer for the individual count instead of using these values. A spoken limit such as under 5cm must exclude the medium grade.
- After confirming 20, change the pending 30 to 35, reload, resume and confirm the remaining two rows. Expect 95. Resetting the pending edit should bring back 30. Current edits stay in this tab until confirmation, skip or discard. The optional comparison in the final review uses the original lines in memory on that page only. The app excludes those source lines from email, WhatsApp, shared storage and analytics.

### Domain and search checks

Run the manual Check domain workflow after changing Pages settings. Expect eight successful paths, including HTTPS on both hostnames, ending on https://www.lawncammw.com/ with the requested path. Keep HTTPS enforced. A missing hostname on the certificate must be fixed at the hosting provider before a redirect can work.

Verify the sitemap, self-canonical URLs and eight language alternates with the offline checker. Check the canonical for a species and the stock page in Search Console when data is available. Compare impressions, clicks and enquiries per language over equivalent periods. For cold-load checks verify that each homepage and stock list fetches only the selected WebP lead image from its responsive preload.

### Share cards

The optional renderer in tools/share.cjs uses local brand assets, fonts and credited fish photos. With Playwright and Chrome installed, run node tools/share.cjs to regenerate the 16 committed 1200 × 630 JPEGs after changing homepage or stock page headings. Verify the cards before publishing. The regular Pages build uses the committed cards and requires no browser. The photo credits page lists the original sources and licences for the cropped images.
