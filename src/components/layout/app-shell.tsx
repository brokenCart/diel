"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DayProvider, type ShellUser } from "@/components/day/day-provider";
import { Avatar } from "@/components/day/screen-header";
import { LogProvider, useLog } from "@/components/log/log-provider";
import { BrandMark } from "@/components/ui/brand-mark";
import { Button } from "@/components/ui/button";
import {
  ChartLineUp,
  DOMAIN_ORDER,
  DOMAINS,
  House,
  Plus,
  type Domain,
  type Icon,
} from "@/components/ui/icons";
import { SlidingIndicator } from "@/components/ui/motion";
import { Toast } from "./toast";

interface NavItem {
  href: string;
  label: string;
  icon: Icon;
  /** Icon tile in the sidebar. */
  solid: string;
  /** Active color in the tab bar. */
  text: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Today", icon: House, solid: "bg-label", text: "text-label" },
  ...DOMAIN_ORDER.map((domain) => DOMAINS[domain]),
];

const SIDEBAR_ITEMS: NavItem[] = [
  ...NAV_ITEMS,
  {
    href: "/trends",
    label: "Trends",
    icon: ChartLineUp,
    solid: "bg-label",
    text: "text-label",
  },
];

function isActive(href: string, pathname: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function domainOf(pathname: string): Domain | undefined {
  return DOMAIN_ORDER.find((domain) => pathname.startsWith(DOMAINS[domain].href));
}

function Sidebar({ user, pathname }: { user: ShellUser; pathname: string }) {
  const { openLog } = useLog();
  const settingsActive = pathname.startsWith("/settings");
  const activeIndex = SIDEBAR_ITEMS.findIndex((item) => isActive(item.href, pathname));
  return (
    <aside
      style={{ viewTransitionName: "app-sidebar" }}
      className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col px-4 pb-5 pt-7 md:flex"
    >
      <Link
        href="/"
        className="mb-7 flex items-center gap-2.5 self-start rounded-xl px-2 transition-transform duration-150 ease-ios active:scale-[0.98]"
      >
        <BrandMark size="sm" />
        <span className="text-title font-bold">Diel</span>
      </Link>
      <nav aria-label="Primary" className="relative flex flex-col gap-1">
        <SlidingIndicator
          orientation="vertical"
          count={SIDEBAR_ITEMS.length}
          index={activeIndex}
          itemSizeRem={3}
          gapRem={0.25}
          className="inset-x-0 top-0 rounded-2xl bg-surface"
        />
        {SIDEBAR_ITEMS.map(({ href, label, icon: Glyph, solid }) => {
          const active = isActive(href, pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative z-10 flex h-12 items-center gap-3 rounded-2xl px-2.5 text-headline transition duration-150 ease-ios active:scale-[0.98]",
                active ? "font-semibold" : "font-medium hover:bg-fill/70"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-7 items-center justify-center rounded-lg transition-transform duration-200 ease-ios group-hover:scale-105 group-active:scale-95",
                  solid,
                  href === "/" || href === "/trends" ? "text-inverse" : "text-white"
                )}
              >
                <Glyph weight="fill" className="size-4" />
              </span>
              {label}
            </Link>
          );
        })}
      </nav>
      <Button
        size="lg"
        onClick={() => openLog(domainOf(pathname) ?? "menu")}
        className="mt-6 w-full"
      >
        <Plus weight="bold" className="size-5" aria-hidden="true" />
        Log
      </Button>
      <Link
        href="/settings"
        aria-current={settingsActive ? "page" : undefined}
        className={cn(
          "mt-auto flex items-center gap-3 rounded-2xl p-2.5 transition duration-150 ease-ios active:scale-[0.98]",
          settingsActive ? "bg-surface" : "hover:bg-fill/70"
        )}
      >
        <Avatar name={user.name || user.email} className="size-9" />
        <span className="min-w-0">
          <span className="block truncate text-sub font-semibold">{user.name}</span>
          <span className="block text-foot text-secondary">Settings</span>
        </span>
      </Link>
    </aside>
  );
}

function TabBar({ pathname }: { pathname: string }) {
  const { openLog } = useLog();
  const activeIndex = NAV_ITEMS.findIndex((item) => isActive(item.href, pathname));
  return (
    <div
      style={{ viewTransitionName: "app-tabbar" }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-linear-to-t from-canvas from-25% to-canvas/0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-10 md:hidden"
    >
      <div className="pointer-events-auto mx-auto flex max-w-md items-center gap-2.5">
        <nav
          aria-label="Primary"
          className="relative grid h-16 min-w-0 flex-1 grid-cols-5 rounded-full bg-surface p-1.5 shadow-[0_8px_28px_-6px_rgba(0,0,0,0.18)] dark:bg-group"
        >
          <SlidingIndicator
            count={NAV_ITEMS.length}
            index={activeIndex}
            insetClassName="inset-y-1.5 left-1.5"
            paddingRem={0.375}
            className="rounded-full bg-fill"
          />
          {NAV_ITEMS.map(({ href, label, icon: Glyph, text }) => {
            const active = isActive(href, pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative z-10 flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full transition-colors duration-200",
                  active ? text : "text-secondary hover:text-label"
                )}
              >
                <Glyph
                  weight="fill"
                  className={cn(
                    "size-6 transition-transform duration-200 ease-ios group-active:scale-90",
                    active ? "scale-105" : "scale-100"
                  )}
                  aria-hidden="true"
                />
                <span className="text-[0.625rem] font-semibold leading-3 max-[359px]:hidden">
                  {label}
                </span>
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={() => openLog(domainOf(pathname) ?? "menu")}
          aria-label="Log"
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-label text-inverse shadow-[0_8px_28px_-6px_rgba(0,0,0,0.3)] transition duration-150 ease-ios hover:opacity-90 active:scale-90"
        >
          <Plus weight="bold" className="size-7" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Shell({ user, children }: { user: ShellUser; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <>
      <Sidebar user={user} pathname={pathname} />
      <main className="pb-32 pt-[env(safe-area-inset-top)] md:pb-12 md:pl-60">
        <div className="mx-auto max-w-[68rem] px-4 pt-5 sm:px-6 md:pt-8 lg:px-10">
          {children}
        </div>
      </main>
      <TabBar pathname={pathname} />
      <Toast />
    </>
  );
}

export function AppShell({ user, children }: { user: ShellUser; children: ReactNode }) {
  return (
    <DayProvider user={user}>
      <LogProvider>
        <Shell user={user}>{children}</Shell>
      </LogProvider>
    </DayProvider>
  );
}
