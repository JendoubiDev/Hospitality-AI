"use client"

import * as React from "react"
import { useMediaQuery } from "@/lib/hooks/useMediaQuery"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "./sheet"

/**
 * ResponsiveDialog
 *
 * Desktop (lg+): renders as centered Dialog
 * Mobile (<lg): renders as bottom Sheet with rounded top corners
 *
 * Drop-in replacement — uses same sub-components:
 * ResponsiveDialog, ResponsiveDialogTrigger, ResponsiveDialogContent,
 * ResponsiveDialogHeader, ResponsiveDialogTitle, ResponsiveDialogDescription,
 * ResponsiveDialogFooter, ResponsiveDialogClose
 */

interface ResponsiveDialogProps {
  children: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

function ResponsiveDialog({ children, ...props }: ResponsiveDialogProps) {
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  if (isDesktop) {
    return <Dialog {...props}>{children}</Dialog>
  }

  return <Sheet {...props}>{children}</Sheet>
}

function ResponsiveDialogTrigger({ children, ...props }: React.ComponentPropsWithoutRef<typeof DialogTrigger>) {
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  if (isDesktop) {
    return <DialogTrigger {...props}>{children}</DialogTrigger>
  }

  return <SheetTrigger {...props}>{children}</SheetTrigger>
}

function ResponsiveDialogContent({ children, className, ...props }: React.ComponentPropsWithoutRef<typeof DialogContent>) {
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  // Strip max-w-* classes on mobile — Sheet should always be full-width
  const mobileClassName = (className || "").replace(/max-w-\S+/g, "").trim()

  if (isDesktop) {
    return <DialogContent className={className} {...props}>{children}</DialogContent>
  }

  return (
    <SheetContent
      side="bottom"
      className={`rounded-t-2xl max-h-[85vh] overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))] ${mobileClassName}`}
      {...(props as React.ComponentPropsWithoutRef<typeof SheetContent>)}
    >
      {/* Drag handle */}
      <div className="flex justify-center pt-2 pb-1">
        <div className="h-1 w-10 rounded-full bg-border" />
      </div>
      {children}
    </SheetContent>
  )
}

function ResponsiveDialogHeader({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  if (isDesktop) {
    return <DialogHeader {...props}>{children}</DialogHeader>
  }

  return <SheetHeader {...props}>{children}</SheetHeader>
}

function ResponsiveDialogTitle({ children, ...props }: React.ComponentPropsWithoutRef<typeof DialogTitle>) {
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  if (isDesktop) {
    return <DialogTitle {...props}>{children}</DialogTitle>
  }

  return <SheetTitle {...props}>{children}</SheetTitle>
}

function ResponsiveDialogDescription({ children, ...props }: React.ComponentPropsWithoutRef<typeof DialogDescription>) {
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  if (isDesktop) {
    return <DialogDescription {...props}>{children}</DialogDescription>
  }

  return <SheetDescription {...props}>{children}</SheetDescription>
}

function ResponsiveDialogFooter({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  if (isDesktop) {
    return <DialogFooter {...props}>{children}</DialogFooter>
  }

  return <SheetFooter {...props}>{children}</SheetFooter>
}

function ResponsiveDialogClose({ children, ...props }: React.ComponentPropsWithoutRef<typeof DialogClose>) {
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  if (isDesktop) {
    return <DialogClose {...props}>{children}</DialogClose>
  }

  return <SheetClose {...props}>{children}</SheetClose>
}

export {
  ResponsiveDialog,
  ResponsiveDialogTrigger,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogClose,
}
