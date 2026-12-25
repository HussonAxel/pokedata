import { MISSING_MACHINE_MOVES, MISSING_REMINDER_MOVES } from "./corrections-moves.ts";

/**
 * Erreurs connues de PokéAPI, corrigées à chaque import. Chaque valeur a été relevée en
 * comparant le catalogue à Pokémon Showdown, puis confirmée par une autre référence (Serebii,
 * Pokémon Database, Poképédia). Ne rien ajouter ici sans deux sources d'accord : Showdown se
 * trompe aussi (groupe d'œufs de Terracool).
 *
 * Une correction qui ne trouve plus rien à changer n'échoue pas : la source l'a reprise.
 */

type MoveColumn = "power" | "pp" | "accuracy" | "priority";

/** Valeur d'une attaque de la génération `from` à la génération `to` incluses. */
type MoveCorrection = {
  move: string;
  column: MoveColumn;
  value: number | null;
  from: number;
  to: number;
};

const between = (
  moves: string[],
  column: MoveColumn,
  value: number | null,
  from: number,
  to: number,
): MoveCorrection[] => moves.map((move) => ({ move, column, value, from, to }));

export const MOVE_CORRECTIONS: MoveCorrection[] = [
  // Soins ramenés de 10 à 5 PP en neuvième génération seulement.
  ...between(["recover", "roost"], "pp", 10, 4, 8),
  ...between(["slack-off", "shore-up"], "pp", 10, 3, 8),
  ...between(["rest", "soft-boiled", "milk-drink"], "pp", 10, 1, 8),
  ...between(["mind-reader"], "pp", 5, 2, 4),
  ...between(["struggle"], "pp", 10, 1, 1),
  // La source garde la valeur de Légendes : Arceus.
  ...between(["take-heart"], "pp", 15, 9, 9),

  // Puissances retouchées en neuvième génération, sans trace dans la source.
  ...between(["luster-purge"], "power", 70, 3, 8),
  ...between(["grassy-glide"], "power", 70, 8, 8),
  ...between(["wicked-blow"], "power", 80, 8, 8),
  ...between(["glacial-lance"], "power", 130, 8, 8),
  // Puissance variable : la source écrit 1 ou un minimum, pris pour une vraie puissance.
  ...between(["hidden-power"], "power", null, 2, 5),
  ...between(["punishment"], "power", null, 4, 7),
  ...between(["ruination", "comeuppance"], "power", null, 9, 9),

  // Priorités d'avant la cinquième génération.
  ...between(["whirlwind", "roar"], "priority", 0, 1, 1),
  ...between(["whirlwind", "roar"], "priority", -1, 2, 2),
  ...between(["counter"], "priority", -1, 1, 2),
  ...between(["mirror-coat"], "priority", -1, 2, 2),
  ...between(["bide"], "priority", 0, 1, 3),
  ...between(["protect", "detect", "endure"], "priority", 2, 2, 2),
  ...between(["protect", "detect", "endure"], "priority", 3, 3, 4),
  ...between(["extreme-speed"], "priority", 1, 2, 4),
  ...between(["fake-out"], "priority", 1, 3, 4),
  ...between(["ally-switch"], "priority", 1, 5, 6),

  // 0 veut dire « ne rate jamais » dans la source, pas « 0 % ».
  ...between(["burning-bulwark", "tachyon-cutter", "dragon-cheer"], "accuracy", null, 9, 9),
  ...between(["nature-power"], "accuracy", 95, 3, 3),
  ...between(["mind-reader", "lock-on", "foresight", "odor-sleuth"], "accuracy", 100, 2, 3),
];

