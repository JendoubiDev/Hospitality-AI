# Codebase-Level UX Audit Patterns

How to find usability violations by searching code. Use with `Grep`, `Glob`, and `Read` tools.

---

## 1. Visibility of System Status

### Missing loading states
```
# Pages that fetch data but may lack skeleton/spinner
Grep: "useEffect" + "fetch(" in same file without "Skeleton" or "Spinner" or "loading"
Grep: "useState(true)" near "setLoading" — verify a loading UI exists
```

### Missing toast/feedback on actions
```
# Fetch POST/PATCH/DELETE without toast.success or toast.error
Grep: "method.*POST\|method.*PATCH\|method.*DELETE" — verify each has feedback
Grep: "await fetch(" without "toast." nearby
```

### Silent error handling
```
# catch blocks that swallow errors silently
Grep: "catch.*\{\s*\}" or "catch(() => {})" — these hide failures from users
```

---

## 2. Match Between System and Real World

### Hardcoded English (i18n violations)
```
# JSX text that should be translated
Grep: ">[\w\s]+</" in .tsx files — look for hardcoded strings
Grep: "placeholder=\"[A-Z]" — hardcoded placeholders
Grep: "toast\.(success|error)\(\"[A-Z]" — hardcoded toast messages
```

### Technical jargon in UI
```
# Words that users don't understand
Grep: "null|undefined|error|failed|invalid" in user-facing strings
# Should be: "Not found", "Something went wrong", etc.
```

---

## 3. User Control and Freedom

### Missing undo
```
# Destructive actions without undo
Grep: "toast.success" after DELETE/remove — check if undo is offered
Grep: "pushUndo" — verify all destructive actions use the undo system
```

### Missing cancel/back
```
# Dialogs without cancel button
Grep: "DialogFooter" — verify each has cancel + confirm
# Forms without cancel
Grep: "<form" or "onSubmit" — verify cancel/back button exists
```

### Broken browser navigation
```
# Client-side routing that might break back button
Grep: "window.location" or "router.replace" — verify history isn't broken
```

---

## 4. Consistency and Standards

### Component consistency
```
# Native HTML where DS components should be used
Grep: "<select" in .tsx (should be DS Select)
Grep: "<table" in .tsx (should be DS Table)
Grep: "<button" without className (should be DS Button)
Grep: "<input" excluding type="file|color|hidden" (should be DS Input)
```

### Heading hierarchy
```
# Verify h1 → h2 → h3 → h4 order
Grep: "<h1|<h2|<h3|<h4" — check for consistent sizing classes
# h2 should all use "text-lg font-semibold"
# h3 should all use "font-semibold text-sm" (card titles)
```

### Icon size consistency
```
# Check sizes are standard for context
Grep: "size={" in lucide imports
# Navigation: 20, Page headers: 18, Buttons: 14-16, Inline: 14, Empty states: 40
```

### Color consistency
```
# Hardcoded colors that should use semantic tokens
Grep: "text-red-|text-green-|text-blue-|bg-red-|bg-green-|bg-blue-"
# Should use: text-destructive, text-primary, bg-primary, etc.
```

---

## 5. Error Prevention

### Missing form validation
```
# Forms without validation
Grep: "onSubmit" — verify input validation before API call
Grep: "required" attribute usage on inputs
```

### Missing confirmation for destructive actions
```
# Delete/remove without Dialog confirmation
Grep: "delete|remove|cancel" in onClick handlers — verify Dialog exists
Grep: "confirm(" — native confirm should be replaced with DS Dialog
```

### Missing unsaved changes detection
```
# Forms that save to API without dirty state
Grep: "handleSave" or "onSubmit" — check for isDirty/dirty detection
```

### Missing rate limiting
```
# API routes without rate limiting
Grep: "export async function POST" in api/ — verify rateLimit import
```

---

## 6. Recognition Rather Than Recall

### Missing labels on icons
```
# Icon-only buttons without aria-label
Grep: "size=\"icon\"" or "size={\"icon\"}" — verify aria-label exists
Grep: "<Button.*variant.*ghost.*size.*icon" without "aria-label"
```

### Missing breadcrumbs
```
# Inner pages without breadcrumbs
Grep: "breadcrumb|Breadcrumb|ChevronRight" — verify all detail pages have them
```

### Missing empty states
```
# Arrays that render without empty state
Grep: "\.length === 0" or "\.length > 0" — verify empty state JSX exists
Grep: "\.map(" — verify the parent has a length check
```

---

## 7. Flexibility and Efficiency

### Missing keyboard shortcuts
```
# Check for keyboard support
Grep: "onKeyDown|useHotkeys|Cmd\+|Ctrl\+" — inventory shortcuts
# Expected: Cmd+K (search), Cmd+Z (undo), Cmd+J (AI), Enter (submit)
```

### Missing bulk actions
```
# Lists without bulk selection
Grep: "checkbox|Checkbox" in list/table pages — verify bulk actions exist
```

---

## 8. Aesthetic and Minimalist Design

### Competing CTAs
```
# Multiple primary buttons in one section
Grep: "<Button" without "variant" (defaults to primary) — count per page
# Should be max 1 primary CTA per visible section
```

### Excessive text
```
# Long descriptions that should be shorter
Read: Empty state descriptions, tooltips, InfoPopover content
# Check for "happy talk" that can be cut
```

---

## 9. Error Recovery

### Generic error messages
```
# Catch blocks with vague messages
Grep: "Something went wrong|Failed|Error" — verify specificity
# Good: "Password must be at least 6 characters"
# Bad: "Invalid input"
```

### Form input not preserved on error
```
# Forms that clear on error
Grep: "setError" — verify form values aren't reset on error
```

---

## 10. Help and Documentation

### Missing contextual help
```
# Complex features without InfoPopover or tooltip
Grep: "InfoPopover" — inventory which pages have contextual help
# Settings, complex forms, and setup flows should all have help
```

### Missing ARIA labels
```
# Interactive elements without accessible names
Grep: "aria-label" — count vs total interactive elements
Grep: "<Button.*size.*icon" — each needs aria-label
Grep: "<Switch" — each needs aria-label or associated label
```

---

## Automated Checklist

Run these searches and count violations:

| Check | Grep Pattern | Expected |
|-------|-------------|----------|
| No silent catches | `catch.*\{\}` or `catch(() => {})` | 0 |
| No native select | `<select` in .tsx | 0 |
| No native table | `<table` in page .tsx | 0 |
| No native confirm | `confirm(` | 0 |
| No hardcoded colors | `text-red-\|text-green-\|bg-red-\|bg-green-` | Minimal |
| All icon buttons labeled | `size.*icon` without `aria-label` nearby | 0 |
| All toast translated | `toast\.\(success\|error\)\("[A-Z]` | 0 |
| All DELETE has confirm | DELETE fetch without Dialog | 0 |
| Loading state exists | `fetch(` without `Skeleton\|Spinner\|loading` | 0 |
| Empty state exists | `.map(` without `.length` check | 0 |
