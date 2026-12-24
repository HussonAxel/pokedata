import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@pokedata/ui/lib/utils";

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("[&_tr]:border-b", className)} {...props} />;
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("border-t bg-muted/50 font-medium [&>tr]:last:border-b-0", className)}
      {...props}
    />
  );
}

const tableRowVariants = cva(
  "transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
  {
    variants: {
      variant: {
        default: "border-b",
        // Suivie d'une ligne de note (`TableCell variant="note"`) : pas de filet entre les deux.
        annotated: "border-0",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function TableRow({
  className,
  variant,
  ...props
}: React.ComponentProps<"tr"> & VariantProps<typeof tableRowVariants>) {
  return (
    <tr
      data-slot="table-row"
      data-variant={variant}
      className={cn(tableRowVariants({ variant }), className)}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "caption h-10 px-3 text-left align-middle whitespace-nowrap text-muted-foreground [&:has([role=checkbox])]:pr-0",
        className,
      )}
      {...props}
    />
  );
}

const tableCellVariants = cva(
  "px-3 py-2.5 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
  {
    variants: {
      variant: {
        default: "",
        // Libellé principal d'une ligne.
        label: "font-medium",
        muted: "text-muted-foreground",
        // Valeur chiffrée : mono, alignée à droite (docs/design.md).
        numeric: "text-right tabular-nums",
        // Texte qui complète la ligne du dessus, sur toute la largeur.
        note: "pt-0 text-xs/relaxed whitespace-normal text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function TableCell({
  className,
  variant,
  ...props
}: React.ComponentProps<"td"> & VariantProps<typeof tableCellVariants>) {
  return (
    <td
      data-slot="table-cell"
      data-variant={variant}
      className={cn(tableCellVariants({ variant }), className)}
      {...props}
    />
  );
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
