"use client";

import { useMutation } from "convex/react";
import { List } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

type ApplicationTaskType = "document" | "action" | "reminder";

export function TaskDialog({
  applicationId,
  open,
  onOpenChange,
}: {
  applicationId: Id<"applications">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [title, setTitle] = useState("");
  const [type, setType] = useState<ApplicationTaskType>("action");
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState("");
  const createTask = useMutation(api.applications.createTask);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!title.trim()) {
      setError("Task title is required.");
      return;
    }
    const parsedDue = dueAt ? new Date(dueAt).getTime() : undefined;
    try {
      await createTask({
        applicationId,
        title: title.trim(),
        type,
        dueAt: parsedDue,
      });
      onOpenChange(false);
      setTitle("");
      setDueAt("");
    } catch {
      setError("Could not create task. Try again.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold">
            Add task
          </DialogTitle>
          <DialogDescription>
            Track a step needed to complete this application.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Request transcript"
              required
            />
          </div>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="task-type">Type</Label>
              <Select
                value={type}
                onValueChange={(value) => setType(value as ApplicationTaskType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[
                    { label: "Document", value: "document" },
                    { label: "Action", value: "action" },
                    { label: "Reminder", value: "reminder" },
                  ].map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-due">Due date</Label>
              <Input
                id="task-due"
                type="date"
                value={dueAt}
                onChange={(event) => setDueAt(event.target.value)}
              />
            </div>
          </div>
          {error && <p className="text-sm text-not-eligible">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!title.trim()}>
              <List className="size-4 mr-2" />
              Create task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
