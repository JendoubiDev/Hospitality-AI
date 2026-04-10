"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { BookOpen, Users, BedDouble, Search, ArrowLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";

type SearchResults = {
  bookings: Array<{ id: string; booking_ref: string; guest_name: string; room_name: string; check_in: string; status: string; total: number }>;
  guests: Array<{ id: string; name: string; email: string; visits_count: number }>;
  rooms: Array<{ id: string; name: string; type: string; price: number }>;
};

export default function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({ bookings: [], guests: [], rooms: [] });

  // Cmd+K shortcut (desktop only)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  // Reset on close
  useEffect(() => {
    if (!open && !mobileOpen) {
      setQuery("");
      setResults({ bookings: [], guests: [], rooms: [] });
    }
  }, [open, mobileOpen]);

  const search = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults({ bookings: [], guests: [], rooms: [] });
      return;
    }
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setResults(data);
    } catch {
      setResults({ bookings: [], guests: [], rooms: [] });
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => search(query), 300);
    return () => clearTimeout(timer);
  }, [query, search]);

  const hasResults = results.bookings.length > 0 || results.guests.length > 0 || results.rooms.length > 0;

  const handleSelect = (path: string) => {
    setOpen(false);
    setMobileOpen(false);
    router.push(path);
  };

  const renderResults = () => (
    <>
      {query.length >= 2 && !hasResults && (
        <div className="py-8 text-center text-sm text-muted-foreground">No results found.</div>
      )}

      {results.bookings.length > 0 && (
        <div className="px-2 py-2">
          <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Bookings</p>
          {results.bookings.map((b) => (
            <button
              key={b.id}
              onClick={() => handleSelect(`/manager/bookings/${b.id}`)}
              className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-muted/50 active:bg-muted text-left transition-colors"
            >
              <BookOpen size={16} className="text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground truncate">#{b.booking_ref} — {b.guest_name}</div>
                <div className="text-xs text-muted-foreground">{b.room_name} · {b.check_in}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {results.guests.length > 0 && (
        <div className="px-2 py-2">
          <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Guests</p>
          {results.guests.map((g) => (
            <button
              key={g.id}
              onClick={() => handleSelect("/manager/guests")}
              className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-muted/50 active:bg-muted text-left transition-colors"
            >
              <Users size={16} className="text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground truncate">{g.name}</div>
                <div className="text-xs text-muted-foreground">{g.email}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {results.rooms.length > 0 && (
        <div className="px-2 py-2">
          <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Rooms</p>
          {results.rooms.map((r) => (
            <button
              key={r.id}
              onClick={() => handleSelect(`/manager/rooms/${r.id}`)}
              className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-muted/50 active:bg-muted text-left transition-colors"
            >
              <BedDouble size={16} className="text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground truncate">{r.name}</div>
                <div className="text-xs text-muted-foreground">{r.type} · €{r.price}/night</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </>
  );

  return (
    <>
      {/* Desktop: compact button → Dialog */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="hidden lg:flex items-center gap-2 text-muted-foreground font-normal w-56 justify-start"
      >
        <Search size={14} />
        <span>Search...</span>
        <kbd className="ml-auto pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
          ⌘K
        </kbd>
      </Button>

      {/* Desktop Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="overflow-hidden p-0 sm:max-w-lg">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Search bookings, guests, rooms..."
              value={query}
              onValueChange={setQuery}
            />
            <CommandList>
              {query.length >= 2 && !hasResults && (
                <CommandEmpty>No results found.</CommandEmpty>
              )}
              {results.bookings.length > 0 && (
                <CommandGroup heading="Bookings">
                  {results.bookings.map((b) => (
                    <CommandItem key={b.id} onSelect={() => handleSelect(`/manager/bookings/${b.id}`)} className="cursor-pointer">
                      <BookOpen size={14} className="mr-2 text-muted-foreground" />
                      <div className="flex-1 min-w-0">
                        <span className="font-medium">#{b.booking_ref}</span>
                        <span className="text-muted-foreground ml-2">{b.guest_name} — {b.room_name}</span>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {results.guests.length > 0 && (
                <CommandGroup heading="Guests">
                  {results.guests.map((g) => (
                    <CommandItem key={g.id} onSelect={() => handleSelect("/manager/guests")} className="cursor-pointer">
                      <Users size={14} className="mr-2 text-muted-foreground" />
                      <span className="font-medium">{g.name}</span>
                      <span className="text-muted-foreground ml-2">{g.email}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {results.rooms.length > 0 && (
                <CommandGroup heading="Rooms">
                  {results.rooms.map((r) => (
                    <CommandItem key={r.id} onSelect={() => handleSelect(`/manager/rooms/${r.id}`)} className="cursor-pointer">
                      <BedDouble size={14} className="mr-2 text-muted-foreground" />
                      <span className="font-medium">{r.name}</span>
                      <span className="text-muted-foreground ml-2">{r.type} · €{r.price}/night</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>

      {/* Mobile: pill bar in header → full-screen overlay */}
      <MobileSearchPill onClick={() => setMobileOpen(true)} />

      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-background lg:hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => setMobileOpen(false)}>
              <ArrowLeft size={18} />
            </Button>
            <div className="flex-1 relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search bookings, guests, rooms..."
                className="pl-9 pr-9"
              />
              {query && (
                <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Results */}
          <div className="flex-1 overflow-y-auto">
            {query.length < 2 ? (
              <div className="py-12 text-center text-muted-foreground text-sm">
                Type at least 2 characters to search
              </div>
            ) : (
              renderResults()
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** Airbnb-style pill button — shown only on mobile, inside the header */
function MobileSearchPill({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="lg:hidden flex items-center gap-2 w-full rounded-full border border-border bg-background px-4 py-2.5 shadow-sm active:shadow-none active:bg-muted/50 transition-all"
    >
      <Search size={16} className="text-muted-foreground shrink-0" />
      <span className="text-sm text-muted-foreground">Search...</span>
    </button>
  );
}
