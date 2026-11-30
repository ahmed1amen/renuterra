"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addOpportunityNote } from "@/features/crm";
import type { Opportunity } from "@/mocks";
import { UserChip } from "../../../components";
import { formatDateTime } from "../../../utils";

/** Append-only notes, stamped with time and author (docs/product/crm.md section 3). */
export function NotesCard({ opp }: { opp: Opportunity }) {
  const id = useId();
  const [text, setText] = useState("");
  // Newest first. Notes never move, so their position is a stable key.
  const notes = opp.notes.map((note, seq) => ({ note, seq })).reverse();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const note = text.trim();
    if (!note) return;
    addOpportunityNote(opp, note);
    setText("");
    toast.success("Note added");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notes</CardTitle>
        <CardDescription>
          Notes are never edited or removed, only added.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={submit} className="space-y-2">
          <Label htmlFor={`${id}-note`} className="sr-only">
            Add note
          </Label>
          <Textarea
            id={`${id}-note`}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a note for the team…"
          />
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={!text.trim()}>
              Add note
            </Button>
          </div>
        </form>

        {notes.length ? (
          <ol className="border-border space-y-4 border-s ps-4">
            {notes.map(({ note, seq }) => (
              <li key={seq} className="relative space-y-1">
                <span
                  aria-hidden
                  className="bg-border absolute top-1.5 -start-[1.3rem] size-2 rounded-full"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <UserChip userId={note.byId} className="text-xs" />
                  <time
                    dateTime={note.at}
                    className="text-muted-foreground text-xs"
                  >
                    {formatDateTime(note.at)}
                  </time>
                </div>
                <p className="text-sm whitespace-pre-wrap">{note.text}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground text-sm">No notes yet.</p>
        )}
      </CardContent>
    </Card>
  );
}
