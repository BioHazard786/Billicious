import {
  ArrowUUpLeftIcon,
  CameraIcon,
  HandCoinsIcon,
  MicrophoneIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { useGroupId } from "@/components/group-context";
import { SHORTCUTS, Shortcut } from "@/components/shortcut";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { placeInFan, pointedAt } from "@/lib/fan";
import { startWith, type Start } from "@/lib/start-with";
import { cn } from "@/lib/utils";

/** What the plus button does: Quick add, and four ways to start further along. */
const usePlus = () => {
  const navigate = useNavigate();
  const groupId = useGroupId();
  const camera = useRef<HTMLInputElement>(null);

  const add = (start: Start = {}) => {
    startWith(start);
    void navigate({ search: { open: "add" }, to: "." });
  };
  const settle = () =>
    void navigate(
      groupId
        ? { params: { groupId }, to: "/groups/$groupId/settle" }
        : { search: { open: "settle" }, to: "." },
    );
  return {
    actions: [
      { icon: CameraIcon, label: "Scan", run: () => camera.current?.click() },
      { icon: MicrophoneIcon, label: "Speak", run: () => add({ speak: true }) },
      { icon: ArrowUUpLeftIcon, label: "Refund", run: () => add({ isRefund: true }) },
      { icon: HandCoinsIcon, label: "Settle up", run: settle },
    ],
    add: () => add(),
    /** Must be on the page for "Scan" to work. */
    camera: (
      <input
        accept="image/*"
        aria-label="Photo of a receipt"
        className="hidden"
        onChange={(event) => {
          const photo = event.currentTarget.files?.[0];
          // Lets the same photo be picked again.
          event.currentTarget.value = "";
          if (photo) add({ photo });
        }}
        ref={camera}
        type="file"
      />
    ),
  };
};

/** In the sidebar. A right click, or the menu key, shows the other ways to start. */
export const SidebarPlus = () => {
  const { actions, add, camera } = usePlus();
  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger
          render={<Button aria-keyshortcuts={SHORTCUTS.add} onClick={add} size="lg" />}
        >
          <PlusIcon data-icon="inline-start" weight="bold" />
          Add expense
          <Shortcut className="bg-forest/10 text-current" name="add" />
        </ContextMenuTrigger>
        <ContextMenuContent>
          {actions.map(({ icon: Icon, label, run }) => (
            <ContextMenuItem key={label} onClick={run}>
              <Icon weight="bold" />
              {label}
            </ContextMenuItem>
          ))}
        </ContextMenuContent>
      </ContextMenu>
      {camera}
    </>
  );
};

/** How long to hold, in milliseconds. */
const HOLD = 330;
/** A thumb is never quite still. Further than this it wants something else. */
const SLIP = 12;

/**
 * On phones. A tap opens Quick add. Holding it fans out the other ways to start: slide to one and let
 * go, or let go at once and tap one.
 */
export const PlusButton = () => {
  const { actions, add, camera } = usePlus();
  const [isOpen, setIsOpen] = useState(false);
  const [aimed, setAimed] = useState<number | null>(null);
  const plus = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  /** The finger on the plus, from touching it until letting go. */
  const press = useRef<{ hasAimed: boolean; timer: number; x: number; y: number } | null>(null);
  /** Letting go after holding also clicks. */
  const ignoresClick = useRef(false);

  useEffect(() => () => clearTimeout(press.current?.timer), []);

  const close = () => {
    setIsOpen(false);
    setAimed(null);
  };
  const letGo = () => {
    clearTimeout(press.current?.timer);
    press.current = null;
  };
  /** Stays open until something is tapped. */
  const keepOpen = () => {
    setIsOpen(true);
    setAimed(null);
    requestAnimationFrame(() => first.current?.focus({ preventScroll: true }));
  };

  return (
    <div
      className="relative size-15"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !isOpen) return;
        close();
        plus.current?.focus();
      }}
    >
      {isOpen ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-10 bg-background/85 backdrop-blur-xs motion-safe:animate-in motion-safe:duration-150 motion-safe:fade-in"
          onClick={close}
        />
      ) : null}
      <Button
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close" : "Add expense"}
        className="relative z-20 size-15 touch-none shadow-lg shadow-black/10 [-webkit-touch-callout:none]"
        onClick={() => {
          if (ignoresClick.current) ignoresClick.current = false;
          else if (isOpen) close();
          else add();
        }}
        onContextMenu={(event) => {
          // Android also sends this while holding. The menu key and a right click come without a press.
          event.preventDefault();
          if (!press.current) keepOpen();
        }}
        onPointerCancel={() => {
          letGo();
          close();
        }}
        onPointerDown={(event) => {
          ignoresClick.current = false;
          if (event.button !== 0 || !event.isPrimary || isOpen) return;
          // Keeps following the finger when it leaves the button.
          event.currentTarget.setPointerCapture(event.pointerId);
          const box = event.currentTarget.getBoundingClientRect();
          press.current = {
            hasAimed: false,
            timer: window.setTimeout(() => {
              ignoresClick.current = true;
              setIsOpen(true);
              navigator.vibrate?.(12);
            }, HOLD),
            x: box.x + box.width / 2,
            y: box.y + box.height / 2,
          };
        }}
        onPointerMove={(event) => {
          const now = press.current;
          if (!now) return;
          const from = { x: event.clientX - now.x, y: event.clientY - now.y };
          if (isOpen) {
            const next = pointedAt(from, actions.length);
            if (next !== null) now.hasAimed = true;
            setAimed(next);
          } else if (Math.hypot(from.x, from.y) > event.currentTarget.offsetWidth / 2 + SLIP) {
            letGo();
          }
        }}
        onPointerUp={() => {
          const now = press.current;
          letGo();
          if (!now || !isOpen) return;
          if (aimed !== null) {
            close();
            // Here and not later: the camera only opens in answer to a touch.
            actions[aimed]?.run();
          } else if (now.hasAimed) close();
          else keepOpen();
        }}
        ref={plus}
        size="icon-lg"
      >
        <PlusIcon
          className={cn("transition-transform duration-200", isOpen && "rotate-45")}
          weight="bold"
        />
      </Button>
      {isOpen ? (
        <div aria-label="More ways to add" role="group">
          {actions.map(({ icon: Icon, label, run }, index) => {
            const { x, y } = placeInFan(index, actions.length);
            return (
              <button
                className="group absolute top-1/2 left-1/2 z-20 -mt-7 -ml-7 flex w-14 flex-col items-center gap-1 text-xs font-semibold outline-none select-none motion-safe:animate-in motion-safe:duration-200 motion-safe:ease-out motion-safe:zoom-in-50 motion-safe:fade-in"
                data-aimed={index === aimed || undefined}
                key={label}
                onClick={() => {
                  close();
                  run();
                }}
                ref={index === 0 ? first : undefined}
                style={{ translate: `${x}px ${y}px` }}
                type="button"
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-lime text-forest shadow-lg shadow-black/10 transition group-focus-visible:ring-3 group-focus-visible:ring-ring group-active:bg-foreground group-active:text-background group-data-aimed:scale-125 group-data-aimed:bg-foreground group-data-aimed:text-background">
                  <Icon className="size-6" weight="bold" />
                </span>
                <span className="whitespace-nowrap group-data-aimed:opacity-0">{label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      {/* Over the thumb, which hides the names. */}
      {isOpen && aimed !== null ? (
        <p
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-72 z-20 text-center type-display text-5xl"
        >
          {actions[aimed]?.label}
        </p>
      ) : null}
      {camera}
    </div>
  );
};
