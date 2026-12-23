import type { PayStubData } from "./types";

export interface PayStubProblem {
  /** id of the form control to focus. */
  fieldId: string;
  message: string;
}

export const rowFieldId = (kind: "earning" | "deduction", id: string, field: string) => `${kind}-${id}-${field}`;

export function validatePayStub({ employer, employee, payPeriod, earnings, deductions }: PayStubData): PayStubProblem[] {
  const problems: PayStubProblem[] = [];
  const need = (ok: unknown, fieldId: string, message: string) => {
    if (!ok) problems.push({ fieldId, message });
  };
  need(employer.companyName.trim(), "employer-name", "Add the employer's name");
  need(employee.name.trim(), "employee-name", "Add the employee's name");
  need(payPeriod.startDate, "period-start", "Set the first day of the pay period");
  need(payPeriod.endDate, "period-end", "Set the last day of the pay period");
  if (payPeriod.startDate && payPeriod.endDate) {
    need(payPeriod.endDate >= payPeriod.startDate, "period-end", "The pay period ends before it starts");
  }
  need(payPeriod.payDate, "pay-date", "Set the pay date");
  need(earnings.length > 0, "add-earning", "Add at least one earning");
  earnings.forEach((entry, i) =>
    need(entry.label.trim(), rowFieldId("earning", entry.id, "label"), `Name earning ${i + 1}`),
  );
  deductions.forEach((entry, i) =>
    need(entry.label.trim(), rowFieldId("deduction", entry.id, "label"), `Name deduction ${i + 1}`),
  );
  return problems;
}