/** Attaques que la source prête à une forme alors que seule une autre forme les apprend. */
const FOREIGN_MACHINE_MOVES: Record<string, string> = {
  // CT des formes de Hisui.
  typhlosion: "night-shade poltergeist confuse-ray calm-mind hex spite",
  samurott: "dark-pulse throat-chop lash-out snarl",
  decidueye:
    "aura-sphere coaching brick-break rock-tomb focus-punch upper-hand focus-blast bulk-up close-combat reversal scary-face taunt",
  // Ursaking et sa forme Lune Vermeille.
  ursaluna: "vacuum-wave",
  "ursaluna-bloodmoon":
    "metronome close-combat charm aerial-ace bulk-up fake-tears play-rough drain-punch",
  // Wimessir mâle.
  "indeedee-female": "psychic-noise expanding-force gravity",
};

/** Méga-Gemmes et Baies que la source ne nomme dans aucune langue. */
const ITEM_NAMES: Record<string, string> = {
  clefablite: "Mélodelfite",
  victreebelite: "Empiflorite",
  starminite: "Starossite",
  dragoninite: "Dracolossite",
  meganiumite: "Méganiumite",
  feraligite: "Aligatueurite",
  skarmorite: "Airmurite",
  froslassite: "Momartikite",
  heatranite: "Heatranite",
  darkranite: "Darkraïte",
  emboarite: "Roitiflamite",
  excadrite: "Minotaupite",
  scolipite: "Brutapodite",
  scraftinite: "Baggaïdite",
  eelektrossite: "Ohmassacrite",
  chandelurite: "Lugulabrite",
  chesnaughtite: "Blindépiquite",
  delphoxite: "Goupelinite",
  greninjite: "Amphinolite",
  pyroarite: "Néméliosite",
  floettite: "Floettite",
  malamarite: "Sepiatrocite",
  barbaracite: "Golgopathite",
  dragalgite: "Kravarekite",
  hawluchanite: "Brutalibrite",
  zygardite: "Zygardite",
  drampanite: "Draïeulite",
  zeraorite: "Zeraorite",
  falinksite: "Hexadronite",
  "raichunite-x": "Raichuïte X",
  "raichunite-y": "Raichuïte Y",
  chimechite: "Éokite",
  "absolite-z": "Absolite Z",
  staraptite: "Étouraptorite",
  "garchompite-z": "Carchacrokite Z",
  "lucarionite-z": "Lucarite Z",
  golurkite: "Golemastokite",
  meowsticite: "Mistigrixite",
  crabominite: "Crabominablite",
  golisopite: "Sarmuraïte",
  magearnite: "Magearnite",
  scovillainite: "Scovilainite",
  baxcalibrite: "Glaivodite",
  tatsugirinite: "Nigirigonite",
  glimmoranite: "Floréclatite",
  "roseli-berry": "Baie Selro",
};

/** Talents récents, encore sans nom français dans la source. */
const ABILITY_NAMES: Record<string, string> = {
  eelevate: "Lévitaboost",
  "fire-mane": "Crinière de Feu",
  "aura-guard": "Aura Protectrice",
  "special-order": "Saveur Spéciale",
};

/** Lieux que la source ne nomme dans aucune langue. */
const LOCATION_NAMES: Record<string, string> = {
  "hoenn-pokecenter": "Centre Pokémon de Hoenn",
  "hoenn-pokemart": "Boutique Pokémon de Hoenn",
  "johto-pokemart": "Boutique Pokémon de Johto",
  "kalos-berry-fields": "Champ de Baies",
  "kanto-pokecenter": "Centre Pokémon de Kanto",
  "kanto-pokemart": "Boutique Pokémon de Kanto",
  "mirage-island": "Île Mirage",
  "sinnoh-pokemart": "Boutique Pokémon de Sinnoh",
};

/** Noms français actuels, quand la source garde celui d'un ancien jeu. */
const RENAMED_MOVES: Record<string, string> = { "shift-gear": "Change-Vitesse" };
const RENAMED_ABILITIES: Record<string, string> = { illuminate: "Luminescence" };

