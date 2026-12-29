import { FeaturedPokemon } from "@/features/home/featured-pokemon";
import { HomeSearch } from "@/features/home/home-search";

export function HomeHero({ generationId }: { generationId: number }) {
  return (
    <header className="grid items-center gap-5 pt-4 @lg/page:gap-8 @4xl/page:grid-cols-[1.2fr_1fr] @4xl/page:py-8 @6xl/page:gap-20 @6xl/page:py-12">
      <div className="flex min-w-0 flex-col gap-5 @4xl/page:gap-7">
        <h1 className="text-4xl leading-none font-semibold tracking-tighter @lg/page:text-5xl @5xl/page:text-6xl">
          Quel Pokémon
          <br />
          cherchez-vous&nbsp;?
        </h1>
        <p className="text-base text-balance text-muted-foreground @5xl/page:text-lg">
          Faiblesses, attaques et lieux de capture, jeu par jeu.
        </p>
        <HomeSearch />
      </div>
      <FeaturedPokemon key={generationId} generationId={generationId} />
    </header>
  );
}
