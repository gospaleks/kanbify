import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

import { Avatar, AvatarFallback, AvatarGroup } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

/*
 * The board on the login and register pages: a small, scripted copy of a
 * Kanbify board. Once, shortly after the page loads, a teammate's cursor picks
 * a card up from "In progress" and drops it in "Done", and the board records
 * it — what every member of a real board sees when someone else moves a card.
 *
 * Purely illustrative (aria-hidden); the heading next to it says the same in
 * words. With reduced motion it renders the finished state.
 */

type ColumnId = 'todo' | 'doing' | 'done';

type DemoCard = {
  id: string;
  title: string;
  tag: string;
  due?: string;
  assignee?: string;
};

type Columns = Record<ColumnId, DemoCard[]>;

const COLUMNS: { id: ColumnId; title: string }[] = [
  { id: 'todo', title: 'To do' },
  { id: 'doing', title: 'In progress' },
  { id: 'done', title: 'Done' },
];

// The cards are Kanbify's own features, as the board that built it.
const INITIAL: Columns = {
  todo: [
    {
      id: 'notify',
      title: 'Notify assignees when a card changes',
      tag: 'Notifications',
      due: 'Dec 18',
    },
    { id: 'filter', title: 'Filter cards by tag', tag: 'Board' },
  ],
  doing: [
    {
      id: 'history',
      title: 'Record card history',
      tag: 'Backend',
      due: 'Dec 9',
      assignee: 'A',
    },
    {
      id: 'chat',
      title: 'Chat on every board',
      tag: 'Realtime',
      assignee: 'M',
    },
  ],
  done: [
    {
      id: 'drag',
      title: 'Drag cards between columns',
      tag: 'Board',
      assignee: 'J',
    },
    { id: 'rooms', title: 'One socket.io room per board', tag: 'Realtime' },
    {
      id: 'refresh',
      title: 'Keep sessions with refresh tokens',
      tag: 'Auth',
      assignee: 'A',
    },
  ],
};

const MEMBERS = ['A', 'M', 'J'];

const MOVE = {
  cardId: 'history',
  from: 'doing',
  to: 'done',
  who: 'Ana',
} as const;

const MOVED_TITLE = INITIAL[MOVE.from].find((c) => c.id === MOVE.cardId)!.title;

const EASE = 'cubic-bezier(0.22, 0.8, 0.24, 1)';
const LIFT = 'translateY(-4px) rotate(-1.5deg) scale(1.03)';
const SHADOW_REST = '0 0 0 0 oklch(0 0 0 / 0)';
const SHADOW_LIFT = '0 18px 36px -14px oklch(0.3 0.15 277 / 0.5)';

// Where the cursor's tip sits on a card, as a fraction of its size.
const GRIP = { x: 0.64, y: 0.58 };

