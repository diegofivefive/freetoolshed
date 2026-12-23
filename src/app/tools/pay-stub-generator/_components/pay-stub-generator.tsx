"use client";

import { useMemo, useReducer, useState } from "react";
import { CalendarArrowUp, Files } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Notice } from "@/components/shared/workspace";
import { DocumentShell } from "@/components/shared/document/document-shell";
import {
  AreaField,
  ColorField,
  FormSection,
  NumberField,
  SelectField,
  SwitchField,
  TextField,
} from "@/components/shared/document/fields";
import { HistorySheet } from "@/components/shared/document/history-sheet";
import { ImageField } from "@/components/shared/document/image-field";
import { TemplatePicker } from "@/components/shared/document/template-picker";
import { useAutosave } from "@/components/shared/document/use-autosave";
import { downloadBlob, downloadText } from "@/lib/download";
import { CURRENCIES } from "@/lib/invoice/constants";
import { todayISO } from "@/lib/document/dates";
import { defaultPaperSize, PAPER_OPTIONS } from "@/lib/document/paper";
import { calculatePayStub, nextPayStub, payPeriodsPerYear, salaryPerPeriod } from "@/lib/pay-stub/calculations";
import {
  ACCENT_PRESETS,
  DATE_FORMAT_OPTIONS,
  PAY_FREQUENCY_OPTIONS,
  PAY_TYPE_OPTIONS,
  TEMPLATE_OPTIONS,
} from "@/lib/pay-stub/constants";
import { formatCurrency, formatPeriod } from "@/lib/pay-stub/format";
import { payStubReducer } from "@/lib/pay-stub/reducer";
import { payStubFileName, renderPayStubPdf, renderPayStubsPdf } from "@/lib/pay-stub/render";
import { SAMPLE_PAY_STUB } from "@/lib/pay-stub/sample";
import { validatePayStub } from "@/lib/pay-stub/schema";
import {
  createNewPayStub,
  deleteFromHistory,
  exportJson,
  loadDraft,
  loadHistory,
  mergeIntoHistory,
  migratePayStubData,
  parseImportedJson,
  saveDefaults,
  saveDraft,
  saveToHistory,
  wrapCurrent,
} from "@/lib/pay-stub/storage";
import type { EmployeeInfo, EmployerInfo, PayPeriod, PayStubSettings, TemplateName } from "@/lib/pay-stub/types";
import { GUIDE_SECTIONS } from "./content";
import { DeductionRows, EarningRows } from "./pay-rows";
import { SavedEmployees } from "./saved-employees";

const CURRENCY_OPTIONS = CURRENCIES.map(({ code, name }) => ({ value: code, label: `${code}, ${name}` }));

const renderSample = (template: TemplateName) =>
  renderPayStubPdf({ ...SAMPLE_PAY_STUB, settings: { ...SAMPLE_PAY_STUB.settings, template } });

