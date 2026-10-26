// LAWNCAM site settings. Edit these values before publishing.
window.LAWNCAM_CONFIG = {
  // Orders are emailed through Web3Forms (free). Get an access key at https://web3forms.com
  // by entering the inbox that should receive orders, then paste the key here.
  web3formsKey: "e7261ed6-259b-4ef2-aede-ca20afb21378",

  // Shown on the Contact section and used as the fallback when no key is set
  // (the buyer's own mail app opens with the order filled in).
  email: "reception@lawncammw.com",

  // Optional WhatsApp number in international format, digits only, e.g. "265991234567".
  whatsapp: "",

  phone: "",
  address: "Salima, Malawi",

  // Visitor statistics (optional). Fill in one of these and tools/build.js adds the
  // tracking script to every language page. Leave all empty for no tracking.
  analytics: {
    umamiWebsiteId: "",     // Umami Cloud: Settings > Websites > Edit > Website ID
    ga4MeasurementId: "",   // Google Analytics 4 measurement ID, e.g. "G-XXXXXXXXXX"
    cloudflareToken: "b0200c2c84b4430b99a49f92467d0c69"  // Cloudflare Web Analytics (public token from its JS snippet)
  }
};
