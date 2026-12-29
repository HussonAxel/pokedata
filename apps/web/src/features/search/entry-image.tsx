import { cn } from "@pokedata/ui/lib/utils";
import type { SearchCategory } from "@/features/search/use-global-search";

/** Taille du visuel selon sa source : les sprites de Pokémon ont de larges marges. */
const imageClasses: Partial<Record<SearchCategory, string>> = {
  pokemon: "size-10 -my-2 -mx-1",
  moves: "size-5",
};

export function EntryImage({ src, category }: { src: string; category: SearchCategory }) {
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      className={cn("size-7 object-contain [image-rendering:pixelated]", imageClasses[category])}
      onError={(event) => {
        event.currentTarget.style.visibility = "hidden";
      }}
    />
  );
}
