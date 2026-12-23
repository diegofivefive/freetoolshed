export type QrType = "link" | "text" | "wifi" | "contact" | "email" | "sms" | "phone";
export type WifiSecurity = "WPA" | "WEP" | "nopass";

export interface QrFields {
  link: { url: string };
  text: { text: string };
  wifi: { ssid: string; password: string; security: WifiSecurity; hidden: boolean };
  contact: {
    firstName: string;
    lastName: string;
    organization: string;
    title: string;
    mobile: string;
    workPhone: string;
    email: string;
    website: string;
    street: string;
    city: string;
    region: string;
    postcode: string;
    country: string;
    note: string;
  };
  email: { to: string; subject: string; body: string };
  sms: { phone: string; message: string };
  phone: { phone: string };
}

export const EMPTY_FIELDS: QrFields = {
  link: { url: "" },
  text: { text: "" },
  wifi: { ssid: "", password: "", security: "WPA", hidden: false },
  contact: {
    firstName: "",
    lastName: "",
    organization: "",
    title: "",
    mobile: "",
    workPhone: "",
    email: "",
    website: "",
    street: "",
    city: "",
    region: "",
    postcode: "",
    country: "",
    note: "",
  },
  email: { to: "", subject: "", body: "" },
  sms: { phone: "", message: "" },
  phone: { phone: "" },
};

/** `text` is what the code holds. `problem` explains why there isn't one yet. */
export type Payload =
  | { text: string; problem?: undefined; empty?: undefined }
  | { text?: undefined; problem: string; empty: boolean };

const missing = (problem: string): Payload => ({ problem, empty: true });
const invalid = (problem: string): Payload => ({ problem, empty: false });

/** Add https:// to a bare address such as "example.com/menu". */
export function normalizeUrl(input: string): string {
  const url = input.trim();
  if (url === "" || /^[a-z][a-z0-9+.-]*:\/\//i.test(url)) return url;
  // "mailto:x" has a scheme; "localhost:3000" and "example.com:8080" don't.
  if (/^[a-z][a-z0-9+.-]*:(?!\d+(?:[/?#]|$))/i.test(url)) return url;
  return `https://${url.replace(/^\/+/, "")}`;
}

/** Digits with an optional leading +, plus the dialing characters * and #. */
export function normalizePhone(input: string): string {
  const trimmed = input.trim();
  const digits = trimmed.replace(/[^\d*#]/g, "");
  return trimmed.startsWith("+") ? `+${digits}` : digits;
}

/** Wi-Fi codes use backslashes before \ ; , : and " */
export function escapeWifi(value: string): string {
  return value.replace(/([\\;,":])/g, "\\$1");
}

export function escapeVCard(value: string): string {
  return value
    .trim()
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/([;,])/g, "\\$1");
}

function buildVCard(c: QrFields["contact"]): Payload {
  const name = [c.firstName, c.lastName].map((part) => part.trim()).filter(Boolean).join(" ");
  const displayName = name || c.organization.trim();
  if (!displayName) return missing("Enter a name or an organization.");
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVCard(c.lastName)};${escapeVCard(c.firstName)};;;`,
    `FN:${escapeVCard(displayName)}`,
  ];
  const add = (property: string, value: string) => {
    if (value.trim()) lines.push(`${property}:${escapeVCard(value)}`);
  };
  add("ORG", c.organization);
  add("TITLE", c.title);
  add("TEL;TYPE=CELL", normalizePhone(c.mobile));
  add("TEL;TYPE=WORK,VOICE", normalizePhone(c.workPhone));
  add("EMAIL;TYPE=INTERNET", c.email);
  if (c.website.trim()) lines.push(`URL:${normalizeUrl(c.website)}`);
  const address = [c.street, c.city, c.region, c.postcode, c.country].map(escapeVCard);
  if (address.some(Boolean)) lines.push(`ADR;TYPE=WORK:;;${address.join(";")}`);
  add("NOTE", c.note);
  lines.push("END:VCARD");
  return { text: lines.join("\r\n") };
}

const isEmail = (value: string) => /^[^\s@,;]+@[^\s@,;]+$/.test(value);

export function buildPayload(type: QrType, fields: QrFields): Payload {
  switch (type) {
    case "link": {
      const url = normalizeUrl(fields.link.url);
      if (!url) return missing("Enter a link.");
      if (/\s/.test(url)) return invalid("Links can't contain spaces. Check the address.");
      if (!URL.canParse(url)) return invalid("That isn't a complete web address.");
      return { text: url };
    }
    case "text":
      return fields.text.text === "" ? missing("Enter some text.") : { text: fields.text.text };
    case "wifi": {
      const { ssid, password, security, hidden } = fields.wifi;
      if (!ssid) return missing("Enter the network name.");
      if (security !== "nopass" && !password) return missing("Enter the Wi-Fi password.");
      const secret = security === "nopass" ? "" : `P:${escapeWifi(password)};`;
      return {
        text: `WIFI:T:${security};S:${escapeWifi(ssid)};${secret}${hidden ? "H:true;" : ""};`,
      };
    }
    case "contact":
      return buildVCard(fields.contact);
    case "email": {
      const to = fields.email.to.trim();
      if (!to) return missing("Enter an email address.");
      if (!isEmail(to)) return invalid("Enter one complete email address, like name@example.com.");
      const query = [
        ["subject", fields.email.subject],
        ["body", fields.email.body.replace(/\r?\n/g, "\r\n")],
      ]
        .filter(([, value]) => value.trim())
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join("&");
      const address = encodeURIComponent(to).replace("%40", "@");
      return { text: `mailto:${address}${query ? `?${query}` : ""}` };
    }
    case "sms": {
      const phone = normalizePhone(fields.sms.phone);
      if (!phone) return missing("Enter a phone number.");
      return { text: `SMSTO:${phone}:${fields.sms.message}` };
    }
    case "phone": {
      const phone = normalizePhone(fields.phone.phone);
      if (!phone) return missing("Enter a phone number.");
      return { text: `tel:${phone.replace(/#/g, "%23")}` };
    }
  }
}
