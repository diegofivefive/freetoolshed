"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { QrFields, QrType, WifiSecurity } from "@/lib/qr-code-generator/payload";
import { Picker } from "../../_text/picker";
import { ToggleRow } from "../../_text/toggle-row";

const SECURITY: { value: WifiSecurity; label: string }[] = [
  { value: "WPA", label: "WPA, WPA2 or WPA3" },
  { value: "WEP", label: "WEP (old routers)" },
  { value: "nopass", label: "No password" },
];

const CONTACT_FIELDS: {
  key: keyof QrFields["contact"];
  label: string;
  type?: string;
  autoComplete?: string;
}[] = [
  { key: "firstName", label: "First name" },
  { key: "lastName", label: "Last name" },
  { key: "organization", label: "Organization" },
  { key: "title", label: "Job title" },
  { key: "mobile", label: "Mobile phone", type: "tel" },
  { key: "workPhone", label: "Work phone", type: "tel" },
  { key: "email", label: "Email", type: "email" },
  { key: "website", label: "Website", type: "url" },
];

const ADDRESS_FIELDS: { key: keyof QrFields["contact"]; label: string }[] = [
  { key: "street", label: "Street" },
  { key: "city", label: "City" },
  { key: "region", label: "State or region" },
  { key: "postcode", label: "Postal code" },
  { key: "country", label: "Country" },
  { key: "note", label: "Note" },
];

export function ContentForm({
  type,
  fields,
  onChange,
}: {
  type: QrType;
  fields: QrFields;
  onChange: (fields: QrFields) => void;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const set = <K extends QrType>(key: K, patch: Partial<QrFields[K]>) =>
    onChange({ ...fields, [key]: { ...fields[key], ...patch } });

  switch (type) {
    case "link":
      return (
        <Field label="Link" htmlFor="qr-link" hint="https:// is added when you leave it out.">
          <Input
            id="qr-link"
            type="url"
            inputMode="url"
            placeholder="example.com/menu"
            value={fields.link.url}
            onChange={(e) => set("link", { url: e.target.value })}
          />
        </Field>
      );
    case "text":
      return (
        <Field label="Text" htmlFor="qr-text">
          <Textarea
            id="qr-text"
            className="max-h-64 min-h-28"
            value={fields.text.text}
            onChange={(e) => set("text", { text: e.target.value })}
          />
        </Field>
      );
    case "wifi": {
      const wifi = fields.wifi;
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Network name (SSID)" htmlFor="qr-ssid" hint="Capital letters matter.">
            <Input
              id="qr-ssid"
              autoComplete="off"
              value={wifi.ssid}
              onChange={(e) => set("wifi", { ssid: e.target.value })}
            />
          </Field>
          <Field label="Security" htmlFor="qr-security">
            <Picker
              id="qr-security"
              label="Security"
              value={wifi.security}
              options={SECURITY}
              onValueChange={(security) => set("wifi", { security })}
            />
          </Field>
          {wifi.security !== "nopass" && (
            <Field label="Password" htmlFor="qr-password">
              <div className="flex gap-1">
                <Input
                  id="qr-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="off"
                  data-1p-ignore=""
                  value={wifi.password}
                  onChange={(e) => set("wifi", { password: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </Field>
          )}
          <ToggleRow
            className="sm:pt-6"
            label="Hidden network"
            checked={wifi.hidden}
            onCheckedChange={(hidden) => set("wifi", { hidden })}
          />
        </div>
      );
    }
    case "contact": {
      const input = ({ key, label, type: inputType }: (typeof CONTACT_FIELDS)[number]) => (
        <Field key={key} label={label} htmlFor={`qr-${key}`}>
          <Input
            id={`qr-${key}`}
            type={inputType ?? "text"}
            autoComplete="off"
            value={fields.contact[key]}
            onChange={(e) => set("contact", { [key]: e.target.value })}
          />
        </Field>
      );
      return (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">{CONTACT_FIELDS.map(input)}</div>
          <details>
            <summary className="cursor-pointer text-sm font-medium marker:text-brand">
              Address and note
            </summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">{ADDRESS_FIELDS.map(input)}</div>
          </details>
        </div>
      );
    }
    case "email":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Send to" htmlFor="qr-to">
            <Input
              id="qr-to"
              type="email"
              placeholder="name@example.com"
              value={fields.email.to}
              onChange={(e) => set("email", { to: e.target.value })}
            />
          </Field>
          <Field label="Subject (optional)" htmlFor="qr-subject">
            <Input
              id="qr-subject"
              value={fields.email.subject}
              onChange={(e) => set("email", { subject: e.target.value })}
            />
          </Field>
          <Field label="Message (optional)" htmlFor="qr-body" className="sm:col-span-2">
            <Textarea
              id="qr-body"
              className="max-h-48"
              value={fields.email.body}
              onChange={(e) => set("email", { body: e.target.value })}
            />
          </Field>
        </div>
      );
    case "sms":
      return (
        <div className="space-y-4">
          <Field label="Phone number" htmlFor="qr-sms-phone" hint="Include the country code, like +1.">
            <Input
              id="qr-sms-phone"
              type="tel"
              value={fields.sms.phone}
              onChange={(e) => set("sms", { phone: e.target.value })}
            />
          </Field>
          <Field label="Message (optional)" htmlFor="qr-sms-message">
            <Textarea
              id="qr-sms-message"
              className="max-h-48"
              value={fields.sms.message}
              onChange={(e) => set("sms", { message: e.target.value })}
            />
          </Field>
        </div>
      );
    case "phone":
      return (
        <Field label="Phone number" htmlFor="qr-phone" hint="Include the country code, like +1.">
          <Input
            id="qr-phone"
            type="tel"
            value={fields.phone.phone}
            onChange={(e) => set("phone", { phone: e.target.value })}
          />
        </Field>
      );
  }
}
