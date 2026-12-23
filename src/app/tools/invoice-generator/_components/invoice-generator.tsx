"use client";

import { useMemo, useReducer, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { ToolGuide } from "@/components/shared/tool-guide";
import { downloadText } from "@/lib/download";
import { calculateInvoice } from "@/lib/invoice/calculations";
import {
  ACCENT_PRESETS,
  calculateDueDate,
  CURRENCIES,
  DATE_FORMAT_OPTIONS,
  DOCUMENT_TYPES,
  getDocumentType,
  PAYMENT_TERMS_OPTIONS,
  STATUS_OPTIONS,
  TEMPLATE_OPTIONS,
} from "@/lib/invoice/constants";
import { todayISO } from "@/lib/document/dates";
import { defaultPaperSize, PAPER_OPTIONS } from "@/lib/document/paper";
import { formatCurrency } from "@/lib/invoice/format";
import { invoiceReducer } from "@/lib/invoice/reducer";
import { invoiceFileName, renderInvoicePdf } from "@/lib/invoice/render";
import { SAMPLE_INVOICE } from "@/lib/invoice/sample";
import { validateInvoice } from "@/lib/invoice/schema";
import {
  createNewInvoice,
  deleteFromHistory,
  duplicateInvoice,
  exportJson,
  getNextInvoiceNumber,
  loadDraft,
  loadHistory,
  mergeIntoHistory,
  migrateInvoiceData,
  parseImportedJson,
  saveDefaults,
  saveDraft,
  saveInvoiceNumber,
  saveToHistory,
  wrapCurrent,
} from "@/lib/invoice/storage";
import type { CurrencyCode, DocumentType, InvoiceSettings, TemplateName } from "@/lib/invoice/types";
import { GUIDE_SECTIONS } from "./content";
import { DocumentShell } from "@/components/shared/document/document-shell";
import { AreaField, ColorField, FormSection, SelectField, SwitchField, TextField } from "@/components/shared/document/fields";
import { HistorySheet } from "@/components/shared/document/history-sheet";
import { ImageField } from "@/components/shared/document/image-field";
import { TemplatePicker } from "@/components/shared/document/template-picker";
import { useAutosave } from "@/components/shared/document/use-autosave";
import { LineItems } from "./line-items";
import { Totals } from "./totals";

const CURRENCY_OPTIONS = CURRENCIES.map(({ code, name }) => ({ value: code, label: `${code}, ${name}` }));

const renderSample = (template: TemplateName) =>
  renderInvoicePdf({ ...SAMPLE_INVOICE, settings: { ...SAMPLE_INVOICE.settings, template } });

export function InvoiceGenerator() {
  const [data, dispatch] = useReducer(invoiceReducer, null, () => loadDraft() ?? createNewInvoice());
  const [history, setHistory] = useState(loadHistory);
  const [defaultsSaved, setDefaultsSaved] = useState<"yes" | "failed" | null>(null);
  const saveState = useAutosave(data, saveDraft);

  const calc = useMemo(() => calculateInvoice(data.lineItems, data.settings), [data.lineItems, data.settings]);
  const problems = useMemo(() => validateInvoice(data), [data]);
  const inHistory = useMemo(() => {
    const current = JSON.stringify(migrateInvoiceData(data));
    return history.some((entry) => JSON.stringify(entry.data) === current);
  }, [data, history]);

  const { company, client, settings } = data;
  const type = getDocumentType(settings.documentType);
  const noun = type.label.toLowerCase();
  const set = (payload: Partial<InvoiceSettings>) => dispatch({ type: "SET_SETTINGS", payload });

  const hasWork =
    !inHistory &&
    Boolean(
      client.name.trim() ||
        data.notes.trim() ||
        data.lineItems.some((item) => item.description.trim() || item.unitPrice !== 0),
    );

  const changeType = (documentType: DocumentType) => {
    // A saved quote that becomes an invoice needs its own number, and so does a
    // number the visitor never touched. One they typed stays.
    const replace =
      settings.invoiceNumber === getNextInvoiceNumber(settings.documentType) ||
      history.some(
        ({ data: { settings: s } }) => s.documentType === settings.documentType && s.invoiceNumber === settings.invoiceNumber,
      );
    set({ documentType, ...(replace && { invoiceNumber: getNextInvoiceNumber(documentType) }) });
  };
  const changeCurrency = (currency: CurrencyCode) => {
    const followsCurrency = settings.paperSize === defaultPaperSize(settings.currency);
    set({ currency, ...(followsCurrency && { paperSize: defaultPaperSize(currency) }) });
  };
  const changeDate = (invoiceDate: string) =>
    set({
      invoiceDate,
      ...(invoiceDate &&
        settings.paymentTerms !== "custom" && {
          dueDate: calculateDueDate(invoiceDate, settings.paymentTerms, settings.customTermsDays),
        }),
    });
  const changeTerms = (paymentTerms: InvoiceSettings["paymentTerms"]) =>
    set({
      paymentTerms,
      ...(paymentTerms !== "custom" && {
        dueDate: calculateDueDate(settings.invoiceDate || todayISO(), paymentTerms, null),
      }),
    });

  const store = () => {
    const result = saveToHistory(data);
    if (result) {
      saveInvoiceNumber(settings.invoiceNumber, settings.documentType);
      setHistory(loadHistory());
    }
    return result;
  };

  return (
    <>
      <DocumentShell
        noun={noun}
        data={data}
        render={renderInvoicePdf}
        fileName={invoiceFileName(data)}
        problems={problems}
        saveState={saveState}
        hasWork={hasWork}
        newDescription="This clears the client, items and notes you have now. Your business details stay if you saved them as defaults. Save to history first to keep a copy."
        onNew={() => dispatch({ type: "LOAD", payload: createNewInvoice(settings.documentType) })}
        onExported={store}
        history={
          <HistorySheet
            noun="document"
            confirmLoad={hasWork}
            entries={history.map((entry) => {
              const { settings: s, client: c, status } = entry.data;
              const total = calculateInvoice(entry.data.lineItems, s).grandTotal;
              const state = s.documentType === "invoice" ? `, ${STATUS_OPTIONS.find((o) => o.value === status)?.label.toLowerCase()}` : "";
              return {
                id: entry.id,
                title: `${getDocumentType(s.documentType).label} ${s.invoiceNumber}`,
                detail: `${c.name || "No client"}, ${formatCurrency(total, s.currency)}${state}`,
                updatedAt: entry.updatedAt,
              };
            })}
            onOpenChange={(open) => open && setHistory(loadHistory())}
            onSave={() => {
              const result = store();
              if (!result) return { tone: "error", text: "Browser storage is full. Export a backup, then delete some old documents." };
              return { tone: "success", text: result.updated ? `Updated ${noun} ${settings.invoiceNumber}.` : `Saved ${noun} ${settings.invoiceNumber}.` };
            }}
            onLoad={(id) => {
              const entry = history.find((item) => item.id === id);
              if (entry) dispatch({ type: "LOAD", payload: entry.data });
            }}
            onDuplicate={(id) => {
              const entry = history.find((item) => item.id === id);
              if (entry) dispatch({ type: "LOAD", payload: duplicateInvoice(entry.data) });
            }}
            onDelete={(id) => {
              deleteFromHistory(id);
              setHistory(loadHistory());
            }}
            onExport={() =>
              downloadText(exportJson(history.length > 0 ? history : [wrapCurrent(data)]), `invoices-backup-${todayISO()}.json`, "application/json")
            }
            onImport={(json) => {
              const result = parseImportedJson(json);
              if (!result.success) return { tone: "error", text: result.error };
              const merged = mergeIntoHistory(result.invoices);
              if (!merged) return { tone: "error", text: "Browser storage is full. Delete some old documents and import again." };
              setHistory(loadHistory());
              return {
                tone: "success",
                text: `Imported ${merged.added}.${merged.skipped ? ` ${merged.skipped} already here.` : ""}`,
              };
            }}
          />
        }
      >
        <FormSection
          title="Document"
          actions={
            <Segmented
              label="Document type"
              value={settings.documentType}
              onValueChange={changeType}
              options={DOCUMENT_TYPES.map(({ value, label }) => ({ value, label }))}
            />
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="invoice-number" label={`${type.label} number`} autoComplete="off" value={settings.invoiceNumber} onChange={(invoiceNumber) => set({ invoiceNumber })} />
            <TextField id="invoice-date" label="Date" type="date" value={settings.invoiceDate} onChange={changeDate} />
            {settings.documentType === "invoice" && (
              <SelectField id="payment-terms" label="Payment terms" options={PAYMENT_TERMS_OPTIONS} value={settings.paymentTerms} onChange={changeTerms} />
            )}
            {type.secondDate && (
              <TextField id="due-date" label={type.secondDate} type="date" min={settings.invoiceDate} value={settings.dueDate} onChange={(dueDate) => set({ dueDate, paymentTerms: "custom" })} />
            )}
            <TextField id="po-number" label="PO number (optional)" autoComplete="off" value={settings.poNumber} onChange={(poNumber) => set({ poNumber })} />
            <SelectField id="currency" label="Currency" options={CURRENCY_OPTIONS} value={settings.currency} onChange={changeCurrency} />
          </div>
        </FormSection>

        <FormSection title="Your business">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="company-name" label="Business name" autoComplete="organization" fieldClassName="sm:col-span-2" value={company.name} onChange={(name) => dispatch({ type: "SET_COMPANY", payload: { name } })} />
            <AreaField id="company-address" label="Address" rows={2} autoComplete="street-address" fieldClassName="sm:col-span-2" value={company.address} onChange={(address) => dispatch({ type: "SET_COMPANY", payload: { address } })} />
            <TextField id="company-email" label="Email" type="email" autoComplete="email" value={company.email} onChange={(email) => dispatch({ type: "SET_COMPANY", payload: { email } })} />
            <TextField id="company-phone" label="Phone" type="tel" autoComplete="tel" value={company.phone} onChange={(phone) => dispatch({ type: "SET_COMPANY", payload: { phone } })} />
            <TextField id="company-website" label="Website" autoComplete="url" value={company.website} onChange={(website) => dispatch({ type: "SET_COMPANY", payload: { website } })} />
            <TextField id="company-tax-id" label="Tax or VAT ID" autoComplete="off" value={company.taxId} onChange={(taxId) => dispatch({ type: "SET_COMPANY", payload: { taxId } })} />
          </div>
          <ImageField label="Logo" hint="PNG, JPEG, WebP or SVG" maxSide={480} value={company.logoUrl} onChange={(logoUrl) => dispatch({ type: "SET_COMPANY", payload: { logoUrl } })} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={() => setDefaultsSaved(saveDefaults(data) ? "yes" : "failed")}>
              Save as my defaults
            </Button>
            <p role="status" className="min-w-0 flex-1 text-xs text-muted-foreground">
              {defaultsSaved === "yes"
                ? "Saved. New documents start with these details, currency, tax, terms and design."
                : defaultsSaved === "failed"
                  ? "Could not save. Browser storage is full or turned off."
                  : "Fills in your business, currency, tax, terms and design on every new document."}
            </p>
          </div>
        </FormSection>

        <FormSection title={type.clientHeading}>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="client-name" label="Client name" autoComplete="off" fieldClassName="sm:col-span-2" value={client.name} onChange={(name) => dispatch({ type: "SET_CLIENT", payload: { name } })} />
            <AreaField id="client-address" label="Address" rows={2} autoComplete="off" fieldClassName="sm:col-span-2" value={client.address} onChange={(address) => dispatch({ type: "SET_CLIENT", payload: { address } })} />
            <TextField id="client-email" label="Email" type="email" autoComplete="off" value={client.email} onChange={(email) => dispatch({ type: "SET_CLIENT", payload: { email } })} />
            <TextField id="client-phone" label="Phone" type="tel" autoComplete="off" value={client.phone} onChange={(phone) => dispatch({ type: "SET_CLIENT", payload: { phone } })} />
          </div>
        </FormSection>

        <FormSection title="Items">
          <LineItems data={data} calc={calc} dispatch={dispatch} />
        </FormSection>

        <FormSection title="Tax and totals">
          <Totals data={data} calc={calc} dispatch={dispatch} />
        </FormSection>

        <FormSection title="Notes and payment">
          <AreaField id="notes" label="Notes" rows={2} placeholder="Thank you, delivery details, bank details" value={data.notes} onChange={(notes) => dispatch({ type: "SET_FIELDS", payload: { notes } })} />
          <AreaField id="terms" label="Terms" rows={2} placeholder="Payment within 30 days" value={data.terms} onChange={(terms) => dispatch({ type: "SET_FIELDS", payload: { terms } })} />
          <TextField id="payment-link" label="Payment link" type="url" placeholder="https://" hint="Your own page at a payment provider. It can be clicked in the PDF." value={data.paymentLink} onChange={(paymentLink) => dispatch({ type: "SET_FIELDS", payload: { paymentLink } })} />
        </FormSection>

        <FormSection title="Design">
          <TemplatePicker cacheKey="invoice" options={TEMPLATE_OPTIONS} value={settings.template} onChange={(template) => set({ template })} renderSample={renderSample} />
          <ColorField label="Accent color" presets={ACCENT_PRESETS} value={settings.accentColor} onChange={(accentColor) => set({ accentColor })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField id="paper-size" label="Paper size" options={PAPER_OPTIONS} value={settings.paperSize} onChange={(paperSize) => set({ paperSize })} />
            <SelectField id="date-format" label="Date format" options={DATE_FORMAT_OPTIONS} value={settings.dateFormat} onChange={(dateFormat) => set({ dateFormat })} />
            {settings.documentType === "invoice" && (
              <SelectField id="status" label="Status" hint="For your own records in history." options={STATUS_OPTIONS} value={data.status} onChange={(status) => dispatch({ type: "SET_FIELDS", payload: { status } })} />
            )}
          </div>
          <SwitchField label="Print the status as a faint stamp" checked={settings.showStatusStamp} onChange={(showStatusStamp) => set({ showStatusStamp })} />
        </FormSection>
      </DocumentShell>
      <ToolGuide sections={GUIDE_SECTIONS} />
    </>
  );
}
