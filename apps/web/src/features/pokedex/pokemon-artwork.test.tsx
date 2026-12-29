import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it } from "vite-plus/test";

import { PokemonArtwork } from "./pokemon-artwork";
import { PokemonSprite } from "./pokemon-sprite";
import { illustrationUrl, shinySpriteUrl, spriteUrl } from "./sprites";

afterEach(cleanup);

it("bascule entre l'illustration normale et chromatique", () => {
  const { container, rerender } = render(<PokemonArtwork pokemonId={25} />);
  const image = container.querySelector("img")!;
  expect(image.getAttribute("src")).toBe(illustrationUrl(25, "hero", false));

  rerender(<PokemonArtwork pokemonId={25} shiny />);
  expect(image.getAttribute("src")).toBe(illustrationUrl(25, "hero", true));
});

it("se replie sur le sprite chromatique puis normal si l'illustration manque, et réinitialise au retour", () => {
  const { container, rerender } = render(<PokemonArtwork pokemonId={10277} shiny />);
  const image = container.querySelector("img")!;
  expect(image.getAttribute("src")).toBe(illustrationUrl(10277, "hero", true));
  expect(image.className).not.toContain("[image-rendering:pixelated]");

  fireEvent.error(image);
  expect(image.getAttribute("src")).toBe(shinySpriteUrl(10277));
  expect(image.className).toContain("[image-rendering:pixelated]");

  fireEvent.error(image);
  expect(image.getAttribute("src")).toBe(spriteUrl(10277));
  expect(image.className).toContain("[image-rendering:pixelated]");

  rerender(<PokemonArtwork pokemonId={10277} shiny={false} />);
  expect(image.getAttribute("src")).toBe(illustrationUrl(10277, "hero", false));
  expect(image.className).not.toContain("[image-rendering:pixelated]");
});

it("sert le sprite chromatique d'une forme avec repli progressif", () => {
  const { container } = render(<PokemonSprite pokemonId={25} formIdentifier="rock-star" shiny />);
  const image = container.querySelector("img")!;
  expect(image.getAttribute("src")).toBe(shinySpriteUrl("25-rock-star"));

  fireEvent.error(image);
  expect(image.getAttribute("src")).toBe(shinySpriteUrl(25));

  fireEvent.error(image);
  expect(image.getAttribute("src")).toBe(spriteUrl(25));
});
