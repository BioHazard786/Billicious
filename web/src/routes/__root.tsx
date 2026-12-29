import {
  HeadContent,
  Link,
  Outlet,
  ScriptOnce,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";

import { useEffect } from "react";

import Error404 from "@/components/cats/404";
import { buttonVariants } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toast";
import { registerServiceWorker } from "@/lib/app-update";
import { cn } from "@/lib/utils";
import { DISPLAY_SCRIPT, syncThemeColor } from "@/lib/display";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      {
        title: "Billicious",
      },
      {
        name: "description",
        content: "Split expenses with friends, with or without a connection.",
      },
      {
        name: "theme-color",
        content: "#ffffff",
      },
    ],
    links: [
      {
        rel: "icon",
        href: "/icon-192.png",
      },
      {
        rel: "apple-touch-icon",
        sizes: "180x180",
        href: "/apple-touch-icon.png",
      },
      {
        rel: "manifest",
        href: "/manifest.webmanifest",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  useEffect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    syncThemeColor();
    system.addEventListener("change", syncThemeColor);
    return () => system.removeEventListener("change", syncThemeColor);
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    // A browser that refuses either one still works online.
    if ("serviceWorker" in navigator) registerServiceWorker().catch(console.error);
    // Asks the browser not to evict saved expenses when space runs low.
    navigator.storage?.persist?.().catch(console.error);
  }, []);

  return (
    <Toaster>
      <Outlet />
    </Toaster>
  );
}

function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-lime px-6 text-center text-forest">
      <Error404 className="h-52" />
      <h1 className="type-display text-5xl">This page wandered off</h1>
      <Link
        className={cn(buttonVariants({ size: "lg" }), "bg-forest text-lime hover:bg-forest/90")}
        to="/"
      >
        Go home
      </Link>
    </main>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // The script below changes <html> before React starts.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <ScriptOnce>{DISPLAY_SCRIPT}</ScriptOnce>
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
