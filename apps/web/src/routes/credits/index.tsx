import { createFileRoute } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";

export const Route = createFileRoute("/credits/")({
  head: () => ({ meta: [{ title: "Crédits et sources · Pokedata" }] }),
  component: Page,
});

/** Notice MIT, commune à plusieurs sources : seule la ligne de copyright change. */
const MIT_NOTICE = [
  'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
  "The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.",
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
];

type Source = {
  name: string;
  url: string;
  use: string;
  license: string;
  /** Texte à reproduire avec les données, comme la licence le demande. */
  notice?: string[];
};

const SOURCES: Source[] = [
  {
    name: "PokéAPI",
    url: "https://github.com/PokeAPI/pokeapi",
    use: "Le catalogue : espèces, formes, statistiques, types, talents, attaques, objets, lieux, rencontres et traductions. Les données sont transformées pour être lues génération par génération.",
    license: "BSD 3-clause",
    notice: [
      "Copyright © 2013–2023 Paul Hallett and PokéAPI contributors (https://github.com/PokeAPI/pokeapi#contributing). Pokémon and Pokémon character names are trademarks of Nintendo. All rights reserved.",
      "Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:",
      "Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.",
      "Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.",
      "Neither the name of PokéAPI nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.",
      'THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.',
    ],
  },
  {
    name: "veekun / pokedex",
    url: "https://github.com/veekun/pokedex",
    use: "La base de données dont PokéAPI est issue, à l’origine de la plupart des valeurs historiques.",
    license: "MIT",
    notice: ["Copyright © 2009 Alex Munroe (Eevee)", ...MIT_NOTICE],
  },
  {
    name: "Smogon, via pkmn",
    url: "https://github.com/pkmn/smogon",
    use: "La section Stratégie : statistiques d’usage des combats Pokémon Showdown et sets rédigés par la communauté Smogon.",
    license: "MIT",
    notice: ["Copyright (c) 2019-2025 pkmn contributors", ...MIT_NOTICE],
  },
  {
    name: "PokéAPI / sprites",
    url: "https://github.com/PokeAPI/sprites",
    use: "Les illustrations, les sprites et les images d’objets.",
    license: "Images © The Pokémon Company",
  },
  {
    name: "Pokémon Pokopia, via pokopia-assets-cdn",
    url: "https://github.com/deeneydigital/pokopia-assets-cdn",
    use: "Les bâtiments, les décors et les ressources du Foyer.",
    license: "Images © Nintendo, Creatures, Game Freak et The Pokémon Company",
  },
];

function Page() {
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader>
        <PageTitle>Crédits et sources</PageTitle>
        <p className="text-muted-foreground">
          Pokedata met en forme des données rassemblées par d’autres. Voici lesquelles, et sous
          quelles licences.
        </p>
      </PageHeader>

      {SOURCES.map((source) => (
        <Section key={source.name}>
          <SectionHeader>
            <SectionTitle>
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="underline-offset-4 hover:underline"
              >
                {source.name}
              </a>
            </SectionTitle>
            <SectionDescription>{source.license}</SectionDescription>
          </SectionHeader>
          <SectionContent>
            <div className="flex flex-col gap-3">
              <p>{source.use}</p>
              {source.notice ? (
                <details>
                  <summary className="caption cursor-pointer text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4">
                    Texte de la licence
                  </summary>
                  <div
                    lang="en"
                    className="mt-3 flex flex-col gap-2 text-xs/relaxed wrap-anywhere text-muted-foreground"
                  >
                    {source.notice.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                </details>
              ) : null}
            </div>
          </SectionContent>
        </Section>
      ))}

      <Section id="marques">
        <SectionHeader>
          <SectionTitle>Marques et limites</SectionTitle>
        </SectionHeader>
        <SectionContent>
          <div className="flex flex-col gap-3">
            <p>
              Pokémon et les noms de Pokémon sont des marques de Nintendo. Pokedata est un site de
              passionnés, sans lien avec Nintendo, Creatures, GAME FREAK ou The Pokémon Company, ni
              avec les projets cités plus haut.
            </p>
            <p>
              Les données ont les trous de leurs sources : aucun lieu de rencontre pour la
              génération 9, Légendes : Arceus ou Diamant Étincelant et Perle Scintillante, et
              quelques textes qui n’existent qu’en anglais.
            </p>
          </div>
        </SectionContent>
      </Section>
    </PageContainer>
  );
}
