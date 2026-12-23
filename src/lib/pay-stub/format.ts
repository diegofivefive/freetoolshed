import { formatCurrency } from "@/lib/invoice/format";
import { formatISODate } from "@/lib/document/dates";
import type { DateFormatPreference, PayStubData } from "./types";

export { formatCurrency };

export const formatDate = (iso: string, preference: DateFormatPreference = "MM/DD/YYYY") =>
  formatISODate(iso, preference);

export const formatPeriod = ({ payPeriod, settings }: PayStubData) =>
  [payPeriod.startDate, payPeriod.endDate]
    .filter(Boolean)
    .map((date) => formatDate(date, settings.dateFormat))
    .join(" to ");
