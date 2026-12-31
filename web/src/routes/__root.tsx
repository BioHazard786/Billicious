import {
  HeadContent,
  Link,
  Outlet,
  ScriptOnce,
  Scripts,
  createRootRoute,
  useRouter,
} from "@tanstack/react-router";

import { useEffect } from "react";

import Error404 from "@/components/cats/404";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { registerServiceWorker } from "@/lib/app-update";
import { cn } from "@/lib/utils";
import { DISPLAY_SCRIPT, syncThemeColor } from "@/lib/display";

import appCss from "@/styles.css?url";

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
        sizes: "192x192",
        href: "/icon-192.png",
      },
      {
        rel: "icon",
        type: "image/svg+xml",
        href: "/icon.svg",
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
  const router = useRouter();
  useEffect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    syncThemeColor();
    system.addEventListener("change", syncThemeColor);
    return () => system.removeEventListener("change", syncThemeColor);
  }, []);

  // A tap on a notification while the app is open. See `public/push.js`.
  useEffect(() => {
    const open = ({ data }: MessageEvent<{ type?: string; url?: string } | null>) => {
      if (data?.type === "open" && data.url) void router.navigate({ href: data.url });
    };
    navigator.serviceWorker?.addEventListener("message", open);
    return () => navigator.serviceWorker?.removeEventListener("message", open);
  }, [router]);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    // A browser that refuses either one still works online.
    if ("serviceWorker" in navigator) registerServiceWorker().catch(console.error);
    // Asks the browser not to evict saved expenses when space runs low.
    navigator.storage?.persist?.().catch(console.error);
  }, []);

  return (
    <TooltipProvider>
      <Toaster>
        <Outlet />
      </Toaster>
    </TooltipProvider>
  );
}

function NotFound() {
  return (
    <main className="flex min-h-dvh bg-lime text-forest">
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Error404 className="h-52" />
          </EmptyMedia>
          <EmptyTitle>
            <h1 className="type-display text-5xl">This page wandered off</h1>
          </EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Link
            className={cn(buttonVariants({ size: "lg" }), "bg-forest text-lime hover:bg-forest/90")}
            to="/"
          >
            Go home
          </Link>
        </EmptyContent>
      </Empty>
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
