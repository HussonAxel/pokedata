import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@pokedata/ui/components/select";
import { useId, type ComponentProps } from "react";

/** Choix de la génération consultée ; le libellé reste visible au-dessus, sauf `hideLabel`. */
export function GenerationSelect({
  value,
  generations,
  onValueChange,
  label = "Génération consultée",
  hideLabel = false,
  size,
}: {
  value: number;
  generations: number[];
  onValueChange: (generation: number) => void;
  label?: string;
  /** Le menu affiche déjà « Génération N » : le libellé peut ne servir qu'aux lecteurs d'écran. */
  hideLabel?: boolean;
  size?: ComponentProps<typeof SelectTrigger>["size"];
}) {
  const labelId = useId();
  const items = generations.map((id) => ({ value: id, label: `Génération ${id}` }));

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={labelId} className={hideLabel ? "sr-only" : "caption text-muted-foreground"}>
        {label}
      </span>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onValueChange(next);
        }}
      >
        <SelectTrigger
          aria-labelledby={labelId}
          size={size}
          className={hideLabel ? "" : "min-w-40"}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="w-auto min-w-(--anchor-width)">
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
