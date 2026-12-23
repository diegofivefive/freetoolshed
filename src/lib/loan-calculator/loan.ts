export interface LoanInput {
  principal: number;
  /** Yearly rate in percent, e.g. 6.5. */
  annualRate: number;
  months: number;
  /** Month of the first payment, as year and 0-based month. */
  firstPayment: { year: number; month: number };
  extraMonthly: number;
  extraYearly: number;
  /** One-off extra payment, made with payment number `oneTimeAt` (1-based). */
  oneTime: number;
  oneTimeAt: number;
}

export interface Payment {
  number: number;
  year: number;
  /** 0 to 11 */
  month: number;
  payment: number;
  extra: number;
  interest: number;
  principal: number;
  balance: number;
}

export interface Schedule {
  /** The regular monthly payment. */
  monthly: number;
  payments: Payment[];
  totalInterest: number;
  totalPaid: number;
}

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** The payment that clears the loan in `months` equal payments. */
export function monthlyPayment(principal: number, annualRate: number, months: number): number {
  const rate = annualRate / 1200;
  if (rate === 0) return cents(principal / months);
  return cents((principal * rate) / -Math.expm1(-months * Math.log1p(rate)));
}

/**
 * Pay the loan down month by month, rounding interest to the cent as lenders do.
 * The last payment takes up the rounding, and extra payments end the loan early.
 */
export function buildSchedule(input: LoanInput): Schedule {
  const { principal, annualRate, months, firstPayment } = input;
  const monthly = monthlyPayment(principal, annualRate, months);
  const payments: Payment[] = [];
  let balance = cents(principal);
  let totalInterest = 0;
  let totalPaid = 0;
  for (let number = 1; balance > 0 && number <= months; number++) {
    const interest = cents((balance * annualRate) / 1200);
    const owed = cents(balance + interest);
    const payment = number === months ? owed : Math.min(monthly, owed);
    const planned =
      input.extraMonthly + (number % 12 === 0 ? input.extraYearly : 0) + (number === input.oneTimeAt ? input.oneTime : 0);
    const extra = cents(Math.min(Math.max(0, planned), owed - payment));
    balance = cents(owed - payment - extra);
    totalInterest = cents(totalInterest + interest);
    totalPaid = cents(totalPaid + payment + extra);
    const index = firstPayment.month + number - 1;
    payments.push({
      number,
      year: firstPayment.year + Math.floor(index / 12),
      month: index % 12,
      payment,
      extra,
      interest,
      principal: cents(payment + extra - interest),
      balance,
    });
  }
  return { monthly, payments, totalInterest, totalPaid };
}

export interface YearTotal {
  year: number;
  payments: Payment[];
  paid: number;
  interest: number;
  principal: number;
  balance: number;
}

export function groupByYear(payments: Payment[]): YearTotal[] {
  const years: YearTotal[] = [];
  for (const payment of payments) {
    let current = years[years.length - 1];
    if (current?.year !== payment.year) {
      current = { year: payment.year, payments: [], paid: 0, interest: 0, principal: 0, balance: 0 };
      years.push(current);
    }
    current.payments.push(payment);
    current.paid = cents(current.paid + payment.payment + payment.extra);
    current.interest = cents(current.interest + payment.interest);
    current.principal = cents(current.principal + payment.principal);
    current.balance = payment.balance;
  }
  return years;
}

export const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function scheduleCsv(payments: Payment[]): string {
  const lines = payments.map((p) =>
    [
      p.number,
      `${p.year}-${String(p.month + 1).padStart(2, "0")}`,
      ...[p.payment, p.extra, p.interest, p.principal, p.balance].map((value) => value.toFixed(2)),
    ].join(","),
  );
  return ["Number,Month,Payment,Extra,Interest,Principal,Balance", ...lines].join("\r\n");
}

/** "2 years 3 months" */
export function formatMonths(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const part = (count: number, unit: string) => (count ? `${count} ${unit}${count === 1 ? "" : "s"}` : "");
  return [part(years, "year"), part(rest, "month")].filter(Boolean).join(" ") || "0 months";
}

/** Read an amount such as "$350,000" or "350k". NaN when it isn't one. */
export function readAmount(text: string): number {
  const match = /^[^\d.-]*(-?\d[\d,\s]*(?:\.\d*)?|-?\.\d+)\s*(k|m)?\s*%?$/i.exec(text.trim());
  if (!match) return NaN;
  const scale = { k: 1e3, m: 1e6 }[(match[2] ?? "").toLowerCase()] ?? 1;
  return Number(match[1].replace(/[,\s]/g, "")) * scale;
}
