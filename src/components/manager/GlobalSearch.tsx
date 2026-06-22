"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BookOpen, Users, BedDouble, Search, Clock, X, ArrowLeft } from "lucide-react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { formatMoney } from "@/lib/currency";
import { useScope } from "@/lib/scope/context";

type SearchResults = {
  bookings: Array<{ id: string; booking_ref: string; guest_name: string; room_name: string; check_in: string }>;
  guests: Array<{ id: string; name: string; email: string; visits_count: number }>;
  rooms: Array<{ id: string; name: string; type: string; price: number; property_id?: string }>;
};

const RECENT_KEY = "bedly-recent-searches";
const MAX_RECENT = 5;

function getRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch { return []; }
}

function addRecentSearch(query: string) {
  if (typeof window === "undefined" || !query.trim()) return;
  const recent = getRecentSearches().filter((q) => q !== query);
  recent.unshift(query);
  localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, MAX_RECENT)));
}

function clearRecentSearches() {
  if (typeof window !== "undefined") localStorage.removeItem(RECENT_KEY);
}

export default function GlobalSearch() {
  const { t } = useI18n();
  const { tu } = useUnitLexicon();
  const { currencyFor } = useScope();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({ bookings: [], guests: [], rooms: [] });
  const [focused, setFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load recent searches when focused changes
  useEffect(() => {
    if (!focused) return;
    const id = requestAnimationFrame(() => {
      setRecentSearches(getRecentSearches());
    });
    return () => cancelAnimationFrame(id);
  }, [focused]);

  // Cmd+K shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setFocused(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const search = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults({ bookings: [], guests: [], rooms: [] });
      return;
    }
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      setResults(await res.json());
    } catch {
      setResults({ bookings: [], guests: [], rooms: [] });
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => search(query), 300);
    return () => clearTimeout(timer);
  }, [query, search]);

  const hasResults = results.bookings.length > 0 || results.guests.length > 0 || results.rooms.length > 0;
  const showDropdown = focused && (query.length >= 2 || recentSearches.length > 0);

  function handleSelect(path: string) {
    if (query.trim()) addRecentSearch(query.trim());
    setFocused(false);
    setMobileOpen(false);
    setQuery("");
    router.push(path);
  }

  function handleRecentClick(q: string) {
    setQuery(q);
    search(q);
  }

  // ── Desktop: inline input with dropdown ──
  const desktopSearch = (
    <div ref={containerRef} className="relative hidden lg:block">
      <div className="relative">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground z-10" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          placeholder={t("common.search")}
          className={cn(
            "flex h-10 rounded-full border border-input bg-muted/40 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:bg-background transition-all duration-200",
            focused ? "w-96" : "w-64"
          )}
        />
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <Card className="absolute top-full left-0 w-96 mt-1 z-50 shadow-lg border rounded-xl overflow-hidden">
          <div className="max-h-[400px] overflow-y-auto">
            {/* Recent searches (when no query) */}
            {query.length < 2 && recentSearches.length > 0 && (
              <div className="p-2">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("search.recent")}</span>
                  <button onClick={() => { clearRecentSearches(); setRecentSearches([]); }} className="text-xs text-muted-foreground hover:text-foreground">
                    {t("search.clear")}
                  </button>
                </div>
                {recentSearches.map((q) => (
                  <button
                    key={q}
                    onClick={() => handleRecentClick(q)}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-muted/50 text-left transition-colors"
                  >
                    <Clock size={14} className="text-muted-foreground shrink-0" />
                    <span className="text-sm text-foreground">{q}</span>
                  </button>
                ))}
              </div>
            )}

            {/* No results */}
            {query.length >= 2 && !hasResults && (
              <div className="py-8 text-center text-sm text-muted-foreground">{t("search.noResults")}</div>
            )}

            {/* Results */}
            {results.bookings.length > 0 && (
              <ResultGroup title={t("search.bookings")} icon={BookOpen}>
                {results.bookings.map((b) => (
                  <ResultItem key={b.id} onClick={() => handleSelect(`/manager/bookings/${b.id}`)}>
                    <span className="font-medium">#{b.booking_ref}</span>
                    <span className="text-muted-foreground ml-2">{b.guest_name}</span>
                  </ResultItem>
                ))}
              </ResultGroup>
            )}
            {results.guests.length > 0 && (
              <ResultGroup title={t("search.guests")} icon={Users}>
                {results.guests.map((g) => (
                  <ResultItem key={g.id} onClick={() => handleSelect("/manager/guests")}>
                    <span className="font-medium">{g.name}</span>
                    <span className="text-muted-foreground ml-2">{g.email}</span>
                  </ResultItem>
                ))}
              </ResultGroup>
            )}
            {results.rooms.length > 0 && (
              <ResultGroup title={tu("search.rooms")} icon={BedDouble}>
                {results.rooms.map((r) => (
                  <ResultItem key={r.id} onClick={() => handleSelect(`/manager/rooms/${r.id}`)}>
                    <span className="font-medium">{r.name}</span>
                    <span className="text-muted-foreground ml-2">{formatMoney(r.price, currencyFor(r.property_id))}{t("common.perNight")}</span>
                  </ResultItem>
                ))}
              </ResultGroup>
            )}
          </div>
        </Card>
      )}
    </div>
  );

  // ── Mobile: pill → full-screen ──
  const mobileTrigger = (
    <button
      onClick={() => setMobileOpen(true)}
      className="lg:hidden flex items-center gap-2 w-full rounded-full border border-border bg-background px-4 py-2.5 shadow-sm active:shadow-none active:bg-muted/50 transition-all"
    >
      <Search size={16} className="text-muted-foreground shrink-0" />
      <span className="text-sm text-muted-foreground">{t("common.search")}...</span>
    </button>
  );

  const mobileFullScreen = mobileOpen && (
    <div className="fixed inset-0 z-50 bg-background lg:hidden flex flex-col">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
        <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => { setMobileOpen(false); setQuery(""); }} aria-label={t("common.back")}>
          <ArrowLeft size={18} />
        </Button>
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`${t("common.search")}...`} className="pl-9 pr-9 focus-visible:ring-0 focus-visible:ring-offset-0" />
          {query && (
            <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              <X size={16} />
            </button>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {/* Recent */}
        {query.length < 2 && recentSearches.length > 0 && (
          <div className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("globalSearch.recent")}</span>
              <button onClick={() => { clearRecentSearches(); setRecentSearches([]); }} className="text-xs text-muted-foreground">{t("globalSearch.clear")}</button>
            </div>
            {recentSearches.map((q) => (
              <button key={q} onClick={() => handleRecentClick(q)} className="w-full flex items-center gap-3 py-2.5 text-left">
                <Clock size={16} className="text-muted-foreground shrink-0" />
                <span className="text-sm text-foreground">{q}</span>
              </button>
            ))}
          </div>
        )}

        {query.length >= 2 && !hasResults && (
          <div className="py-12 text-center text-sm text-muted-foreground">{t("search.noResults")}</div>
        )}

        {results.bookings.length > 0 && (
          <ResultGroup title="Bookings" icon={BookOpen}>
            {results.bookings.map((b) => (
              <ResultItem key={b.id} onClick={() => handleSelect(`/manager/bookings/${b.id}`)}>
                <div>
                  <div className="text-sm font-medium">#{b.booking_ref} — {b.guest_name}</div>
                  <div className="text-xs text-muted-foreground">{b.room_name} · {b.check_in}</div>
                </div>
              </ResultItem>
            ))}
          </ResultGroup>
        )}
        {results.guests.length > 0 && (
          <ResultGroup title="Guests" icon={Users}>
            {results.guests.map((g) => (
              <ResultItem key={g.id} onClick={() => handleSelect("/manager/guests")}>
                <div>
                  <div className="text-sm font-medium">{g.name}</div>
                  <div className="text-xs text-muted-foreground">{g.email}</div>
                </div>
              </ResultItem>
            ))}
          </ResultGroup>
        )}
        {results.rooms.length > 0 && (
          <ResultGroup title="Rooms" icon={BedDouble}>
            {results.rooms.map((r) => (
              <ResultItem key={r.id} onClick={() => handleSelect(`/manager/rooms/${r.id}`)}>
                <div>
                  <div className="text-sm font-medium">{r.name}</div>
                  <div className="text-xs text-muted-foreground">{r.type} · {formatMoney(r.price, currencyFor(r.property_id))}{t("common.perNight")}</div>
                </div>
              </ResultItem>
            ))}
          </ResultGroup>
        )}

        {/* Placeholder when empty */}
        {query.length < 2 && recentSearches.length === 0 && (
          <div className="py-12 text-center text-sm text-muted-foreground">
            {tu("search.emptyHint")}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {desktopSearch}
      {mobileTrigger}
      {mobileOpen && typeof document !== "undefined" && createPortal(mobileFullScreen, document.body)}
    </>
  );
}

// ── Shared sub-components ──

function ResultGroup({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ size?: number; className?: string }>; children: React.ReactNode }) {
  return (
    <div className="p-2">
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Icon size={14} className="text-muted-foreground" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{title}</span>
      </div>
      {children}
    </div>
  );
}

function ResultItem({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-muted/50 active:bg-muted text-left transition-colors text-sm"
    >
      {children}
    </button>
  );
}
