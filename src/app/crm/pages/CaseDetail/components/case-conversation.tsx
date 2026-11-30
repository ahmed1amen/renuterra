"use client";

import {
  CircleCheck,
  Lock,
  MessageSquareQuote,
  PhoneIncoming,
} from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { CASE_ORIGIN, UserChip } from "@/app/crm/components";
import { formatDateTime, formatRelative } from "@/app/crm/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { addCaseComment } from "@/features/crm";
import { cn } from "@/lib/utils";
import type { CaseComment, SupportCase } from "@/mocks";

/**
 * The case's timeline: opened, each comment (an internal note or a customer
 * reply, docs/product/crm.md section 7), resolved; then a box to add one.
 */
export function CaseConversation({
  supportCase,
}: {
  supportCase: SupportCase;
}) {
  const replies = supportCase.comments.filter((c) => c.customerReply).length;
  const notes = supportCase.comments.length - replies;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Conversation</CardTitle>
        <CardDescription>
          {notes} internal {notes === 1 ? "note" : "notes"}, {replies} customer{" "}
          {replies === 1 ? "reply" : "replies"}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ol className="space-y-3">
          <Event
            icon={PhoneIncoming}
            at={supportCase.createdAt}
            text={`Opened by ${CASE_ORIGIN[supportCase.origin].toLowerCase()}${
              supportCase.callerName ? ` from ${supportCase.callerName}` : ""
            }`}
          />
          {supportCase.comments.map((comment) => (
            <Comment
              key={comment.id}
              comment={comment}
              callerName={supportCase.callerName}
            />
          ))}
          {supportCase.resolvedAt ? (
            <Event
              icon={CircleCheck}
              at={supportCase.resolvedAt}
              text={supportCase.status === "closed" ? "Closed" : "Resolved"}
            />
          ) : null}
        </ol>
        <AddComment supportCase={supportCase} />
      </CardContent>
    </Card>
  );
}

function Event({
  icon: Icon,
  at,
  text,
}: {
  icon: typeof Lock;
  at: string;
  text: string;
}) {
  return (
    <li className="text-muted-foreground flex items-center gap-2 text-xs">
      <Icon className="size-3.5" aria-hidden />
      <span>{text}</span>
      <span aria-hidden>·</span>
      <time dateTime={at} title={formatDateTime(at)}>
        {formatRelative(at)}
      </time>
    </li>
  );
}

function Comment({
  comment,
  callerName,
}: {
  comment: CaseComment;
  callerName: string;
}) {
  const reply = comment.customerReply;
  const Icon = reply ? MessageSquareQuote : Lock;
  return (
    <li
      className={cn(
        "space-y-2 rounded-lg border p-3",
        reply ? "border-info/30 bg-info-bg ms-8" : "bg-muted/40 me-8",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-xs font-medium",
            reply ? "text-info" : "text-muted-foreground",
          )}
        >
          <Icon className="size-3.5" aria-hidden />
          {reply
            ? `Customer reply${callerName ? ` from ${callerName}` : ""}`
            : "Internal note"}
        </span>
        <time
          dateTime={comment.at}
          title={formatDateTime(comment.at)}
          className="text-muted-foreground text-xs"
        >
          {formatDateTime(comment.at)}
        </time>
      </div>
      <p className="text-sm whitespace-pre-line">{comment.text}</p>
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
        {reply ? "Logged by" : "By"}
        <UserChip userId={comment.byId} />
      </p>
    </li>
  );
}

function AddComment({ supportCase }: { supportCase: SupportCase }) {
  const id = useId();
  const [text, setText] = useState("");
  const [customerReply, setCustomerReply] = useState(false);
  const ready = text.trim() !== "";

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    addCaseComment(supportCase, text.trim(), customerReply);
    toast.success(customerReply ? "Customer reply logged" : "Note added", {
      description: supportCase.number,
    });
    setText("");
    setCustomerReply(false);
  }

  return (
    <form onSubmit={submit} className="space-y-2 border-t pt-4">
      <Label htmlFor={`${id}-text`}>
        {customerReply ? "Log a customer reply" : "Add an internal note"}
      </Label>
      <Textarea
        id={`${id}-text`}
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={
          customerReply
            ? "What the customer said, in their words…"
            : "What you did or found out. Only the team sees notes."
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <Switch
            id={`${id}-reply`}
            checked={customerReply}
            onCheckedChange={(checked) => setCustomerReply(checked)}
          />
          <Label htmlFor={`${id}-reply`} className="font-normal">
            Customer reply
          </Label>
        </span>
        <Button type="submit" size="sm" disabled={!ready}>
          {customerReply ? "Log reply" : "Add note"}
        </Button>
      </div>
    </form>
  );
}
