import * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@pokedata/ui/lib/utils";

import { Separator } from "@pokedata/ui/components/separator";

function ItemGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="list"
      data-slot="item-group"
      className={cn(
        "group/item-group flex w-full flex-col gap-4 has-data-[size=sm]:gap-2.5 has-data-[size=xs]:gap-2",
        className,
      )}
      {...props}
    />
  );
}

function ItemSeparator({ className, ...props }: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="item-separator"
      orientation="horizontal"
      className={cn("my-2", className)}
      {...props}
    />
  );
}

const itemVariants = cva(
  "group/item flex w-full flex-wrap items-center rounded-2xl border text-sm transition-colors duration-100 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring [a]:transition-colors [a]:hover:bg-accent [a]:active:bg-accent [button]:w-full [button]:text-left [button]:hover:bg-accent [button]:active:bg-accent",
  {
    variants: {
      variant: {
        default: "border-transparent",
        outline: "border-border bg-card",
        // Contour avec un léger anneau : ce qui doit ressortir (talent caché).
        signal: "border-border ring-1 ring-signal/30",
        muted: "border-transparent bg-muted/50",
        // Ligne d'une colonne de navigation : l'élément sélectionné s'inverse.
        column:
          "border-transparent data-selected:bg-foreground data-selected:text-background [a]:data-selected:hover:bg-foreground",
        // Comme `column`, en carte détourée : une colonne large affichée en grille.
        "column-card":
          "border-border bg-card data-selected:border-foreground data-selected:bg-foreground data-selected:text-background [a]:data-selected:hover:bg-foreground",
        // Comme `column`, mais le fond de la ligne sélectionnée est un indicateur
        // partagé qui glisse derrière les lignes (voir `ColumnList`).
        "column-indicator":
          "relative border-transparent data-selected:text-background [a]:data-selected:hover:bg-transparent [a]:data-selected:active:bg-transparent",
      },
      size: {
        default: "gap-3 px-4 py-3",
        sm: "gap-3 px-3.5 py-2.5",
        xs: "gap-2 px-2.5 py-2 in-data-[slot=dropdown-menu-content]:p-0",
        row: "h-11 flex-nowrap gap-3 rounded-xl px-3 py-0 text-sm",
        "row-lg": "h-14 flex-nowrap gap-3 rounded-xl px-3 py-0 text-sm",
        "row-xl": "h-20 flex-nowrap gap-4 rounded-2xl px-3 py-0 text-sm",
        // Vignette d'une grille serrée : le contenu occupe toute la case, fond compris.
        tile: "h-full flex-col flex-nowrap gap-0 overflow-hidden rounded-xl hover:border-border-strong p-0 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Item({
  className,
  variant = "default",
  size = "default",
  render,
  ...props
}: useRender.ComponentProps<"div"> & VariantProps<typeof itemVariants>) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(itemVariants({ variant, size, className })),
      },
      props,
    ),
    render,
    state: {
      slot: "item",
      variant,
      size,
    },
  });
}

const itemMediaVariants = cva(
  "flex shrink-0 items-center justify-center gap-2 group-has-data-[slot=item-description]/item:translate-y-0.5 group-has-data-[slot=item-description]/item:self-start [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        icon: "[&_svg:not([class*='size-'])]:size-4",
        image:
          "size-10 overflow-hidden rounded-lg group-data-[size=sm]/item:size-8 group-data-[size=xs]/item:size-6 [&_img]:size-full [&_img]:object-cover",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function ItemMedia({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof itemMediaVariants>) {
  return (
    <div
      data-slot="item-media"
      data-variant={variant}
      className={cn(itemMediaVariants({ variant, className }))}
      {...props}
    />
  );
}

function ItemContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-content"
      className={cn(
        "flex flex-1 flex-col gap-1 group-data-[size=xs]/item:gap-0 group-data-[size=row-xl]/item:gap-2 [&+[data-slot=item-content]]:flex-none",
        className,
      )}
      {...props}
    />
  );
}

function ItemTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-title"
      className={cn(
        "line-clamp-1 flex w-fit items-center gap-2 text-sm font-medium underline-offset-4 group-data-[size=row-xl]/item:text-base group-data-[size=row-xl]/item:font-semibold",
        className,
      )}
      {...props}
    />
  );
}

function ItemDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="item-description"
      className={cn(
        "line-clamp-2 text-left text-xs/relaxed font-normal text-muted-foreground group-data-selected/item:text-background/70 group-data-[size=xs]/item:text-xs/relaxed [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary",
        className,
      )}
      {...props}
    />
  );
}

function ItemActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="item-actions" className={cn("flex items-center gap-2", className)} {...props} />
  );
}

function ItemHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-header"
      className={cn("flex basis-full items-center justify-between gap-2", className)}
      {...props}
    />
  );
}

function ItemFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-footer"
      className={cn("flex basis-full items-center justify-between gap-2", className)}
      {...props}
    />
  );
}

export {
  Item,
  ItemMedia,
  ItemContent,
  ItemActions,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
  ItemDescription,
  ItemHeader,
  ItemFooter,
};
