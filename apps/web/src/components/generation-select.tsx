import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@pokedata/ui/components/select";
import { cn } from "@pokedata/ui/lib/utils";
import { useId } from "react";

/** Choix de la génération consultée ; le libellé reste visible au-dessus, sauf `hideLabel`. */
export function GenerationSelect({
  value,
  generations,
  onValueChange,
  label = "Génération consultée",
  hideLabel = false,
}: {
  value: number;
  generations: number[];
  onValueChange: (generation: number) => void;
  label?: string;
  /**
   * Le menu affiche déjà « Génération N » : le libellé peut ne servir qu'aux lecteurs d'écran,
   * partout ou seulement quand la place manque (`narrow` : le menu s'abrège alors en « Gén. N »).
   */
  hideLabel?: boolean | "narrow";
}) {
  const labelId = useId();
  const items = generations.map((id) => ({ value: id, label: `Génération ${id}` }));

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span
        id={labelId}
        className={cn(
          hideLabel === true ? "sr-only" : "label-mono text-muted-foreground",
          hideLabel === "narrow" && "@max-lg:sr-only",
        )}
      >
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
          className={hideLabel === "narrow" ? "w-full @lg:min-w-40" : "min-w-40"}
        >
          {hideLabel === "narrow" ? (
            <SelectValue>
              {(generation: number) => (
                <>
                  <span className="@lg:hidden">Gén. {generation}</span>
                  <span className="@max-lg:hidden">Génération {generation}</span>
                </>
              )}
            </SelectValue>
          ) : (
            <SelectValue />
          )}
        </SelectTrigger>
        <SelectContent>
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
