import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import { cn } from "@pokedata/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const progressVariants = cva("block w-full overflow-hidden rounded-full bg-border/70", {
  variants: {
    size: {
      default: "h-1.5",
      sm: "h-1",
      lg: "h-2.5",
    },
  },
  defaultVariants: { size: "default" },
});

const indicatorVariants = cva("block h-full rounded-full transition-all", {
  variants: {
    // Ce que dit la barre : une avancée, un besoin bien couvert, moyen ou mal couvert.
    tone: {
      default: "bg-primary",
      success: "bg-success",
      warning: "bg-chart-2",
      danger: "bg-destructive",
    },
  },
  defaultVariants: { tone: "default" },
});

/** Barre d'avancement ; `aria-label` obligatoire si aucun texte ne la nomme. */
function Progress({
  className,
  size,
  tone,
  ...props
}: ProgressPrimitive.Root.Props &
  VariantProps<typeof progressVariants> &
  VariantProps<typeof indicatorVariants>) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={cn("block w-full min-w-0", className)}
      {...props}
    >
      <ProgressPrimitive.Track data-slot="progress-track" className={progressVariants({ size })}>
        <ProgressPrimitive.Indicator
          data-slot="progress-indicator"
          className={indicatorVariants({ tone })}
        />
      </ProgressPrimitive.Track>
    </ProgressPrimitive.Root>
  );
}

export { Progress };
