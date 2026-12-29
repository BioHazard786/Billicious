import { PaperPlaneRightIcon, TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { EntityAvatar } from "@/components/entity-avatar";
import { useCurrentGroup } from "@/components/group-context";
import { ListHeading } from "@/components/page";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { toast } from "@/components/ui/toast";
import { describeError } from "@/lib/api";
import { MAX_COMMENT } from "@/lib/ops";
import { showTime } from "@/lib/show-date";
import { addComment, deleteComment } from "@/lib/store/actions";
import { useStore } from "@/lib/store/hooks";
import type { Expense } from "@/lib/store/store";

const fail = (error: unknown) => toast.add({ title: describeError(error), type: "error" });

/** What people say about one expense. Works offline, like the expense itself. */
export const ExpenseComments = ({ expense }: { expense: Expense }) => {
  const store = useStore();
  const { members } = useCurrentGroup();
  const [text, setText] = useState("");

  const send = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim()) return;
    addComment(store, expense, text.trim()).catch((error: unknown) => {
      setText(text);
      fail(error);
    });
    setText("");
  };

  return (
    <section className="mt-8">
      <ListHeading>Comments</ListHeading>
      <ul className="mt-4 flex flex-col gap-4 empty:hidden">
        {expense.comments.map(({ at, id, text: said, userId }) => {
          const author = [...members.values()].find((member) => member.userId === userId);
          const isMine = userId === store.user.id;
          return (
            <li className="flex gap-3" key={id}>
              <EntityAvatar className="size-9" id={userId} image={author?.image} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {isMine ? "You" : (author?.name ?? "Someone")}
                  </span>{" "}
                  {showTime(at)}
                </p>
                <p className="break-words whitespace-pre-line">{said}</p>
              </div>
              {isMine ? (
                <Button
                  aria-label={`Delete your comment “${said}”`}
                  onClick={() => void deleteComment(store, expense, id).catch(fail)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <TrashIcon />
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {/* Half a comment is no reason to keep the overlay from closing. */}
      <form className="mt-4" data-quick onSubmit={send}>
        <InputGroup>
          <InputGroupInput
            aria-label="Write a comment"
            autoComplete="off"
            maxLength={MAX_COMMENT}
            onChange={(event) => setText(event.currentTarget.value)}
            placeholder="Write a comment"
            value={text}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton aria-label="Send" size="icon-sm" type="submit" variant="default">
              <PaperPlaneRightIcon weight="fill" />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
    </section>
  );
};
