# Pokedata — design.md

Direction visuelle « Nuthing » (flavors.design/f/nuthing), adaptée à une
encyclopédie dense en données. Un objet technique plus qu'un site : papier gris
tramé de points, panneaux givrés crème, chiffres en dot-matrix, libellés en
mono capitales, titres en serif. Un seul accent, rouge signal.

Ce fichier fait référence pour les agents : toute nouvelle interface s'y
conforme, et les valeurs vivent dans `packages/ui/src/styles/globals.css`.

## Ambiance

- Calme, précis, « fiche technique » : on mesure, on numérote, on étiquette.
- Le fond respire (trame de points visible) ; le contenu flotte dessus dans des
  panneaux givrés. Pas d'ombres portées lourdes : filets de 1 px et flou.
- Les Pokémon apportent la couleur (teintes de type, illustrations). L'interface,
  elle, reste en encre et papier, plus le rouge signal.

## Couleurs

| Rôle              | Clair                                      | Sombre                               |
| ----------------- | ------------------------------------------ | ------------------------------------ |
| Papier (fond)     | gris chaud `oklch(0.925 0.006 95)`         | presque noir `oklch(0.17 0.004 95)`  |
| Trame de points   | encre à 18 %                               | papier à 14 %                        |
| Panneau givré     | crème `oklch(0.985 0.014 95 / 82%)` + flou | `oklch(0.215 0.005 95 / 82%)` + flou |
| Encre (texte)     | `oklch(0.18 0.005 95)`                     | crème `oklch(0.95 0.012 95)`         |
| Encre secondaire  | `oklch(0.47 0.01 95)`                      | `oklch(0.68 0.01 95)`                |
| Primaire (bouton) | encre pleine, texte crème                  | crème pleine, texte encre            |
| Signal            | rouge `oklch(0.58 0.22 27)`                | `oklch(0.66 0.21 27)`                |
| Filets            | encre à 12 %                               | papier à 14 %                        |

Le **signal** est rare : sélection active, talent caché, état « en direct ». Jamais
en aplat sur une grande surface.

Les **séries superposées** d'un graphique prennent `--series-1` à `--series-4` dans l'ordre, par
`data-series` : bleu, rouge, or, violet, distincts deux à deux même pour un œil daltonien (les
`--chart-*` ne le sont pas). Chaque série a aussi sa forme de point, et ses valeurs restent
lisibles hors du graphique.

## Typographie

| Usage                                     | Police                | Style                                       |
| ----------------------------------------- | --------------------- | ------------------------------------------- |
| Logo, numéros de Pokédex, grands chiffres | **Doto** (dot-matrix) | gras, chasse fixe, `tabular-nums`           |
| Libellés, en-têtes de colonnes, méta      | **Geist Mono**        | capitales, 11 px, interlettrage 0.12em      |
| Titres de page et de section              | **Newsreader**        | serif, graisse 400–500, interlettrage serré |
| Texte courant, listes, tableaux           | **Geist**             | 14 px, interligne confortable               |

Motif récurrent pour les sur-titres : `pokémon ( 0012 )`, `talent ( 3 )`, en
mono minuscule avec parenthèses espacées.

## Formes

- Rayon de base 8 px ; panneaux 16 px ; boutons et étiquettes 6 px (pas de
  pilules, sauf les badges de type).
- Filets de 1 px partout ; les séparateurs de liste en pointillés (`border-dashed`).
- Panneaux : `bg-card` + `backdrop-blur` + `ring-1 ring-border`.

## Composants

Les primitives shadcn (`packages/ui`) portent le style ; les pages composent sans
restyler (règle de lint `shadcn/no-restyle`). Un traitement nouveau devient une
variante du composant, pas une classe ajoutée à l'usage.

- **En-tête du site** (`SiteHeader`) : barre givrée flottante, détachée du
  panneau principal. Logo en dot-matrix, fil d'Ariane (`Breadcrumb`) en mono capitales.
- **Panneau à colonnes** (`ColumnsPanel`) : flotte sous l'en-tête ; la trame du
  fond reste visible autour. Ligne sélectionnée : encre pleine, point rouge signal.
- **Section** (`Section` + `SectionHeader`/`SectionTitle`/`SectionContent`) :
  une `Card` nommée par son titre serif (`font-heading`).
