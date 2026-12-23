import type { InvoiceCalculations, InvoiceSettings, LineItem, TaxLine } from "./types";
import { currencyDecimals } from "./format";

export function calculateInvoice(lineItems: LineItem[], settings: InvoiceSettings): InvoiceCalculations {
  const decimals = currencyDecimals(settings.currency);
  const factor = 10 ** decimals;
  // The small nudge keeps 1.005 from rounding down because of binary fractions.
  const round = (value: number) => {
    const scaled = Math.abs(value) * factor;
    return (Math.sign(value) * Math.round(scaled + 1e-7)) / factor || 0;
  };

  const lineItemTotals = lineItems.map((item) => ({
    id: item.id,
    amount: round(item.quantity * item.unitPrice),
  }));
  const subtotal = round(lineItemTotals.reduce((sum, line) => sum + line.amount, 0));

  const wantedDiscount =
    settings.discountType === "percentage"
      ? subtotal * (Math.min(settings.discountValue, 100) / 100)
      : settings.discountValue;
  const discountAmount = round(Math.min(Math.max(wantedDiscount, 0), Math.max(subtotal, 0)));
  const shipping = round(Math.max(settings.shipping, 0));

  // A discount before tax lowers the taxed amount of every line by the same share.
  const share = settings.discountBeforeTax && subtotal > 0 ? 1 - discountAmount / subtotal : 1;
  const taxedByRate = new Map<number, number>();
  const addTaxed = (rate: number, amount: number) => {
    if (rate > 0) taxedByRate.set(rate, (taxedByRate.get(rate) ?? 0) + amount);
  };
  lineItems.forEach((item, i) => {
    if (item.taxEnabled) {
      addTaxed(item.taxRate > 0 ? item.taxRate : settings.taxRate, lineItemTotals[i].amount * share);
    }
  });
  if (settings.shippingTaxable) addTaxed(settings.taxRate, shipping);

  const taxLines: TaxLine[] = [...taxedByRate]
    .map(([rate, amount]) => ({
      rate,
      amount: round(
        settings.pricesIncludeTax ? (amount * rate) / (100 + rate) : (amount * rate) / 100,
      ),
    }))
    .filter((line) => line.amount !== 0)
    .sort((a, b) => b.rate - a.rate);
  const totalTax = round(taxLines.reduce((sum, line) => sum + line.amount, 0));

  const grandTotal = round(
    subtotal - discountAmount + shipping + (settings.pricesIncludeTax ? 0 : totalTax),
  );

  const amountPaid =
    settings.documentType === "receipt"
      ? settings.amountPaid > 0
        ? round(settings.amountPaid)
        : grandTotal
      : settings.documentType === "invoice"
        ? round(Math.max(settings.amountPaid, 0))
        : 0;

  return {
    lineItemTotals,
    subtotal,
    discountAmount,
    shipping,
    taxLines,
    totalTax,
    grandTotal,
    amountPaid,
    balanceDue: round(grandTotal - amountPaid),
  };
}
