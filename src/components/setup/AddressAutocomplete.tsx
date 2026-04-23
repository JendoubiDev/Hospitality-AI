"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { MapPin, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────────
// AddressAutocomplete — Google Places-backed address input for the setup wizard.
//
// Not a DS primitive (it owns business logic tied to the /api/address/* proxy
// routes), but composes DS primitives (Input, Popover) so visual styling flows
// from the theme tokens. Keyboard nav + debouncing hand-rolled to avoid a
// Command-palette dependency that doesn't quite fit the autocomplete UX.
//
// Graceful fallback: if GOOGLE_PLACES_API_KEY is unset, the proxy route
// returns an empty list and the component behaves as a plain text Input.
// ─────────────────────────────────────────────────────────────────────────────

export interface Suggestion {
  placeId: string;
  description: string;
}

interface Props {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  /**
   * Called when the user picks a suggestion. Receives the display text and
   * the raw place_id so callers can later resolve full components via
   * /api/address/details. Today we only use the text; place_id is passed
   * through for the future migration that will persist it.
   */
  onSelect?: (value: string, placeId: string) => void;
}

const DEBOUNCE_MS = 300;
const MIN_CHARS = 3;

// Billing-grouping key for Google Places. One token per "autocomplete session"
// (from first keystroke until a details call or component unmount) gets
// session pricing instead of per-call. Regenerated after each successful
// selection so the next query starts a fresh session.
function newSessionToken(): string {
  return crypto.randomUUID();
}

export default function AddressAutocomplete({
  id: idProp,
  value,
  onChange,
  placeholder,
  invalid,
  disabled,
  className,
  onSelect,
}: Props) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlighted, setHighlighted] = useState<number>(-1);
  const sessionTokenRef = useRef<string>(newSessionToken());
  const inputRef = useRef<HTMLInputElement>(null);
  // Used to ignore stale fetch results when the user keeps typing.
  const latestRequestRef = useRef(0);

  const listboxId = useMemo(() => `${id}-listbox`, [id]);

  const fetchSuggestions = useCallback(async (query: string) => {
    const requestId = ++latestRequestRef.current;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/address/suggest?q=${encodeURIComponent(query)}&session_token=${sessionTokenRef.current}`,
        { credentials: "include", cache: "no-store" }
      );
      if (!res.ok) {
        // Silent failure → component degrades to plain Input
        if (requestId === latestRequestRef.current) setSuggestions([]);
        return;
      }
      const data = (await res.json()) as { suggestions?: Suggestion[] };
      if (requestId === latestRequestRef.current) {
        setSuggestions(data.suggestions ?? []);
      }
    } catch {
      if (requestId === latestRequestRef.current) setSuggestions([]);
    } finally {
      if (requestId === latestRequestRef.current) setLoading(false);
    }
  }, []);

  // Debounce queries. Runs every time `value` changes — if the user is still
  // typing when the timer fires we honour the latest value.
  useEffect(() => {
    if (value.trim().length < MIN_CHARS) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    const handle = setTimeout(() => {
      fetchSuggestions(value.trim());
      setOpen(true);
    }, DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [value, fetchSuggestions]);

  // Reset highlight when suggestions change.
  useEffect(() => {
    setHighlighted(suggestions.length > 0 ? 0 : -1);
  }, [suggestions]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  const commitSelection = (s: Suggestion) => {
    onChange(s.description);
    onSelect?.(s.description, s.placeId);
    setSuggestions([]);
    setOpen(false);
    // Finish the billing session — the next keystroke starts a new one.
    sessionTokenRef.current = newSessionToken();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) {
      if (e.key === "Escape") setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((h) => (h + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((h) => (h <= 0 ? suggestions.length - 1 : h - 1));
    } else if (e.key === "Enter" && highlighted >= 0) {
      e.preventDefault();
      commitSelection(suggestions[highlighted]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const activeDescendant =
    highlighted >= 0 && suggestions[highlighted]
      ? `${listboxId}-option-${highlighted}`
      : undefined;

  return (
    <Popover open={open && suggestions.length > 0} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className="relative">
          <Input
            ref={inputRef}
            id={id}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              if (suggestions.length > 0) setOpen(true);
            }}
            placeholder={placeholder}
            disabled={disabled}
            role="combobox"
            aria-expanded={open && suggestions.length > 0}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeDescendant}
            autoComplete="off"
            className={cn(invalid && "border-destructive", className)}
          />
          {loading && (
            <Loader2
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground"
              aria-hidden
            />
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-[var(--radix-popover-trigger-width)] p-1"
        onOpenAutoFocus={(e) => {
          // Keep focus on the input after the popover opens — classic combobox UX.
          e.preventDefault();
        }}
      >
        <ul id={listboxId} role="listbox" className="flex flex-col gap-0.5">
          {suggestions.map((s, i) => (
            <li
              key={s.placeId}
              id={`${listboxId}-option-${i}`}
              role="option"
              aria-selected={i === highlighted}
              onMouseEnter={() => setHighlighted(i)}
              onMouseDown={(e) => {
                // onMouseDown, not onClick: fires before the input blur so
                // the popover isn't closed out from under the handler.
                e.preventDefault();
                commitSelection(s);
              }}
              className={cn(
                "flex items-start gap-2 rounded-md px-2 py-2 text-sm text-foreground cursor-pointer",
                i === highlighted && "bg-accent text-accent-foreground"
              )}
            >
              <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="leading-snug">{s.description}</span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