export function PayStubGenerator() {
  const [data, dispatch] = useReducer(payStubReducer, null, () => loadDraft() ?? createNewPayStub());
  const [history, setHistory] = useState(loadHistory);
  const [defaultsSaved, setDefaultsSaved] = useState<"yes" | "failed" | null>(null);
  const [bulkFailed, setBulkFailed] = useState(false);
  const saveState = useAutosave(data, saveDraft);

  const calc = useMemo(() => calculatePayStub(data.earnings, data.deductions), [data.earnings, data.deductions]);
  const problems = useMemo(() => validatePayStub(data), [data]);
  const inHistory = useMemo(() => {
    const current = JSON.stringify(migratePayStubData(data));
    return history.some((entry) => JSON.stringify(entry.data) === current);
  }, [data, history]);

  const { employer, employee, payPeriod, settings } = data;
  const setEmployer = (payload: Partial<EmployerInfo>) => dispatch({ type: "SET_EMPLOYER", payload });
  const setEmployee = (payload: Partial<EmployeeInfo>) => dispatch({ type: "SET_EMPLOYEE", payload });
  const setPeriod = (payload: Partial<PayPeriod>) => dispatch({ type: "SET_PAY_PERIOD", payload });
  const set = (payload: Partial<PayStubSettings>) => dispatch({ type: "SET_SETTINGS", payload });
  const money = (amount: number) => formatCurrency(amount, settings.currency);

  const hasWork =
    !inHistory && Boolean(employee.name.trim() || data.earnings.some((entry) => entry.currentAmount !== 0) || data.deductions.length > 0);

  const store = () => {
    const result = saveToHistory(data);
    if (result) setHistory(loadHistory());
    return result;
  };

  return (
    <>
      <DocumentShell
        noun="pay stub"
        data={data}
        render={renderPayStubPdf}
        fileName={payStubFileName(data)}
        problems={problems}
        saveState={saveState}
        hasWork={hasWork}
        newDescription="This clears the employee, pay and deductions you have now. Employer details stay if you saved them as defaults. Save to history first to keep a copy."
        onNew={() => dispatch({ type: "LOAD", payload: createNewPayStub() })}
        onExported={store}
        history={
          <HistorySheet
            noun="pay stub"
            confirmLoad={hasWork}
            duplicateLabel="Next period for"
            entries={history.map(({ id, updatedAt, data: stub }) => ({
              id,
              title: stub.employee.name || "No name",
              detail: `${formatPeriod(stub)}, net ${formatCurrency(calculatePayStub(stub.earnings, stub.deductions).netPay, stub.settings.currency)}`,
              updatedAt,
            }))}
            onOpenChange={(open) => {
              setBulkFailed(false);
              if (open) setHistory(loadHistory());
            }}
            onSave={() => {
              const result = store();
              if (!result) return { tone: "error", text: "Browser storage is full. Export a backup, then delete some old pay stubs." };
              return { tone: "success", text: result.updated ? "Updated this pay stub in history." : "Saved this pay stub to history." };
            }}
            onLoad={(id) => {
              const entry = history.find((item) => item.id === id);
              if (entry) dispatch({ type: "LOAD", payload: entry.data });
            }}
            onDuplicate={(id) => {
              const entry = history.find((item) => item.id === id);
              if (entry) dispatch({ type: "LOAD", payload: nextPayStub(entry.data) });
            }}
            onDelete={(id) => {
              deleteFromHistory(id);
              setHistory(loadHistory());
            }}
            onExport={() =>
              downloadText(exportJson(history.length > 0 ? history : [wrapCurrent(data)]), `pay-stubs-backup-${todayISO()}.json`, "application/json")
            }
            onImport={(json) => {
              const result = parseImportedJson(json);
              if (!result.success) return { tone: "error", text: result.error };
              const merged = mergeIntoHistory(result.stubs);
              if (!merged) return { tone: "error", text: "Browser storage is full. Delete some old pay stubs and import again." };
              setHistory(loadHistory());
              return { tone: "success", text: `Imported ${merged.added}.${merged.skipped ? ` ${merged.skipped} already here.` : ""}` };
            }}
            extraActions={
              <>
                {history.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      try {
                        const doc = await renderPayStubsPdf(history.map((entry) => entry.data));
                        downloadBlob(doc.output("blob"), `Pay-stubs-${todayISO()}.pdf`);
                        setBulkFailed(false);
                      } catch {
                        setBulkFailed(true);
                      }
                    }}
                  >
                    <Files />
                    All in one PDF
                  </Button>
                )}
                {bulkFailed && <Notice tone="error">The PDF could not be made. Try downloading the pay stubs one at a time.</Notice>}
              </>
            }
          />
        }
      >
        <div className="border-b border-border p-4">
          <Notice>
            For employers recording pay that was really paid. It does not work out tax withholding: enter the amounts from
            your payroll records or accountant. Making up a pay stub to get a loan or a lease is fraud.
          </Notice>
        </div>

        <FormSection title="Employer">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="employer-name" label="Company name" autoComplete="organization" fieldClassName="sm:col-span-2" value={employer.companyName} onChange={(companyName) => setEmployer({ companyName })} />
            <AreaField id="employer-address" label="Address" rows={2} autoComplete="street-address" fieldClassName="sm:col-span-2" value={employer.address} onChange={(address) => setEmployer({ address })} />
            <TextField id="employer-phone" label="Phone" type="tel" autoComplete="tel" value={employer.phone} onChange={(phone) => setEmployer({ phone })} />
            <TextField id="employer-ein" label="EIN (optional)" autoComplete="off" value={employer.ein} onChange={(ein) => setEmployer({ ein })} />
          </div>
          <ImageField label="Logo" hint="PNG, JPEG, WebP or SVG" maxSide={480} value={employer.logoUrl} onChange={(logoUrl) => setEmployer({ logoUrl })} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={() => setDefaultsSaved(saveDefaults(data) ? "yes" : "failed")}>
              Save as my defaults
            </Button>
            <p role="status" className="min-w-0 flex-1 text-xs text-muted-foreground">
              {defaultsSaved === "yes"
                ? "Saved. New pay stubs start with this employer and design."
                : defaultsSaved === "failed"
                  ? "Could not save. Browser storage is full or turned off."
                  : "Fills in the employer and design on every new pay stub."}
            </p>
          </div>
        </FormSection>

        <FormSection title="Employee">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="employee-name" label="Full name" autoComplete="off" fieldClassName="sm:col-span-2" value={employee.name} onChange={(name) => setEmployee({ name })} />
            <AreaField id="employee-address" label="Address" rows={2} autoComplete="off" fieldClassName="sm:col-span-2" value={employee.address} onChange={(address) => setEmployee({ address })} />
            <TextField id="employee-id" label="Employee ID" autoComplete="off" value={employee.employeeId} onChange={(employeeId) => setEmployee({ employeeId })} />
            <TextField id="employee-department" label="Department" autoComplete="off" value={employee.department} onChange={(department) => setEmployee({ department })} />
            <TextField id="employee-ssn" label="SSN, last 4 digits" inputMode="numeric" autoComplete="off" value={employee.ssnLast4} onChange={(value) => setEmployee({ ssnLast4: value.replace(/\D/g, "").slice(0, 4) })} />
          </div>
          <SwitchField label="Print the last 4 digits of the SSN" checked={settings.showSsnLast4} onChange={(showSsnLast4) => set({ showSsnLast4 })} />
          <SavedEmployees data={data} onUse={(saved) => dispatch({ type: "APPLY_ROSTER_EMPLOYEE", payload: saved })} />
        </FormSection>

        <FormSection
          title="Pay period"
          actions={
            <ConfirmButton
              variant="outline"
              when={hasWork}
              title="Go to the next pay period?"
              description="The dates move forward, the amounts stay, and this period is added to the year to date. Save this one to history first if you need it."
              confirmLabel="Go to next period"
              onConfirm={() => dispatch({ type: "LOAD", payload: nextPayStub(data) })}
            >
              <CalendarArrowUp />
              Next period
            </ConfirmButton>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField id="pay-frequency" label="Paid" options={PAY_FREQUENCY_OPTIONS} value={payPeriod.payFrequency} onChange={(payFrequency) => setPeriod({ payFrequency })} />
            <TextField id="pay-date" label="Pay date" type="date" value={payPeriod.payDate} onChange={(payDate) => setPeriod({ payDate })} />
            <TextField id="period-start" label="First day" type="date" value={payPeriod.startDate} onChange={(startDate) => setPeriod({ startDate })} />
            <TextField id="period-end" label="Last day" type="date" value={payPeriod.endDate} onChange={(endDate) => setPeriod({ endDate })} />
          </div>
        </FormSection>

        <FormSection
          title="Earnings"
          actions={<Segmented label="Pay type" value={settings.payType} onValueChange={(payType) => set({ payType })} options={PAY_TYPE_OPTIONS} />}
        >
          {settings.payType === "salary" && (
            <NumberField
              id="annual-salary"
              label="Yearly salary (optional)"
              blankZero
              decimals={2}
              hint={
                settings.annualSalary > 0
                  ? `${money(settings.annualSalary)} ÷ ${payPeriodsPerYear(payPeriod.payFrequency)} pay periods = ${money(salaryPerPeriod(settings.annualSalary, payPeriod.payFrequency))}`
                  : "Fills in the regular pay for one period."
              }
              value={settings.annualSalary}
              onChange={(annualSalary) => set({ annualSalary })}
            />
          )}
          <EarningRows data={data} dispatch={dispatch} />
        </FormSection>

        <FormSection
          title="Taxes and deductions"
          hint="Type an amount, or a percentage to have it follow gross pay. Social Security and Medicare start at 6.2% and 1.45% of gross. That ignores the yearly wage limit and pre-tax benefits, so check them."
        >
          <DeductionRows data={data} dispatch={dispatch} />
          <dl aria-label="Totals" className="grid grid-cols-3 gap-3 rounded-lg bg-muted/60 p-3 text-sm">
            {[
              ["Gross pay", calc.grossPay],
              ["Deductions", calc.totalDeductions],
              ["Net pay", calc.netPay],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-semibold break-words tabular-nums">{money(Number(value))}</dd>
              </div>
            ))}
          </dl>
          {calc.netPay < 0 && <Notice tone="warning">Deductions are higher than gross pay, so net pay is negative.</Notice>}
        </FormSection>

        <FormSection title="Design">
          <TemplatePicker cacheKey="pay-stub" options={TEMPLATE_OPTIONS} value={settings.template} onChange={(template) => set({ template })} renderSample={renderSample} />
          <ColorField label="Accent color" presets={ACCENT_PRESETS} value={settings.accentColor} onChange={(accentColor) => set({ accentColor })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField id="paper-size" label="Paper size" options={PAPER_OPTIONS} value={settings.paperSize} onChange={(paperSize) => set({ paperSize })} />
            <SelectField id="date-format" label="Date format" options={DATE_FORMAT_OPTIONS} value={settings.dateFormat} onChange={(dateFormat) => set({ dateFormat })} />
            <SelectField
              id="currency"
              label="Currency"
              options={CURRENCY_OPTIONS}
              value={settings.currency}
              onChange={(currency) =>
                set({ currency, ...(settings.paperSize === defaultPaperSize(settings.currency) && { paperSize: defaultPaperSize(currency) }) })
              }
            />
          </div>
          <SwitchField label="Show year to date" hint="Changing a current amount moves its year to date by the same amount." checked={settings.showYtd} onChange={(showYtd) => set({ showYtd })} />
        </FormSection>
      </DocumentShell>
      <ToolGuide sections={GUIDE_SECTIONS} />
    </>
  );
}
