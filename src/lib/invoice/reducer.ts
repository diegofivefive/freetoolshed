import type { InvoiceAction, InvoiceData } from "./types";
import { createLineItem } from "./constants";

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function invoiceReducer(state: InvoiceData, action: InvoiceAction): InvoiceData {
  switch (action.type) {
    case "SET_COMPANY":
      return { ...state, company: { ...state.company, ...action.payload } };
    case "SET_CLIENT":
      return { ...state, client: { ...state.client, ...action.payload } };
    case "SET_SETTINGS":
      return { ...state, settings: { ...state.settings, ...action.payload } };
    case "SET_FIELDS":
      return { ...state, ...action.payload };
    case "ADD_LINE_ITEM": {
      const { id, afterId } = action.payload;
      const found = state.lineItems.findIndex((item) => item.id === afterId);
      const index = found === -1 ? state.lineItems.length : found + 1;
      const previous = state.lineItems[index - 1];
      const item = createLineItem(id);
      if (previous) {
        item.unitType = previous.unitType;
        item.taxEnabled = previous.taxEnabled;
        item.taxRate = previous.taxRate;
      }
      return { ...state, lineItems: state.lineItems.toSpliced(index, 0, item) };
    }
    case "REMOVE_LINE_ITEM": {
      const rest = state.lineItems.filter((item) => item.id !== action.payload);
      return { ...state, lineItems: rest.length > 0 ? rest : [createLineItem()] };
    }
    case "UPDATE_LINE_ITEM":
      return {
        ...state,
        lineItems: state.lineItems.map((item) =>
          item.id === action.payload.id ? { ...item, ...action.payload } : item,
        ),
      };
    case "MOVE_LINE_ITEM":
      return { ...state, lineItems: moveItem(state.lineItems, action.payload.from, action.payload.to) };
    case "LOAD":
      return action.payload;
  }
}
