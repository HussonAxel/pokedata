import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";

const LIST_MARK = "* ";

/** Effet précis d'un talent ou d'une attaque : paragraphes, et listes marquées d'une étoile. */
export function EffectSection({ effect }: { effect: string }) {
  const blocks = effect
    // La source marque quelques mots en italique : « *Bug*: … ».
    .replace(/\*([^*\n]+)\*/g, "$1")
    .split(/\n\s*\n/)
    .map((block) => block.split("\n").map((line) => line.trim().replace(/ {2,}/g, " ")));

  return (
    <Section id="effet">
      <SectionHeader>
        <SectionTitle>Effet détaillé</SectionTitle>
        <SectionDescription>
          Fonctionnement dans les jeux récents, tel que relevé par veekun. Il peut différer dans les
          jeux plus anciens.
        </SectionDescription>
      </SectionHeader>
      <SectionContent>
        <div className="flex flex-col gap-3">
          {blocks.map((lines, index) =>
            lines.every((line) => line.startsWith(LIST_MARK)) ? (
              <ul key={index} className="flex list-disc flex-col gap-1 pl-5">
                {lines.map((line) => (
                  <li key={line}>{line.slice(LIST_MARK.length)}</li>
                ))}
              </ul>
            ) : (
              <p key={index}>{lines.join(" ")}</p>
            ),
          )}
        </div>
      </SectionContent>
    </Section>
  );
}
