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
        className="mb-7 flex items-center gap-2.5 self-start rounded-xl px-2 transition-transform duration-150 ease-ios active:scale-[var(--motion-scale-press)]"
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
                "group relative z-10 flex h-12 items-center gap-3 rounded-2xl px-2.5 text-headline transition duration-150 ease-ios active:scale-[var(--motion-scale-press)]",
                active ? "font-semibold" : "font-medium hover:bg-fill/70"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-7 items-center justify-center rounded-lg transition-transform duration-200 ease-ios group-hover:scale-105 group-active:scale-[var(--motion-scale-press)] motion-reduce:group-hover:scale-100",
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
          "mt-auto flex items-center gap-3 rounded-2xl p-2.5 transition duration-150 ease-ios active:scale-[var(--motion-scale-press)]",
          settingsActive ? "bg-surface" : "hover:bg-fill/70"
        )}
      >
        <Avatar name={user.name || user.email} className="size-9" />
        <span className="min-w-0">
          <span className="block truncate text-sub font-semibold">
            {user.name || user.email}
          </span>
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
      className="fixed inset-x-0 bottom-0 z-30 h-[var(--tabbar-height)] border-t border-separator bg-surface pl-[max(0.25rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))] md:hidden"
    >
      <div className="mx-auto flex h-[var(--tabbar-row)] max-w-lg items-stretch">
        <nav aria-label="Primary" className="relative grid min-w-0 flex-[5] grid-cols-5">
          <SlidingIndicator
            count={NAV_ITEMS.length}
            index={activeIndex}
            insetClassName="left-0 top-1.5"
            className="flex h-8 justify-center before:h-full before:w-13 before:rounded-full before:bg-fill"
          />
          {NAV_ITEMS.map(({ href, label, icon: Glyph, text }) => {
            const active = isActive(href, pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative z-10 flex min-w-0 touch-manipulation select-none flex-col items-center rounded-xl pt-1.5 transition-colors duration-200 focus-visible:-outline-offset-2",
                  active ? text : "text-secondary hover:text-label"
                )}
              >
                <span className="flex h-8 items-center justify-center">
                  <Glyph
                    weight="fill"
                    className="size-6 transition-transform duration-150 ease-ios group-active:scale-[var(--motion-scale-press)]"
                    aria-hidden="true"
                  />
                </span>
                <span className="mt-0.5 text-tab font-semibold max-[359px]:text-[0.625rem]">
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
          className="group flex min-w-0 flex-1 touch-manipulation items-center justify-center rounded-xl focus-visible:-outline-offset-2"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-label text-inverse transition duration-150 ease-ios group-hover:opacity-90 group-active:scale-[var(--motion-scale-press)]">
            <Plus weight="bold" className="size-5.5" aria-hidden="true" />
          </span>
        </button>
      </div>
    </div>
  );
}

function Shell({ user, children }: { user: ShellUser; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-label focus:px-4 focus:py-2 focus:text-sub focus:font-semibold focus:text-inverse"
      >
        Skip to content
      </a>
      <Sidebar user={user} pathname={pathname} />
      <main
        id="main-content"
        tabIndex={-1}
        className="outline-none pb-[calc(var(--tabbar-height)+1.5rem)] pt-[env(safe-area-inset-top)] md:pb-12 md:pl-60"
      >
        <div className="mx-auto w-full max-w-[104rem] px-4 pt-5 sm:px-6 md:px-7 md:pt-7 xl:px-8 2xl:px-12">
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
    <DayProvider key={user.id} user={user}>
      <LogProvider>
        <Shell user={user}>{children}</Shell>
      </LogProvider>
    </DayProvider>
  );
}
