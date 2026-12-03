"use client";

import { useOptimistic, useTransition } from "react";
import { togglePinnedCompany } from "@/lib/sidebar-actions";
import { PinI } from "./icons";

/** "Fijar en el menú": deja la empresa a un clic en el menú lateral del superadmin. */
export default function PinCompanyButton({ companyId, pinned }: { companyId: number; pinned: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(pinned);
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      className="btn-text"
      aria-pressed={optimistic}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          setOptimistic(!optimistic);
          await togglePinnedCompany(companyId);
        })
      }
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        border: "none",
        background: "none",
        cursor: "pointer",
        fontSize: 13.5,
        fontWeight: 600,
        color: optimistic ? "#0C5C7D" : "#4C6570",
        padding: "6px 4px",
      }}
    >
      <PinI />
      {optimistic ? "Fijada en el menú" : "Fijar en el menú"}
    </button>
  );
}
