/**
 * Libellés courts des conditions de rencontre que PokeAPI ne traduit pas en français
 * (« Start a max raid with a difficulty of 5 stars. »). Les échanges et les objets, dont
 * l'identifiant désigne une entrée du catalogue, sont traduits à l'import.
 */
const LABELS: Record<string, string> = {
  "weather-normal": "Temps normal",
  "weather-overcast": "Nuageux",
  "weather-raining": "Pluie",
  "weather-thunderstorm": "Orage",
  "weather-snowing": "Neige",
  "weather-snowstorm": "Blizzard",
  "weather-sandstorm": "Tempête de sable",
  "weather-intense-sun": "Soleil intense",
  "weather-fog": "Brouillard",
  "max-den-rarity-common": "Antre commun",
  "max-den-rarity-rare": "Antre rare",
  "max-den-rarity-special": "Antre spécial",
  "headbutt-tree-common": "Arbre courant",
  "headbutt-tree-rare": "Arbre rare",
  "headbutt-tree-secret": "Arbre secret",
  "honey-tree-group-a": "Arbre à miel, groupe A",
  "honey-tree-group-b": "Arbre à miel, groupe B",
  "honey-tree-group-c": "Arbre à miel, groupe C",
  "great-marsh-daily-slot-none": "Absent du tirage du jour",
  "bug-catching-contest-yes": "Pendant le concours de capture d’insectes",
  "bug-catching-contest-no": "Hors concours de capture d’insectes",
  "backlot-mentioned": "Annoncé par le propriétaire du jardin",
  "backlot-not-mentioned": "Rien d’annoncé par le propriétaire du jardin",
  "berry-tree-type-blue": "Arbre à Baies bleues",
  "berry-tree-type-green": "Arbre à Baies vertes",
  "berry-tree-type-pink": "Arbre à Baies roses",
  "berry-tree-type-purple": "Arbre à Baies violettes",
  "berry-tree-type-red": "Arbre à Baies rouges",
  "berry-tree-type-yellow": "Arbre à Baies jaunes",
  "trash-can-type-daily": "Poubelle agitée, chaque jour",
  "trash-can-type-tuesday": "Poubelle agitée, le mardi",
  "trash-can-type-thursday": "Poubelle agitée, le jeudi",
  "johto-safari-blocks-inactive": "Sans effet des blocs",
  "save-data-from-lets-go-pikachu": "Sauvegarde de Let’s Go, Pikachu",
  "save-data-from-lets-go-eevee": "Sauvegarde de Let’s Go, Évoli",
  "starter-grookey": "Ouistempo choisi au départ",
  "starter-scorbunny": "Flambino choisi au départ",
  "starter-sobble": "Larméléon choisi au départ",
  "story-progress-before-hall-of-fame": "Avant le Panthéon",
  "story-progress-before-national-dex": "Avant le Pokédex National",
  "story-progress-catch-all-shadow-pokemon": "Après avoir capturé tous les Pokémon Obscurs",
  "story-progress-catch-five-ultra-beasts": "Après avoir capturé cinq Ultra-Chimères",
  "story-progress-master-dojo-complete-first-trial": "Après la première épreuve du dojo",
  "story-progress-master-dojo-complete-third-trial": "Après les trois épreuves du dojo",
  "story-progress-save-village-from-glastrier-spectrier":
    "Après avoir protégé le village de Blizzeval ou Spectreval",
  "trade-any-pokemon": "En échange de n’importe quel Pokémon",
  "trade-togepi-or-togetic": "En échange de Togepi ou Togetic",
  "other-choose-regidrago-pattern": "Motif de Regidrago activé",
  "other-choose-regieleki-pattern": "Motif de Regieleki activé",
  "other-eat-curry-with-cobalion-terrakion-virizion":
    "Après un curry avec Cobaltium, Terrakium et Viridium",
  "other-find-50-cavern-footprints": "Avec 50 empreintes de Terrakium",
  "other-find-50-grassland-footprints": "Avec 50 empreintes de Viridium",
  "other-find-50-iron-will-footprints": "Avec 50 empreintes de Cobaltium",
  "other-giratina-not-caught-in-distortion-world": "Si Giratina n’a pas été capturé avant",
  "other-grow-iceroot-carrot": "Avec la carotte de Blizzeval",
  "other-grow-shaderoot-carrot": "Avec la carotte de Spectreval",
  "other-regirock-regice-registeel-regieleki-regidrago-in-party":
    "Avec Regirock, Regice, Registeel, Regieleki et Regidrago dans l’équipe",
  "other-talked-to-32-people": "Après avoir parlé à 32 personnes",
  "other-witness-galarian-bird-fight": "Après le combat des oiseaux légendaires",
};

const SAFARI_BLOCKS: Record<string, string> = {
  forest: "Forêt",
  peak: "Montagne",
  plains: "Plaine",
  water: "Eau",
};

/** Conditions chiffrées : une par valeur dans la source, un seul modèle ici. */
const PATTERNS: [RegExp, (...groups: string[]) => string][] = [
  [/^max-den-rating-(\d)-star$/, (stars) => `Raid ${stars}★`],
  [/^coins-(\d+)$/, (coins) => `${coins} jetons`],
  [/^alolan-diglett-found-(\d+)$/, (count) => `${count} Taupiqueur d’Alola trouvés`],
  [/^friend-safari-slot-(\d)$/, (slot) => `Emplacement ${slot} du Safari`],
  [/^great-marsh-daily-slot-(\d+)-of-32$/, (count) => `Tirage du jour : ${count} sur 32`],
  [
    /^johto-safari-blocks-(forest|peak|plains|water)-min-(\d+)$/,
    (kind, points) => `Blocs ${SAFARI_BLOCKS[kind!]} : ${points} points`,
  ],
];

/** Libellé d'une condition, traduit ou raccourci en français quand la source ne l'est pas. */
export function conditionLabel(identifier: string, name: string, language: "fr" | "en") {
  if (language !== "fr") return name;
  const label = LABELS[identifier];
  if (label) return label;
  for (const [pattern, format] of PATTERNS) {
    const match = pattern.exec(identifier);
    if (match) return format(...match.slice(1));
  }
  return name;
}
