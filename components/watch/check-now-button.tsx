"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CheckNowButton() {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="outline"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        try {
          const res = await fetch("/api/watch/refresh", { method: "POST" });
          if (!res.ok) throw new Error("Request failed");
          toast.success(
            "Watch refresh queued. Changes will appear here if sources changed.",
          );
        } catch {
          toast.error("Could not queue a watch refresh.");
        } finally {
          setLoading(false);
        }
      }}
    >
      <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} />
      Check now
    </Button>
  );
}
