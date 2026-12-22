import { Toaster } from "@pokedata/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { createMiddleware } from "@tanstack/react-start";
import { evlogErrorHandler } from "evlog/nitro/v3";
import { ThemeProvider } from "next-themes";

import type { orpc } from "@/utils/orpc";

import { SiteShell } from "@/features/navigation/site-shell";
import { SoundProvider } from "@/features/sound/sound-provider";

import appCss from "../index.css?url";
export interface RouterAppContext {
  orpc: typeof orpc;
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
  server: {
    middleware: [createMiddleware().server(evlogErrorHandler)],
  },

  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "Pokedata",
      },
    ],
    links: [
      {
        rel: "icon",
        type: "image/svg+xml",
        href: "/favicon.svg",
      },
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Doto:wght@500..900&family=Geist+Mono:wght@400..600&family=Geist:wght@100..900&family=Newsreader:opsz,wght@6..72,400..600&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),

  component: RootDocument,
});

function RootDocument() {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      {/* Tous les sons sont discrets par défaut ; une action rare peut forcer `strong`. */}
      <body data-cuelume-emphasis="subtle">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <SoundProvider>
            <SiteShell>
              <Outlet />
            </SiteShell>
          </SoundProvider>
          <Toaster richColors />
          {import.meta.env.DEV && <TanStackRouterDevtools position="bottom-left" />}
          {import.meta.env.DEV && (
            <ReactQueryDevtools position="bottom" buttonPosition="bottom-right" />
          )}
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  );
}