- **En-tête de page** (`PageHeader` + `PageEyebrow`/`PageTitle`/`PageMeta`).
- **Étiquette** (`Badge`) : mono capitales ; `variant="signal"` pour ce qui doit
  ressortir (talent caché).
- **Numéro** (`DexNumber`) : toujours en Doto, sur 4 chiffres.
- **Faits** (`FactList` / `Fact`) : libellé en mono capitales, valeur en Geist.
- **Cartes de liste** (`Item variant="outline"`) : Pokémon, talents, lieux.
- **Liste du Pokédex** : lignes de 48 px (vignette, nom, numéro, types), une par rangée sur
  mobile, plusieurs dès qu'elles tiennent ; vignettes carrées à côté d'une fiche ouverte.
  `ColumnGrid` range les cartes en CSS avant d'être mesuré : la page servie par le serveur a
  déjà le bon nombre de colonnes.
- **En-tête de fiche** (`EntryHero` + `EntryHeroFacts`) : illustration à côté du nom à toute
  largeur ; sur mobile, mesures puis réglages dessous, une ligne chacun. Sur ordinateur, bandeau
  teinté du type principal (`type-surface`) avec illustration agrandie et numéro de Pokédex en
  filigrane (`type-watermark`).
- **Accueil** : recherche globale directe au premier plan, carte « Pokémon du jour » teintée du
  type principal avec filigrane, et grille « Accès par jeu » synchronisée avec « Ma partie ».
- **Barre d'onglets** (`StickyTabsBar`) : reste en haut pendant le défilement et rappelle la
  fiche ouverte. Changer d'onglet ramène au début du panneau.
- **Recherche avancée** : critères en colonne fixe à côté des résultats dès que la page le
  permet, au-dessus et repliables sinon ; une recherche déjà remplie s'ouvre repliée, sur ses
  résultats.
- **Radar de statistiques** (`StatRadar`) : un polygone par Pokémon, légende chiffrée à côté.
  Parcourir une statistique affiche ses valeurs, choisir un Pokémon estompe les autres.
- **Statistiques de Stratégie** : toujours datées (`formatSource`), car chaque format garde son
  propre mois.
- **Tableaux** (`Table`) : en-têtes en mono capitales, filets pointillés,
  valeurs chiffrées en `TableCell variant="numeric"`.
- **Boutons** : rayon 6 px ; primaire en encre pleine, secondaire en voile.

## Sons

Sons d'interface synthétisés par [cuelume](https://cuelume-site.pages.dev/docs/#which-cue),
discrets par défaut (`data-cuelume-emphasis="subtle"` sur `<body>`) et coupables
depuis l'en-tête (`SoundToggle`, choix retenu dans le navigateur). On choisit le son
par sa fonction, d'après le tableau « Which cue? » ; un seul son par action.

| Élément                                            | Son                   | Où                                                    |
| -------------------------------------------------- | --------------------- | ----------------------------------------------------- |
| Ligne d'une colonne, icône du rail                 | `navigate`            | `ColumnItem`, `SectionRail`                           |
| Pokémon précédent / suivant                        | `navigate` (± `back`) | `PokemonPager`, `play()`                              |
| Onglet, option de menu ou de liste déroulante      | `select`              | `TabsTrigger`, `DropdownMenuItem`, `SelectItem`       |
| Favori, capturé, filtre, thème, son, liste masquée | `toggle`              | `data-cuelume-toggle`                                 |
| Ouverture / fermeture de fenêtre ou de menu        | `open` / `close`      | `DialogTrigger`, `DialogClose`, `DropdownMenuTrigger` |
| Suppression confirmée                              | `close`, `strong`     | le seul son fort du site                              |
| Enregistré, connecté, équipe créée                 | `success`             | `play()` dans `onSuccess`                             |
| Formulaire refusé, échec d'enregistrement          | `error`               | `play()` dans `onError` / `onSubmitInvalid`           |

Jamais de son au survol, à la frappe, au chargement d'une page ou pour une valeur
qui change toute seule. Les primitives `packages/ui` portent déjà leurs attributs :
une nouvelle fenêtre, un nouvel onglet ou un nouveau menu sonnent sans rien ajouter.

## À faire / à éviter

- Faire : aligner sur une grille, numéroter, étiqueter, laisser du vide.
- Faire : réserver la couleur aux données (types, statistiques) et au signal.
- Éviter : dégradés, ombres portées marquées, pilules partout, emoji.
- Éviter : plus d'une police serif par écran au-delà des titres.
