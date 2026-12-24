# Pokedata — design.md

Direction visuelle « Habitat ». Chaque page est un lieu : un paysage dessiné, peint avec le type
du Pokémon ou du sujet, et devant lui des panneaux blancs où tout se lit. Le site doit ressembler
à un guide de terrain contemporain, pas à un tableau de bord.

Ce fichier fait référence pour les agents : toute nouvelle interface s'y conforme, et les valeurs
vivent dans `packages/ui/src/styles/globals.css`.

## Principes

- **La réponse d'abord.** Une page s'ouvre sur ce qu'on vient chercher ; le détail suit sur la même
  page, avec des raccourcis pour y aller. Rien d'important derrière un onglet.
- **Pas d'écran vide.** Une liste seule prend toute la largeur ; l'accueil d'une section montre de
  vraies données ou ses pages en images.
- **« Ma partie » partout.** Le jeu choisi une fois donne la génération, les lieux et la collection.
- **La couleur vient du type.** L'interface est en encre et blanc ; les paysages, les barres et les
  pastilles prennent la teinte du sujet.

## Habitat

`Habitat` (`components/habitat.tsx`) peint un des huit lieux de `habitat-scenes.ts` : prairie, mer,
neige, volcan, désert, sommets, ville, forêt. `TYPE_BIOMES` associe chaque type à son lieu.

- L'utilitaire `habitat` calcule ses six couleurs (`--habitat-sky`, `-sun`, `-far`, `-mid`, `-near`,
  `-veil`) depuis `--type` et `--glow`, posés par `data-type`. En sombre, le soleil devient une lune.
- `aside` : bandeau bas, le paysage à droite et fondu du côté du texte.
- `progress` : le soleil monte avec une progression (page Collection).
- Le texte ne se pose jamais sur le relief : dans un panneau blanc, ou sur le ciel d'un bandeau.

Trois formes, pas plus : `EntryHero` (grand en-tête, illustration et panneau), `EntryBanner` et
`ListHeader` (bandeaux de titre), et la vignette d'une carte de page (`PageCards`, accueil).

## Couleurs

| Rôle              | Clair                | Sombre                        |
| ----------------- | -------------------- | ----------------------------- |
| Fond              | gris vert très clair | vert sapin presque noir       |
| Panneau           | blanc                | vert sapin, un ton plus clair |
| Encre (texte)     | vert sapin           | blanc cassé de vert           |
| Primaire (bouton) | encre pleine         | clair plein                   |
| Signal            | corail               | corail clair                  |
| Capturé, complet  | vert (`success`)     | vert clair                    |

Le **signal** est rare : talent caché, ce qui doit ressortir. Le **vert** ne dit qu'une chose :
c'est fait, c'est capturé.

