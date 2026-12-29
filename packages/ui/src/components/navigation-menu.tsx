"use client";

import { NavigationMenu as NavigationMenuPrimitive } from "@base-ui/react/navigation-menu";
import { cn } from "@pokedata/ui/lib/utils";

/**
 * Menu principal d'un site : des liens sur une ligne, dont certains ouvrent au survol (ou à la
 * flèche du bas) un panneau de sous-pages. L'entrée courante porte un trait au bas de la barre.
 */
function NavigationMenu({ className, children, ...props }: NavigationMenuPrimitive.Root.Props) {
  return (
    <NavigationMenuPrimitive.Root
      data-slot="navigation-menu"
      className={cn("h-full", className)}
      {...props}
    >
      <NavigationMenuPrimitive.List
        data-slot="navigation-menu-list"
        className="flex h-full items-stretch"
      >
        {children}
      </NavigationMenuPrimitive.List>
      <NavigationMenuPrimitive.Portal>
        <NavigationMenuPrimitive.Positioner
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="isolate z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) transition-[top,left,right,bottom] duration-200 ease-out data-instant:transition-none motion-reduce:transition-none"
        >
          <NavigationMenuPrimitive.Popup
            data-slot="navigation-menu-popup"
            className="relative h-(--popup-height) w-(--popup-width) origin-(--transform-origin) overflow-hidden rounded-2xl bg-popover text-popover-foreground shadow-lg ring-1 ring-border transition-[opacity,scale,width,height] duration-200 ease-out data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0 motion-reduce:transition-none"
          >
            <NavigationMenuPrimitive.Viewport className="relative size-full overflow-hidden" />
          </NavigationMenuPrimitive.Popup>
        </NavigationMenuPrimitive.Positioner>
      </NavigationMenuPrimitive.Portal>
    </NavigationMenuPrimitive.Root>
  );
}

function NavigationMenuItem({ className, ...props }: NavigationMenuPrimitive.Item.Props) {
  return (
    <NavigationMenuPrimitive.Item
      data-slot="navigation-menu-item"
      className={cn("relative flex", className)}
      {...props}
    />
  );
}

const entryClass =
  "relative flex items-center gap-1 px-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:bg-foreground after:opacity-0 hover:text-foreground focus-visible:text-foreground focus-visible:underline focus-visible:underline-offset-4 data-popup-open:text-foreground aria-[current]:font-semibold aria-[current]:text-foreground aria-[current]:after:opacity-100 xl:px-3.5 xl:after:inset-x-3.5";

/** Entrée qui ouvre un panneau. Avec `render={<Link />}`, un clic mène aussi à sa page. */
function NavigationMenuTrigger({ className, ...props }: NavigationMenuPrimitive.Trigger.Props) {
  return (
    <NavigationMenuPrimitive.Trigger
      data-slot="navigation-menu-trigger"
      className={cn(entryClass, className)}
      {...props}
    />
  );
}

/** Entrée sans sous-page : un simple lien. */
function NavigationMenuEntry({ className, ...props }: NavigationMenuPrimitive.Link.Props) {
  return (
    <NavigationMenuPrimitive.Link
      data-slot="navigation-menu-entry"
      className={cn(entryClass, className)}
      {...props}
    />
  );
}

function NavigationMenuContent({ className, ...props }: NavigationMenuPrimitive.Content.Props) {
  return (
    <NavigationMenuPrimitive.Content
      data-slot="navigation-menu-content"
      className={cn(
        "h-full w-[calc(100vw-1.5rem)] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none sm:w-max",
        className,
      )}
      {...props}
    />
  );
}

/** Lien dans un panneau : titre, et une ligne qui dit ce qu'on y trouve. */
function NavigationMenuLink({ className, ...props }: NavigationMenuPrimitive.Link.Props) {
  return (
    <NavigationMenuPrimitive.Link
      data-slot="navigation-menu-link"
      closeOnClick
      className={cn(
        "flex flex-col gap-0.5 rounded-lg px-3 py-2.5 outline-none transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-secondary",
        className,
      )}
      {...props}
    />
  );
}

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuEntry,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuTrigger,
};
