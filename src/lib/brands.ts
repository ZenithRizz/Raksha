/**
 * Brands that scammers commonly impersonate in India, with the domains they
 * really own. A link that looks like one of these brands but is not on one of
 * its official domains is a strong phishing signal.
 *
 * `names` are the words people use for the brand in messages. `token` brands
 * are short names (sbi, jio) that are only matched as a whole part of a web
 * address, so that "sbi" does not match inside an unrelated word.
 */
export type Brand = {
  label: string;
  names: string[];
  domains: string[];
  token?: boolean;
};

export const BRANDS: Brand[] = [
  { label: "SBI", names: ["sbi", "state bank"], domains: ["sbi.co.in", "onlinesbi.sbi", "sbi", "sbicard.com", "yonobusiness.sbi"], token: true },
  { label: "HDFC Bank", names: ["hdfc"], domains: ["hdfcbank.com", "hdfc.com", "hdfclife.com"] },
  { label: "ICICI Bank", names: ["icici"], domains: ["icicibank.com", "icici.com"] },
  { label: "Axis Bank", names: ["axis bank"], domains: ["axisbank.com"] },
  { label: "Kotak", names: ["kotak"], domains: ["kotak.com"] },
  { label: "Punjab National Bank", names: ["pnb", "punjab national"], domains: ["pnbindia.in", "pnb.co.in"], token: true },
  { label: "Paytm", names: ["paytm"], domains: ["paytm.com", "paytm.in"] },
  { label: "PhonePe", names: ["phonepe"], domains: ["phonepe.com"] },
  { label: "Google Pay", names: ["google pay", "gpay"], domains: ["pay.google.com", "google.com"] },
  { label: "PayPal", names: ["paypal"], domains: ["paypal.com", "paypal.me"] },
  { label: "Amazon", names: ["amazon"], domains: ["amazon.in", "amazon.com", "amazonaws.com", "amzn.to", "amzn.in"] },
  { label: "Flipkart", names: ["flipkart"], domains: ["flipkart.com", "fkrt.it"] },
  { label: "India Post", names: ["india post", "indiapost"], domains: ["indiapost.gov.in"] },
  { label: "FedEx", names: ["fedex"], domains: ["fedex.com"] },
  { label: "DHL", names: ["dhl"], domains: ["dhl.com", "dhl.co.in"], token: true },
  { label: "Blue Dart", names: ["blue dart", "bluedart"], domains: ["bluedart.com"] },
  { label: "Airtel", names: ["airtel"], domains: ["airtel.in", "airtel.com"] },
  { label: "Jio", names: ["jio"], domains: ["jio.com"], token: true },
  { label: "Income Tax Department", names: ["income tax"], domains: ["incometax.gov.in"] },
  { label: "UIDAI / Aadhaar", names: ["aadhaar", "uidai"], domains: ["uidai.gov.in", "myaadhaar.uidai.gov.in"] },
  { label: "EPFO", names: ["epfo"], domains: ["epfindia.gov.in", "epfo.gov.in"] },
  { label: "IRCTC", names: ["irctc"], domains: ["irctc.co.in"] },
  { label: "Netflix", names: ["netflix"], domains: ["netflix.com"] },
  { label: "WhatsApp", names: ["whatsapp"], domains: ["whatsapp.com", "wa.me"] },
  { label: "Microsoft", names: ["microsoft"], domains: ["microsoft.com", "live.com", "office.com"] },
  { label: "Apple", names: ["apple", "icloud"], domains: ["apple.com", "icloud.com"], token: true },
];

/** True when `host` is one of the brand's domains or a subdomain of one. */
export function isOfficialHost(host: string, brand: Brand): boolean {
  return brand.domains.some((d) => host === d || host.endsWith(`.${d}`));
}

/**
 * Reduce a string to a "skeleton" so characters that look alike compare equal:
 * paypa1 / paypai / paypaI → paypal, rn → m, 0 → o, and so on.
 */
export function skeleton(value: string): string {
  return value
    .toLowerCase()
    .replace(/rn/g, "m")
    .replace(/vv/g, "w")
    .replace(/[1i|!]/g, "l")
    .replace(/0/g, "o")
    .replace(/5/g, "s")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/7/g, "t")
    .replace(/[^a-z]/g, "");
}

function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Returns the brand a non-official host appears to imitate, if any. */
export function impersonatedBrand(host: string): Brand | null {
  const parts = host.split(/[.-]/).filter(Boolean);
  for (const brand of BRANDS) {
    if (isOfficialHost(host, brand)) continue;
    const key = skeleton(brand.names[0].replace(/\s+/g, ""));
    if (!key) continue;
    if (brand.token) {
      if (parts.some((p) => skeleton(p) === key)) return brand;
      continue;
    }
    // Long brand names: match inside a part (paypal-secure, sbionline) or a
    // near-miss spelling of a whole part (paypall, amazom).
    if (parts.some((p) => skeleton(p).includes(key) || (key.length >= 6 && withinOneEdit(skeleton(p), key)))) {
      return brand;
    }
  }
  return null;
}

/** Brands named in the message text itself (e.g. "Your SBI account…"). */
export function brandsMentioned(text: string): Brand[] {
  const lower = text.toLowerCase();
  return BRANDS.filter((b) =>
    b.names.some((n) => new RegExp(`(^|[^a-z])${n.replace(/\s+/g, "\\s?")}([^a-z]|$)`, "i").test(lower)),
  );
}
