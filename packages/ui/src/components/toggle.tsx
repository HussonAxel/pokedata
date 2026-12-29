import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cn } from "@pokedata/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const toggleVariants = cva(
  "group/toggle inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-transparent font-medium whitespace-nowrap transition-colors outline-none select-none hover:text-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "text-muted-foreground hover:bg-accent aria-pressed:bg-accent",
        outline:
          "border-border bg-card text-foreground hover:bg-accent aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background",
        // Choix exclusif dans une barre pleine : l'option retenue ressort en encre.
        segment:
          "flex-1 text-muted-foreground aria-pressed:bg-foreground aria-pressed:text-background",
      },
      size: {
        default: "h-10 px-4 text-sm pointer-coarse:h-11",
        sm: "h-8.5 px-3 text-xs pointer-coarse:h-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