function moveCard(columns: Columns): Columns {
  const card = columns[MOVE.from].find((c) => c.id === MOVE.cardId);
  if (!card) return columns;
  return {
    ...columns,
    [MOVE.from]: columns[MOVE.from].filter((c) => c.id !== MOVE.cardId),
    [MOVE.to]: [card, ...columns[MOVE.to]],
  };
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const LiveBoard = ({ className }: { className?: string }) => {
  const [reduced] = useState(prefersReducedMotion);
  const [columns, setColumns] = useState<Columns>(() =>
    reduced ? moveCard(INITIAL) : INITIAL,
  );
  const [recorded, setRecorded] = useState(reduced);

  const boardRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const cardEls = useRef(new Map<string, HTMLDivElement>());
  const rectsBeforeMove = useRef<Map<string, DOMRect> | null>(null);

  // The script: the cursor arrives, the card moves, the board records it.
  useEffect(() => {
    if (reduced) return;
    const board = boardRef.current;
    const cursor = cursorRef.current;
    if (!board || !cursor) return;

    const timers: number[] = [];
    const at = (ms: number, step: () => void) =>
      timers.push(window.setTimeout(step, ms));

    at(900, () => {
      const card = cardEls.current.get(MOVE.cardId);
      if (!card) return;
      const from = board.getBoundingClientRect();
      const tip = gripPoint(board, card.getBoundingClientRect());
      cursor.animate(
        [
          {
            transform: `translate(${from.width + 24}px, ${from.height * 0.8}px)`,
            opacity: 0,
          },
          { opacity: 1, offset: 0.3 },
          { transform: `translate(${tip.x}px, ${tip.y}px)`, opacity: 1 },
        ],
        { duration: 900, easing: EASE, fill: 'forwards' },
      );
    });

    at(2000, () => {
      const rects = new Map<string, DOMRect>();
      cardEls.current.forEach((el, id) =>
        rects.set(id, el.getBoundingClientRect()),
      );
      rectsBeforeMove.current = rects;
      setColumns(moveCard);
    });

    at(3300, () => setRecorded(true));

    at(3700, () => {
      const card = cardEls.current.get(MOVE.cardId);
      if (!card) return;
      const tip = gripPoint(board, card.getBoundingClientRect());
      cursor.animate(
        [
          { transform: `translate(${tip.x}px, ${tip.y}px)`, opacity: 1 },
          {
            transform: `translate(${tip.x + 56}px, ${tip.y + 40}px)`,
            opacity: 0,
          },
        ],
        { duration: 700, easing: 'ease-in', fill: 'forwards' },
      );
    });

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [reduced]);

  // FLIP: after a move, start every card from where it was and let it slide
  // to where the new layout put it. The moved card lifts and the cursor
  // carries it; the cards around it make room.
  useLayoutEffect(() => {
    const before = rectsBeforeMove.current;
    const board = boardRef.current;
    const cursor = cursorRef.current;
    if (!before || !board || !cursor) return;
    rectsBeforeMove.current = null;

    cardEls.current.forEach((el, id) => {
      const first = before.get(id);
      if (!first) return;
      const last = el.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;

      if (id === MOVE.cardId) {
        const from = gripPoint(board, first);
        const to = gripPoint(board, last);
        const duration = 1250;
        el.style.zIndex = '10';
        el.animate(
          [
            {
              transform: `translate(${dx}px, ${dy}px)`,
              boxShadow: SHADOW_REST,
              easing: 'ease-out',
            },
            {
              offset: 0.16,
              transform: `translate(${dx}px, ${dy}px) ${LIFT}`,
              boxShadow: SHADOW_LIFT,
              easing: EASE,
            },
            {
              offset: 0.84,
              transform: `translate(0px, 0px) ${LIFT}`,
              boxShadow: SHADOW_LIFT,
              easing: 'ease-in-out',
            },
            { transform: 'none', boxShadow: SHADOW_REST },
          ],
          { duration },
        ).onfinish = () => {
          el.style.zIndex = '';
        };
        cursor.animate(
          [
            {
              transform: `translate(${from.x}px, ${from.y}px)`,
              easing: 'ease-out',
            },
            {
              offset: 0.16,
              transform: `translate(${from.x}px, ${from.y - 4}px)`,
              easing: EASE,
            },
            {
              offset: 0.84,
              transform: `translate(${to.x}px, ${to.y - 4}px)`,
              easing: 'ease-in-out',
            },
            { transform: `translate(${to.x}px, ${to.y}px)` },
          ],
          { duration, fill: 'forwards' },
        );
      } else if (dx || dy) {
        el.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
          {
            duration: 600,
            // The source column closes up at once; the target column makes
            // room as the card arrives.
            delay: first.left === last.left && dy < 0 ? 150 : 550,
            easing: EASE,
            fill: 'backwards',
          },
        );
      }
    });
  }, [columns]);

  return (
    <div
      ref={boardRef}
      aria-hidden="true"
      className={cn(
        'bg-background/60 relative flex flex-col gap-4 border p-4 pb-0 select-none',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex items-center gap-3">
          <span className="font-semibold">Kanbify</span>
          <AvatarGroup>
            {MEMBERS.map((initials) => (
              <Avatar key={initials}>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            ))}
          </AvatarGroup>
        </div>

        <div
          className={cn(
            'text-muted-foreground flex items-center gap-2 text-sm transition-[opacity,translate] duration-500',
            recorded ? 'opacity-100' : 'translate-y-1 opacity-0',
          )}
        >
          <span className="bg-presence size-2 rounded-full" />
          <span>
            <span className="text-foreground font-medium">{MOVE.who}</span>{' '}
            moved “{MOVED_TITLE}” to Done
          </span>
        </div>
      </div>

      <div className="grid min-h-0 grow grid-cols-3 items-stretch gap-3">
        {COLUMNS.map((column) => (
          <div
            key={column.id}
            className="bg-showcase-column flex flex-col gap-2 rounded-t-lg border border-b-0 p-2"
          >
            <div className="flex items-center justify-between gap-2 px-1 py-0.5">
              <span className="text-sm font-medium">{column.title}</span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {columns[column.id].length}
              </span>
            </div>

            {columns[column.id].map((card) => (
              <div
                key={card.id}
                ref={(el) => {
                  if (el) cardEls.current.set(card.id, el);
                  else cardEls.current.delete(card.id);
                }}
                className="bg-card relative flex flex-col gap-2 rounded-md border p-2.5 text-sm"
              >
                <span className="leading-snug">{card.title}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge>{card.tag}</Badge>
                </div>
                {(card.due || card.assignee) && (
                  <div className="flex items-end justify-between gap-2">
                    {card.due && (
                      <span className="text-muted-foreground text-xs">
                        {card.due}
                      </span>
                    )}
                    {card.assignee && (
                      <Avatar size="sm" className="ml-auto">
                        <AvatarFallback>{card.assignee}</AvatarFallback>
                      </Avatar>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {!reduced && (
        <div
          ref={cursorRef}
          className="pointer-events-none absolute top-0 left-0 z-20 opacity-0"
        >
          <svg
            width="18"
            height="20"
            viewBox="0 0 18 20"
            className="fill-presence stroke-background drop-shadow-sm"
          >
            <path
              d="M1.5 1.5 16 9.2l-6.6 1.6-3.3 6.7L1.5 1.5Z"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span className="bg-presence text-presence-foreground absolute top-4 left-3.5 rounded-full px-2 py-0.5 text-xs font-semibold">
            {MOVE.who}
          </span>
        </div>
      )}
    </div>
  );
};

function gripPoint(board: HTMLElement, rect: DOMRect) {
  const origin = board.getBoundingClientRect();
  return {
    x: rect.left - origin.left + rect.width * GRIP.x,
    y: rect.top - origin.top + rect.height * GRIP.y,
  };
}

export default LiveBoard;
