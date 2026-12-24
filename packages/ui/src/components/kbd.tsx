import { cn } from "@pokedata/ui/lib/utils";

/** Touche de clavier. */
function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "pointer-events-none inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md border bg-muted px-1.5 font-sans text-xs font-medium text-muted-foreground select-none",
        className,
      )}
      {...props}
    />
  );
}

export { Kbd };
