"use client";

import { useState } from "react";
import { Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { MoreOptions } from "@/components/shared/document/fields";
import { deleteFromRoster, loadRoster, saveToRoster } from "@/lib/pay-stub/storage";
import type { PayStubData, RosterEmployee } from "@/lib/pay-stub/types";

export function SavedEmployees({ data, onUse }: { data: PayStubData; onUse: (employee: RosterEmployee) => void }) {
  const [roster, setRoster] = useState(loadRoster);
  const [message, setMessage] = useState("");
  const name = data.employee.name.trim();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={!name}
          onClick={() => {
            const ok = saveToRoster(data.employee, data.deductions);
            setRoster(loadRoster());
            setMessage(ok ? `Saved ${name}.` : "Could not save. Browser storage is full or turned off.");
          }}
        >
          <UserPlus />
          Save employee
        </Button>
        <p role="status" className="min-w-0 flex-1 text-xs text-muted-foreground">
          {message || "Keeps their details and deductions in this browser for next time."}
        </p>
      </div>
      {roster.length > 0 && (
        <MoreOptions label={`Saved employees (${roster.length})`}>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {roster.map((entry) => (
              <li key={entry.id} className="flex items-center gap-2 p-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium">{entry.employee.name}</span>
                  {entry.employee.employeeId && <span className="text-muted-foreground"> {entry.employee.employeeId}</span>}
                </span>
                <ConfirmButton
                  variant="outline"
                  size="sm"
                  aria-label={`Use ${entry.employee.name}`}
                  when={data.deductions.some((deduction) => deduction.currentAmount !== 0) || Boolean(name && name !== entry.employee.name)}
                  title={`Switch to ${entry.employee.name}?`}
                  description="This replaces the employee and deductions on the current pay stub."
                  confirmLabel="Switch employee"
                  onConfirm={() => onUse(entry)}
                >
                  Use
                </ConfirmButton>
                <ConfirmButton
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${entry.employee.name}`}
                  title={`Delete ${entry.employee.name}?`}
                  description="Their saved details are removed from this browser. Pay stubs in history stay."
                  confirmLabel="Delete"
                  onConfirm={() => {
                    deleteFromRoster(entry.id);
                    setRoster(loadRoster());
                    setMessage("");
                  }}
                >
                  <Trash2 />
                </ConfirmButton>
              </li>
            ))}
          </ul>
        </MoreOptions>
      )}
    </div>
  );
}