/** Variétés que la source nomme mal, ou du même nom qu'une autre : [français, anglais]. */
const VARIETY_NAMES: Record<string, [fr: string, en: string]> = {
  "floette-eternal": ["Floette Éternelle", "Eternal Flower Floette"],
  "meowstic-male-mega": ["Méga-Mistigrix Mâle", "Mega Meowstic (Male)"],
  "meowstic-female-mega": ["Méga-Mistigrix Femelle", "Mega Meowstic (Female)"],
  "zygarde-10-power-construct": [
    "Zygarde Forme 10 % (Rassemblement)",
    "10% Zygarde (Power Construct)",
  ],
  "zygarde-50-power-construct": [
    "Zygarde Forme 50 % (Rassemblement)",
    "50% Zygarde (Power Construct)",
  ],
};

/** Déclencheurs d'évolution dont la traduction ne se comprend pas seule, par identifiant. */
const EVOLUTION_TRIGGERS: Record<string, string> = {
  shed: "Place libre dans l’équipe et une Poké Ball, quand Ningale devient Ninjask au niveau 20",
  spin: "Tourner sur soi-même, le Pokémon tenant un objet « en Sucre »",
  "take-damage": "Passer sous la grande arche",
  "three-defeated-bisharp":
    "Montée de niveau après avoir vaincu trois Scalproie qui tiennent un Emblème du Général",
  "gimmighoul-coins": "Montée de niveau avec 999 Pièces de Mordudor dans le Sac",
};

const text = (value: string) => `'${value.replaceAll("'", "''")}'`;
const pairs = (names: Record<string, string>) =>
  Object.entries(names)
    .map(([identifier, name]) => `(${text(identifier)}, ${text(name)})`)
    .join(", ");
/** Couples (variété, attaque) d'un tableau « variété : attaques séparées par des espaces ». */
const learners = (moves: Record<string, string>) =>
  Object.entries(moves)
    .flatMap(([pokemon, list]) =>
      list.split(" ").map((move) => `(${text(pokemon)}, ${text(move)})`),
    )
    .join(", ");

const moveValues = (column: MoveColumn) =>
  MOVE_CORRECTIONS.filter((entry) => entry.column === column)
    .map((entry) => `(${text(entry.move)}, ${entry.value ?? "null"}, ${entry.from}, ${entry.to})`)
    .join(", ");

/** Écarlate et Violet, et les méthodes « CT » et « réapprentissage » de PokéAPI. */
const SCARLET_VIOLET = 25;
const MACHINE = 4;
const REMINDER = 13;

const missingMoves = (moves: Record<string, string>, method: number) => `
  insert into pokemon_move (pokemon_id, version_group_id, move_id, method_id, level, "order")
  select p.id, ${SCARLET_VIOLET}, m.id, ${method}, 0, null
    from (values ${learners(moves)}) as missing(pokemon, move)
    join pokemon p on p.identifier = missing.pokemon
    join move m on m.identifier = missing.move
   where not exists (
     select 1 from pokemon_move known
      where known.pokemon_id = p.id and known.move_id = m.id
        and known.version_group_id = ${SCARLET_VIOLET} and known.method_id = ${method}
   )`;

const nameUpdate = (
  target: string,
  owner: string,
  ownerColumn: string,
  names: Record<string, string>,
) => `
  insert into ${target} (${ownerColumn}, language, name)
  select owner.id, 'fr', fixed.name
    from (values ${pairs(names)}) as fixed(identifier, name)
    join ${owner} owner on owner.identifier = fixed.identifier
  on conflict (${ownerColumn}, language) do update set name = excluded.name`;

/** Sans nom français, une entrée disparaîtrait des listes : elle garde son nom anglais. */
const englishFallback = (target: string, ownerColumn: string) => `
  insert into ${target} (${ownerColumn}, language, name)
  select ${ownerColumn}, 'fr', name from ${target} where language = 'en'
  on conflict (${ownerColumn}, language) do nothing`;

