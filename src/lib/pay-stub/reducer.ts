import { moveItem } from "@/lib/invoice/reducer";
import { applyPercentages, periodEnd, salaryPerPeriod, usesHours, withAmount } from "./calculations";
import { createDeduction, createEarning, DEDUCTION_TYPES } from "./constants";
import type { EarningsEntry, PayStubAction, PayStubData } from "./types";

const insertAfter = <T extends { id: string }>(list: T[], item: T, afterId?: string): T[] => {
  const index = list.findIndex((entry) => entry.id === afterId);
  return list.toSpliced(index === -1 ? list.length : index + 1, 0, item);
};

/** Put new earnings in place and refresh what depends on gross pay. */
const withEarnings = (state: PayStubData, earnings: EarningsEntry[]): PayStubData => ({
  ...state,
  earnings,
  deductions: applyPercentages(earnings, state.deductions),
});

/** Write the salary for one period into the first regular row. */
function withSalary(state: PayStubData): PayStubData {
  const { payType, annualSalary } = state.settings;
  if (payType !== "salary" || annualSalary <= 0) return state;
  const amount = salaryPerPeriod(annualSalary, state.payPeriod.payFrequency);
  const target = state.earnings.find((entry) => entry.type === "regular");
  if (!target) return withEarnings(state, [withAmount(createEarning(), amount), ...state.earnings]);
  return withEarnings(state, state.earnings.map((entry) => (entry === target ? withAmount(entry, amount) : entry)));
}

export function payStubReducer(state: PayStubData, action: PayStubAction): PayStubData {
  switch (action.type) {
    case "SET_EMPLOYER":
      return { ...state, employer: { ...state.employer, ...action.payload } };
    case "SET_EMPLOYEE":
      return { ...state, employee: { ...state.employee, ...action.payload } };
    case "SET_PAY_PERIOD": {
      const payPeriod = { ...state.payPeriod, ...action.payload };
      const movesEnd = action.payload.startDate || action.payload.payFrequency;
      if (movesEnd && !action.payload.endDate && payPeriod.startDate) {
        payPeriod.endDate = periodEnd(payPeriod.startDate, payPeriod.payFrequency);
      }
      const next = { ...state, payPeriod };
      return action.payload.payFrequency ? withSalary(next) : next;
    }
    case "SET_SETTINGS": {
      const next = { ...state, settings: { ...state.settings, ...action.payload } };
      if (action.payload.payType === "hourly") {
        return withEarnings(
          next,
          next.earnings.map((entry) =>
            usesHours(entry, "hourly") && entry.hours > 0 ? withAmount(entry, entry.hours * entry.rate) : entry,
          ),
        );
      }
      return action.payload.annualSalary !== undefined || action.payload.payType ? withSalary(next) : next;
    }
    case "ADD_EARNING": {
      const { id, afterId, earningType = "other" } = action.payload;
      const entry = createEarning(id, earningType);
      const regular = state.earnings.find((row) => row.type === "regular");
      if (earningType === "overtime" && regular) entry.rate = Math.round(regular.rate * 150) / 100;
      return { ...state, earnings: insertAfter(state.earnings, entry, afterId) };
    }
    case "REMOVE_EARNING":
      return withEarnings(state, state.earnings.filter((entry) => entry.id !== action.payload));
    case "UPDATE_EARNING":
      return withEarnings(
        state,
        state.earnings.map((entry) => {
          if (entry.id !== action.payload.id) return entry;
          const { currentAmount, ...changes } = action.payload;
          const next = { ...entry, ...changes };
          const affectsAmount = changes.hours !== undefined || changes.rate !== undefined || changes.type !== undefined;
          if (affectsAmount && usesHours(next, state.settings.payType)) return withAmount(next, next.hours * next.rate);
          return currentAmount === undefined ? next : withAmount(next, currentAmount);
        }),
      );
    case "MOVE_EARNING":
      return { ...state, earnings: moveItem(state.earnings, action.payload.from, action.payload.to) };
    case "ADD_DEDUCTION":
      return {
        ...state,
        deductions: insertAfter(state.deductions, createDeduction("other", action.payload.id), action.payload.afterId),
      };
    case "REMOVE_DEDUCTION":
      return { ...state, deductions: state.deductions.filter((entry) => entry.id !== action.payload) };
    case "UPDATE_DEDUCTION": {
      const deductions = state.deductions.map((entry) => {
        if (entry.id !== action.payload.id) return entry;
        const { currentAmount, ...changes } = action.payload;
        const next = { ...entry, ...changes };
        // Typing an amount takes over from the percentage.
        return currentAmount === undefined ? next : withAmount({ ...next, percent: 0 }, currentAmount);
      });
      return { ...state, deductions: applyPercentages(state.earnings, deductions) };
    }
    case "MOVE_DEDUCTION":
      return { ...state, deductions: moveItem(state.deductions, action.payload.from, action.payload.to) };
    case "ADD_USUAL_DEDUCTIONS": {
      const present = new Set(state.deductions.map((entry) => entry.type));
      const added = DEDUCTION_TYPES.filter((type) => type.usual && !present.has(type.value)).map((type) =>
        createDeduction(type.value),
      );
      return { ...state, deductions: applyPercentages(state.earnings, [...state.deductions, ...added]) };
    }
    case "APPLY_ROSTER_EMPLOYEE": {
      const { employee, deductionTemplates } = action.payload;
      const deductions = deductionTemplates.map((template) => ({
        ...createDeduction(template.type),
        ...template,
        ytdAmount: template.currentAmount,
      }));
      return { ...state, employee: { ...employee }, deductions: applyPercentages(state.earnings, deductions) };
    }
    case "LOAD":
      return action.payload;
  }
}
