# Ingestion des données PokéAPI

Les données du catalogue (espèces, formes, attaques, talents, objets, baies, types,
lieux, rencontres, traductions) proviennent des CSV du dépôt
[`PokeAPI/pokeapi`](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv),
eux-mêmes issus de [`veekun/pokedex`](https://github.com/veekun/pokedex).

On importe les CSV, pas l'API REST : les fichiers sont déjà relationnels,
pèsent environ 42 Mo au total et s'obtiennent en un téléchargement, là où l'API
demanderait des milliers de requêtes pour la même information.

## Licences et attribution

- `PokeAPI/pokeapi` : BSD 3-clause.
- `veekun/pokedex` : MIT.

Les deux autorisent la redistribution en conservant la notice de copyright. La
clause BSD interdit d'utiliser le nom PokéAPI pour promouvoir le site. La page
`/credits` reproduit les deux notices et rappelle que Pokémon et les noms de
personnages sont des marques de Nintendo : la compléter quand une source s'ajoute.

## Les deux couches

```
CSV (185 fichiers, ~42 Mo)
   |  ingest:stage — COPY brut, une table par fichier, tout en text
schéma staging     — miroir du dépôt, détruit et reconstruit à chaque import
   |  ingest:transform — transformations SQL, typage, choix de modélisation
schéma public      — modèle Drizzle interrogé par l'application
```

`staging` est mécanique et ne contient aucune décision métier. Faire évoluer le
modèle domaine ne demande donc que de réécrire une transformation sur des données
déjà locales : aucun retéléchargement, aucun code d'ingestion à retoucher.

## Commandes

```bash
pnpm ingest:fetch       # télécharge les CSV dans packages/ingest/.cache/csv
pnpm ingest:stage       # charge les CSV dans le schéma staging
pnpm ingest:transform   # staging -> modèle métier (schéma public)
pnpm ingest:strategy    # statistiques Smogon -> competitive_format, format_pokemon
```

`ingest:strategy` se lance après `ingest:transform` (il associe les noms Showdown
aux variétés du catalogue) et se rejoue chaque mois, quand Smogon publie ses
statistiques. Sources : usages de [data.pkmn.cc](https://data.pkmn.cc/stats/) et
sets d'analyse de [pkmn.github.io/smogon](https://pkmn.github.io/smogon/data/sets/).
Les formats proposés se lisent dans l'index de data.pkmn.cc : tiers d'Ubers à LC,
VGC de chaque année et Pokémon Champions. Une nouvelle année de VGC arrive donc
d'elle-même (`packages/ingest/src/strategy-formats.ts`).

Chaque format garde le dernier mois assez joué pour être représentatif, pas
forcément le dernier mois publié. Les fichiers ne le précisent pas : le mois
(`competitive_format.period`) et la régulation VGC se retrouvent en cherchant le
même nombre de combats dans
[latest.json](https://github.com/pkmn/smogon/blob/main/smogon/latest.json). Sans
correspondance, `period` reste vide et le site n'affiche pas de date.

Tout est téléchargé avant d'écrire en base : le site ne lit jamais des tables
vides pendant l'import.

`ingest:fetch` résout la référence Git en SHA de commit et l'enregistre dans
`.cache/source.json`. Pour rejouer un import à l'identique :

```bash
POKEAPI_REF=<sha> pnpm ingest:fetch
```

## Traçabilité

`ingest:stage` écrit une ligne dans `ingest.import_run` : dépôt, référence, SHA,
date du commit source, durée, statut, nombre de tables et de lignes par table.
Cette table est la version du catalogue ; son identifiant alimentera les clés de
cache TanStack Query côté application, pour qu'une publication de nouvelles
données invalide les caches au lieu de dépendre d'un `staleTime`.

Le chargement s'exécute dans une transaction : en cas d'échec, le schéma
`staging` de l'import précédent reste intact, et l'exécution est tout de même
tracée avec son erreur.

## Données historiques

Les valeurs qui changent d'une époque à l'autre sont résolues **une fois à
l'import**, et matérialisées par génération : `pokemon_type`, `pokemon_stat`,
`pokemon_ability` et `type_efficacy` portent toutes une colonne `generation_id`.
Une requête applicative n'a donc jamais à arbitrer entre valeur courante et valeur
passée.

Les attaques sont matérialisées **par jeu** (`move_stat.version_group_id`), car elles
changent parfois au sein d'une génération : Hypnose a 70 de précision dans Diamant et
Perle, 60 à partir de Platine. Quand le jeu n'est pas connu (page d'une attaque, liste
d'un type), `moveStatAt` dans `packages/api/src/move-stat.ts` prend le dernier jeu
principal de la génération. Les colonnes de valeurs de `move` sont les valeurs
actuelles : ne pas les afficher.

Les tables historiques de la source n'ont pas toutes la même sémantique, et les
confondre produit des données fausses :

| Table source             | Sémantique                                                                                     | Résolution                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `pokemon_types_past`     | typage **complet** d'une génération                                                            | remplace tous les slots                                            |
| `pokemon_stats_past`     | correctif **partiel**, seulement les valeurs modifiées                                         | remplace statistique par statistique, repli sur la valeur courante |
| `pokemon_abilities_past` | correctif **partiel** ; un talent vide signifie que l'emplacement n'existait pas               | remplace emplacement par emplacement, repli sur le talent courant  |
| `move_changelog`         | valeur **avant** le changement survenu dans `changed_in_version_group_id`, colonne par colonne | première valeur postérieure au jeu, repli sur la valeur courante   |

Dans les trois tables `*_past`, une ligne s'applique jusqu'à sa génération incluse.
Dans `move_changelog`, elle s'applique jusqu'au jeu **précédant** celui indiqué.

D'autres règles sont encodées dans la transformation :

- La première génération n'avait qu'une statistique `special` (id 9), scindée en
  Spéciale Attaque et Spéciale Défense à partir de la deuxième. Le périmètre des
  statistiques dépend donc de la génération.
- Une variété n'existe pas avant l'introduction de sa forme : Raichu d'Alola
  appartient à une espèce de première génération mais n'apparaît qu'en septième.
- Les talents existent à partir de la troisième génération, les talents cachés à
  partir de la cinquième.
- Jusqu'à la troisième génération, la catégorie d'une attaque offensive (physique ou
  spéciale) dépend de son type, pas de l'attaque.
- Malédiction avait le type « ??? » jusqu'en quatrième génération. Ce type n'est pas
  importé : l'attaque est rattachée au type Spectre à toutes les générations.
- Une attaque apprise à plusieurs niveaux garde une ligne par niveau dans
  `pokemon_move`.

## Évolutions par forme

Une évolution relie deux **variétés**, pas deux espèces (`pokemon_evolution.from_pokemon_id` et
`to_pokemon_id`) : Miaouss de Galar évolue en Berserkatt, Osselait en Ossatueur d'Alola. La source
ne nomme les formes que si ce ne sont pas celles par défaut ; l'import complète avec ces dernières.
`region_id`, `required_form_id`, `depends_on_nature` et `percentage_chance` disent ce qui départage
deux évolutions d'un même Pokémon.

`packages/api/src/evolution-family.ts` en tire la famille à afficher : la branche de la forme
ouverte, à la génération demandée. Une évolution propre à une région d'un autre jeu n'y apparaît pas
comme possible. Légendes : Arceus remplace les échanges par des objets à utiliser : ces méthodes
restent dans sa génération et nomment leur jeu (`onlyInArceus`).

Après un import, relire les lignées de quelques générations : la source ajoute des lignes d'un mois
à l'autre, et une seule erreur d'objet ou de lieu se voit sur la fiche.

## Corrections des erreurs de la source

`packages/ingest/src/corrections.ts` corrige, à la fin de chaque import, les erreurs connues de
PokéAPI : valeurs d'attaques, CT manquantes ou prêtées à une autre forme, noms d'objets et de
talents et de lieux absents, statistiques d'Hexagel,
objet de l'évolution de Barpau, catégorie de Sheauriken en sixième génération, etc.

- Jamais de correction à la main dans la base : un nouvel import la ferait disparaître.
- **Deux sources d'accord** avant d'en ajouter une. L'écart se repère en comparant avec Pokémon
  Showdown, puis se confirme ailleurs (Serebii, Pokémon Database, Poképédia) : Showdown se trompe
  aussi.
- Une correction qui ne trouve plus rien à changer n'échoue pas : la source l'a reprise, et elle
  peut être retirée.

Limites restantes, à dire à l'écran plutôt qu'à combler : la source n'a pas les valeurs propres à
Légendes : Arceus, Légendes : Z-A et Champions. Quelques formes n'y ont ni talent ni attaque, dont
les Gigamax pour les attaques.

## Noms, effets et lieux

- `pokemon_name` porte le nom complet d'une variété (« Raichu d'Alola »,
  « Méga-Dracaufeu X »), `pokemon_form_name` celui d'une forme. La recherche, les
  listes et les fiches lisent ces tables ; ne pas recomposer un nom dans l'interface.
- `ability_effect` et `move_effect` portent l'effet détaillé rédigé par veekun, dans
  les langues où il existe : une petite partie des attaques et des talents n'en a pas en
  français. Il décrit les jeux récents, pas chaque génération : l'interface le précise.
- Quelques coquilles françaises de la source sont corrigées à l'import
  (`FORM_NAME_TYPOS`), pas à la main dans la base : un nouvel import les ramènerait.
- Les textes des jeux gardent dans la source les fins de ligne de l'écran et des mots coupés :
  `gameText` les remet sur une ligne.
- Un lieu, une méthode ou une condition sans nom français reprend le nom anglais. Les
  antres Dynamax et les conditions « En échange de… » ou « Dans le Sac : … » sont
  recomposés à partir de noms déjà traduits.
- Les conditions restantes sont traduites **à la lecture** par
  `packages/api/src/encounter-labels.ts`.

Limites des rencontres, à dire à l'écran plutôt qu'à combler :

- aucune rencontre pour Diamant Étincelant et Perle Scintillante, Légendes : Arceus et
  la neuvième génération ;
- pas de taux pour les Pokémon qui se promènent dans Let's Go : la source les note tous
  à 100 %, l'import retire cette valeur.

Contrôles de non-régression utiles après un import :

```sql
-- Mélofée : Normal jusqu'en gen 5, Fée à partir de la gen 6
select generation_id, type_id from pokemon_type where pokemon_id = 35;
-- Spectre -> Psy : immunité en gen 1 (bug d'origine), super efficace ensuite
select generation_id, factor from type_efficacy
 where damage_type_id = 8 and target_type_id = 14;
-- Pikachu : 5 statistiques en gen 1 dont `special`, 6 ensuite
select generation_id, count(*) from pokemon_stat where pokemon_id = 25 group by 1;
-- Ectoplasma : Lévitation de la gen 3 à la gen 6, Corps Maudit ensuite, rien avant
select pa.generation_id, a.identifier from pokemon_ability pa
  join ability a on a.id = pa.ability_id where pa.pokemon_id = 94 order by 1;
-- Morsure : Normal physique en gen 1, Ténèbres spéciale en gen 2-3, physique ensuite
select vg.generation_id, t.identifier, ms.damage_class from move_stat ms
  join version_group vg on vg.id = ms.version_group_id join type t on t.id = ms.type_id
 where ms.move_id = 44 group by 1, 2, 3 order by 1;
-- Hypnose : 70 de précision dans Diamant et Perle seulement
select vg.identifier from move_stat ms join version_group vg on vg.id = ms.version_group_id
 where ms.move_id = 95 and ms.accuracy = 70;
-- Les formes ont des talents et des attaques (Raichu d'Alola)
select count(distinct pa.ability_id), count(distinct pm.move_id) from pokemon p
  join pokemon_ability pa on pa.pokemon_id = p.id
  join pokemon_move pm on pm.pokemon_id = p.id where p.identifier = 'raichu-alola';
-- Let's Go : des taux pour les seuls cadeaux, échanges et rencontres fixes, tous à 100
select n.name, count(*), count(rarity) from encounter e
  join encounter_method_name n on n.method_id = e.method_id and n.language = 'fr'
 where e.version_id in (31, 32) group by 1;
-- Formes régionales : chacune sa branche (Miaouss, Miaouss d'Alola et de Galar ; Osselait)
select a.identifier, b.identifier, e.region_id from pokemon_evolution e
  join pokemon a on a.id = e.from_pokemon_id join pokemon b on b.id = e.to_pokemon_id
 where a.identifier like 'meowth%' or a.identifier = 'cubone' order by 1, 2;
-- Aucune évolution sans départ ni arrivée, aucun texte avec une fin de ligne écrite : 0 et 0
select (select count(*) from pokemon_evolution where to_pokemon_id is null or from_pokemon_id is null),
       (select count(*) from ability_flavor_text where position(chr(92) in flavor_text) > 0);
-- Aucune attaque apprise sans valeurs dans son jeu : 0
select count(*) from pokemon_move pm
  left join move_stat ms using (move_id, version_group_id) where ms.move_id is null;
```

## Points d'attention

- Les quatre tables `*_flavor_text` représentent plus de la moitié du volume.
  Elles sont chargées entières en staging ; le domaine ne doit remonter que le
  français et l'anglais (`language_id` 5 et 9, voir `languages.csv`).
- `pokemon_moves.csv` fait environ 11 Mo : le chargement passe par
  `COPY ... FROM STDIN`, jamais par des `INSERT`.
- Les sprites, illustrations et cris ne sont pas dans ces CSV. Ils vivent dans les
  dépôts [`PokeAPI/sprites`](https://github.com/PokeAPI/sprites) et `PokeAPI/cries`,
  lus à distance. Les grandes illustrations passent par `/api/illustrations/`, qui les
  réduit et les convertit en WebP.

## Dex custom : jeux modifiés

La section `/dex-custom` affiche le Pokédex d'un jeu modifié (ROM hack) tel qu'il
est dans la ROM : statistiques, talents, attaques par niveau, CT/CS et œuf,
évolutions, formes, et lieux de capture avec niveaux et taux de rencontre.

Ces données ne viennent pas de PokéAPI. Un outil externe les extrait de la ROM
dans un fichier JSON (`meta.format` = 1, voir `packages/api/src/custom-dex/source.ts`),
importé tel quel dans la table `custom_dex`, un document par jeu :

```bash
pnpm ingest:custom-dex chemin/vers/boundless-black-2.json
```

Un nouvel import du même jeu (`meta.slug`) remplace le précédent ; le site
reconstruit son modèle à la requête suivante. Le fichier reste **hors du dépôt** :
ses données appartiennent à l'auteur du jeu, et le dépôt est public. Ne l'importer
en production qu'avec l'accord de cet auteur.

Les noms anglais de la ROM sont rapprochés du catalogue **à la lecture**, pas à
l'import : noms français, liens vers les fiches officielles, sprites des formes
régionales et Méga. Les noms d'espèces que les jeux de cinquième génération
coupent à dix caractères (« Fletchindr ») sont complétés quand un seul nom
convient. Rejouer `ingest:transform` met donc les noms à jour sans réimporter.

En production, le fichier doit être visible du conteneur :

```bash
docker compose -f docker-compose.prod.yml run --rm --no-deps --workdir /app \
  -v "$PWD/boundless-black-2.json:/tmp/dex.json:ro" web \
  node packages/ingest/src/cli.ts custom-dex /tmp/dex.json
```