export const CORRECTIONS: { label: string; sql: string }[] = [
  ...(["power", "pp", "accuracy", "priority"] as const).map((column) => ({
    label: `correction : ${column}`,
    sql: `update move_stat ms set ${column} = fixed.value
      from (values ${moveValues(column)}) as fixed(move, value, from_generation, to_generation),
        move m, version_group vg
      where m.identifier = fixed.move and ms.move_id = m.id and vg.id = ms.version_group_id
        and vg.generation_id between fixed.from_generation and fixed.to_generation
        and ms.${column} is distinct from fixed.value::int`,
  })),
  {
    // La précision 0 n'existe pas : c'est une attaque qui ne rate jamais.
    label: "correction : précision nulle",
    sql: "update move_stat set accuracy = null where accuracy = 0",
  },
  {
    // Physique dans X, Y, Rubis Oméga et Saphir Alpha, spéciale ensuite. La source ne suit
    // pas les changements de catégorie après la quatrième génération.
    label: "correction : Sheauriken",
    sql: `update move_stat ms set damage_class = 'physical' from move m, version_group vg
      where m.identifier = 'water-shuriken' and ms.move_id = m.id
        and vg.id = ms.version_group_id and vg.generation_id = 6`,
  },
  {
    // La source intervertit Attaque et Défense d'Hexagel d'avant la septième génération.
    label: "correction : Hexagel",
    sql: `update pokemon_stat ps set base_stat = fixed.value
      from (values ('attack', 50), ('defense', 30)) as fixed(stat, value), stat s, pokemon p
      where p.identifier = 'cryogonal' and ps.pokemon_id = p.id and s.identifier = fixed.stat
        and ps.stat_id = s.id and ps.generation_id in (5, 6)`,
  },
  {
    // Puanteur et Gaz Inhibiteur datent de la huitième génération : avant, Lévitation seule.
    label: "correction : talents de Smogo",
    sql: `delete from pokemon_ability pa using pokemon p, ability a
      where p.identifier in ('koffing', 'weezing') and pa.pokemon_id = p.id
        and a.id = pa.ability_id and a.identifier <> 'levitate' and pa.generation_id < 8`,
  },
  {
    // Gigamax et Infinimax : le jeu affiche « ???,? kg », la source écrit 1 000 kg.
    label: "correction : poids inconnus",
    sql: `update pokemon set weight = null
      where weight = 10000 and identifier ~ '-(gmax|eternamax)$'`,
  },
  {
    // Pomdramour : 9,7 livres pris pour des kilos. Lune Vermeille : mesures d'Ursaking.
    label: "correction : tailles et poids",
    sql: `update pokemon p set height = fixed.height, weight = fixed.weight
      from (values ('dipplin', 4, 44), ('ursaluna-bloodmoon', 27, 3330))
        as fixed(identifier, height, weight)
      where p.identifier = fixed.identifier`,
  },
  {
    // Niveau 0 : apprise en évoluant. Un Pokémon sans pré-évolution la connaît au départ.
    label: "correction : attaques de départ",
    sql: `update pokemon_move pm set level = 1
      from pokemon p join species s on s.id = p.species_id
      where p.id = pm.pokemon_id and pm.method_id = 1 and pm.level = 0
        and s.evolves_from_species_id is null
        and p.is_default and not exists (
          select 1 from pokemon_move known
           where known.pokemon_id = pm.pokemon_id and known.move_id = pm.move_id
             and known.version_group_id = pm.version_group_id
             and known.method_id = 1 and known.level = 1
        )`,
  },
  {
    label: "correction : CT d'une autre forme",
    sql: `delete from pokemon_move pm
      using (values ${learners(FOREIGN_MACHINE_MOVES)}) as foreign_move(pokemon, move),
        pokemon p, move m
      where p.identifier = foreign_move.pokemon and m.identifier = foreign_move.move
        and pm.pokemon_id = p.id and pm.move_id = m.id
        and pm.version_group_id = ${SCARLET_VIOLET} and pm.method_id = ${MACHINE}`,
  },
  { label: "correction : CT manquantes", sql: missingMoves(MISSING_MACHINE_MOVES, MACHINE) },
  {
    label: "correction : réapprentissage",
    sql: missingMoves(MISSING_REMINDER_MOVES, REMINDER),
  },
  {
    label: "correction : noms d'objets",
    sql: nameUpdate("item_name", "item", "item_id", ITEM_NAMES),
  },
  {
    // Sans nom dans aucune langue, un objet disparaîtrait des listes : son identifiant sert
    // de repli, « raichunite-x » → « Raichunite X ».
    label: "correction : objets sans nom",
    sql: `insert into item_name (item_id, language, name)
      select i.id, l.language, coalesce(en.name, initcap(replace(i.identifier, '-', ' ')))
        from item i
        cross join (values ('fr'), ('en')) as l(language)
        left join item_name en on en.item_id = i.id and en.language = 'en'
      on conflict (item_id, language) do nothing`,
  },
  {
    label: "correction : noms de talents",
    sql: nameUpdate("ability_name", "ability", "ability_id", {
      ...ABILITY_NAMES,
      ...RENAMED_ABILITIES,
    }),
  },
  { label: "correction : talents sans nom", sql: englishFallback("ability_name", "ability_id") },
  {
    label: "correction : noms d'attaques",
    sql: nameUpdate("move_name", "move", "move_id", RENAMED_MOVES),
  },
  { label: "correction : attaques sans nom", sql: englishFallback("move_name", "move_id") },
  {
    label: "correction : noms de lieux",
    sql: nameUpdate("location_name", "location", "location_id", LOCATION_NAMES),
  },
  {
    label: "correction : déclencheurs d'évolution",
    sql: `update evolution_trigger_name n set name = fixed.name
      from (values ${pairs(EVOLUTION_TRIGGERS)}) as fixed(identifier, name),
        staging.evolution_triggers t
      where t.identifier = fixed.identifier and n.trigger_id = t.id::int and n.language = 'fr'`,
  },
  {
    // Pierre Foudre dès Légendes : Arceus ; la source ne la connaît qu'en neuvième génération.
    label: "correction : évolution de Tarinor",
    sql: `update pokemon_evolution e set version_group_id = vg.id
      from pokemon p, item i, version_group vg
      where p.identifier = 'probopass' and e.to_pokemon_id = p.id
        and i.identifier = 'thunder-stone' and e.trigger_item_id = i.id
        and vg.identifier = 'legends-arceus'`,
  },
  {
    // Diamant Étincelant et Perle Scintillante : la source écrit le numéro d'un autre objet.
    label: "correction : évolution de Barpau",
    sql: `update pokemon_evolution e set held_item_id = scale.id
      from species s, item scale, item meteorite
      where s.identifier = 'milotic' and e.evolved_species_id = s.id
        and scale.identifier = 'prism-scale' and meteorite.identifier = 'meteorite'
        and e.held_item_id = meteorite.id`,
  },
  {
    // Une ligne par parfum et par décor (63) : le nom du déclencheur dit déjà tout ce qui
    // compte pour évoluer, l'objet et l'heure ne changent que l'apparence.
    label: "correction : évolution de Crèmy",
    sql: `delete from pokemon_evolution e using species s
      where s.identifier = 'alcremie' and e.evolved_species_id = s.id
        and e.id > (select min(id) from pokemon_evolution where evolved_species_id = s.id)`,
  },
  {
    label: "correction : conditions de Crèmy",
    sql: `update pokemon_evolution e set held_item_id = null, time_of_day = null
      from species s where s.identifier = 'alcremie' and e.evolved_species_id = s.id`,
  },
  {
    label: "correction : noms de variétés",
    sql: `update pokemon_name n set name = fixed.name
      from (values ${Object.entries(VARIETY_NAMES)
        .flatMap(([identifier, [fr, en]]) => [
          `(${text(identifier)}, 'fr', ${text(fr)})`,
          `(${text(identifier)}, 'en', ${text(en)})`,
        ])
        .join(", ")}) as fixed(identifier, language, name), pokemon p
      where p.identifier = fixed.identifier and n.pokemon_id = p.id and n.language = fixed.language`,
  },
];