Teintes de type : `type-pill` (pastille), `type-surface` (fond d'une vignette), `type-bar` et
`type-bar-strong` (barres de données ; la foncée pour ce qui ressort). Sans `data-type` autour,
elles reprennent l'encre.

Les **séries superposées** d'un graphique prennent `--series-1` à `--series-4` dans l'ordre, par
`data-series` : bleu, rouge, or, violet, distincts deux à deux même pour un œil daltonien (les
`--chart-*` ne le sont pas). Chaque série a aussi sa forme de point, et ses valeurs restent
lisibles hors du graphique.

## Typographie

| Usage                              | Police       | Style                                     |
| ---------------------------------- | ------------ | ----------------------------------------- |
| Titres, noms, grands nombres, logo | **Gabarito** | utilitaire `display` : gras, serré        |
| Tout le reste                      | **Figtree**  | 15 px (`text-sm`), 16 px pour un texte lu |
| Libellés, notes                    | **Figtree**  | utilitaire `caption` ou `text-xs`, 13 px  |

Rien sous 13 px. Pas de capitales espacées ni de police à chasse fixe : les nombres alignés
prennent `tabular-nums`.

## Formes

- Panneaux et bandeaux : 24 px de rayon (`rounded-3xl`) ; éléments à l'intérieur : 16 px
  (`rounded-2xl`) ; boutons, champs, filtres et pastilles : pilule (`rounded-full`).
- Une seule ombre, douce, pour ce qui est posé sur le fond : `elevated`.
- Pas de cadre dans un cadre : dans un panneau, des filets ou de l'espace séparent les lignes.
- Cibles : 40 px, 44 px sur un écran tactile (`pointer-coarse:`).

## Navigation

- **En-tête** (`SiteHeader`) : menu, champ de recherche et « Ma partie », toujours visibles.
- **Barre du bas** (`MobileNav`), sous `lg` : trois sections, la recherche au centre, le menu.
- **Onglets de section** (`SectionTabs`) : les pages de la section ouverte, toujours les mêmes.
- **Liste et fiche** (`site-shell.tsx`) : une liste seule est la page (`layout="page"`) ; depuis une
  fiche, `DetailToolbar` y ramène, l'ouvre à côté à partir de `xl`, et passe à la fiche voisine.
- **Parties d'une fiche** (`PageSections`) : tout se suit, la barre collée montre où l'on en est et
  `?onglet=` ouvre à la bonne hauteur. Les parties lourdes attendent d'approcher (`Deferred`).
  Passer au Pokémon suivant garde la partie lue.

## Composants

Les primitives shadcn (`packages/ui`) portent le style ; les pages composent sans restyler (règle
de lint `shadcn/no-restyle`). Un traitement nouveau devient une variante du composant ou un
utilitaire de `globals.css`, pas une classe ajoutée à l'usage.

- **Section** (`Section` + `SectionHeader`/`SectionTitle`/`SectionContent`) : un panneau nommé par
  son titre.
- **Fiche Pokémon** : `PokemonHero` dit qui il est, résume son rôle et ses faiblesses en deux
  phrases (`summary.ts`), propose ses formes et la capture. Puis statistiques, faiblesses, talents
  et usage en combat, sur une rangée.
- **Statistiques** (`StatLines`) : jugées face aux autres Pokémon ; barre foncée pour les 20 % les
  plus hautes.
- **Faiblesses** (`TypeRelations`) : « Craint », « Résiste à », « Insensible à » ; un type absent
  est neutre.
- **Pokédex** : vignettes à la teinte du type, filtres toujours visibles, à gauche sur grand écran.
- **Collection** : boîtes de trente, comme dans les jeux. Toucher une case la coche, le nom ouvre
  la fiche, une action en lot s'annule. Sans compte, tout reste dans le navigateur puis rejoint le
  compte à la connexion.
- **Usages** (`UsageList`, `DuoList`, `ShareBar`) : la barre est relative au premier, le chiffre est
  toujours écrit. Les statistiques sont toujours datées (`formatSource`), car chaque format garde
  son propre mois.
- **Recherche avancée** : critères en colonne fixe à côté des résultats dès que la page le permet,
  au-dessus et repliables sinon.
- **Radar de statistiques** (`StatRadar`) : un polygone par Pokémon, légende chiffrée à côté.
- **Tableaux** (`Table`) : valeurs chiffrées en `TableCell variant="numeric"`.

## Sons

Sons d'interface synthétisés par [cuelume](https://cuelume-site.pages.dev/docs/#which-cue),
discrets par défaut (`data-cuelume-emphasis="subtle"` sur `<body>`) et coupables
depuis l'en-tête (`SoundToggle`, choix retenu dans le navigateur). On choisit le son
par sa fonction, d'après le tableau « Which cue? » ; un seul son par action.

| Élément                                         | Son                   | Où                                               |
| ----------------------------------------------- | --------------------- | ------------------------------------------------ |
| Ligne d'une liste, menu, onglet de section      | `navigate`            | `ColumnItem`, `SiteHeader`, `SectionTabs`        |
| Pokémon précédent / suivant                     | `navigate` (± `back`) | `PokemonPager`, `play()`                         |
| Partie d'une fiche, option de menu ou de liste  | `select`              | `PageSections`, `DropdownMenuItem`, `SelectItem` |
| Favori, capturé, filtre, thème, son             | `toggle`              | `data-cuelume-toggle`                            |
| Ouverture / fermeture de fenêtre, menu ou volet | `open` / `close`      | `DialogTrigger`, `DialogClose`, `DetailToolbar`  |
| Suppression confirmée                           | `close`, `strong`     | le seul son fort du site                         |
| Enregistré, connecté, équipe créée              | `success`             | `play()` dans `onSuccess`                        |
| Formulaire refusé, échec d'enregistrement       | `error`               | `play()` dans `onError` / `onSubmitInvalid`      |

Jamais de son au survol, à la frappe, au chargement d'une page ou pour une valeur
qui change toute seule. Les primitives `packages/ui` portent déjà leurs attributs :
une nouvelle fenêtre, un nouvel onglet ou un nouveau menu sonnent sans rien ajouter.

## À éviter

- Du texte posé sur le relief d'un paysage, ou deux paysages qui se touchent.
- Une teinte de type qui ne dit pas le type, un vert qui ne dit pas « fait ».
- Un cadre dans un cadre, un dégradé, une deuxième ombre, un emoji.
