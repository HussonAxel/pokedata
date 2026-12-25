# Pokedata — design.md

Direction visuelle : un guide de terrain contemporain. De l'encre vert sapin sur du blanc, des
titres ronds et gras, les illustrations officielles, et rien qui les concurrence. Le site ne doit
pas ressembler à un tableau de bord.

Ce fichier fait référence pour les agents : toute nouvelle interface s'y conforme, et les valeurs
vivent dans `packages/ui/src/styles/globals.css`.

## Principes

- **La réponse d'abord.** Une page s'ouvre sur ce qu'on vient chercher ; le détail suit sur la même
  page, avec des raccourcis pour y aller. Rien d'important derrière un onglet.
- **Une hiérarchie qu'on lit de loin.** Un titre de page, des titres de partie, des titres
  d'encart : trois tailles franches, et une seule chose en grand par écran.
- **« Ma partie » partout.** Le jeu choisi une fois donne la génération, les lieux et la collection.
- **La couleur vient du type.** L'interface est en encre et blanc ; les barres, les pastilles et les
  vignettes du Pokédex prennent la teinte du sujet.
- **Pas de décor.** Aucun paysage, motif ou image de fond dans une carte ou un bandeau : essayés
  deux fois, ils brouillaient la lecture. L'image d'une page est celle de son sujet.

## Hiérarchie

| Niveau          | Composant                             | Taille                                    |
| --------------- | ------------------------------------- | ----------------------------------------- |
| Page (`h1`)     | `PageTitle`                           | 30 px, 48 px dès que la place le permet   |
| Partie (`h2`)   | titre de `PageSections`, de l'accueil | posé sur le fond, au-dessus de ses cartes |
| Encart (`h2`)   | `SectionTitle`                        | dans la carte ; `h3` sous une partie      |
| Encart sans nom | `SectionPanel`                        | seul de sa partie, elle le nomme déjà     |

- Une information commune à toute une liste (le jeu, la méthode) s'écrit une fois, sous le titre.
- En-tête, onglets, fil d'Ariane et contenu partagent les mêmes bords (`max-w-7xl`) ; seules les
  pages de lecture (crédits, recherche, mécaniques) sont plus étroites.

Trois en-têtes, pas plus, tous sans image de fond : `EntryHero` (fiche Pokémon et accueil : texte à
gauche, illustration à droite, dans un panneau), `EntryBanner` (fiche : icône et titre sur le fond)
et `ListHeader` (liste : titre et une phrase).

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

- **En-tête** (`SiteHeader`) : une barre blanche, toujours visible, avec le menu, la recherche et
  « Ma partie ». La section ouverte porte un trait corail.
- **Menu** (`MainMenu`), à partir de `lg` : les sections ; au survol ou à la flèche du bas, un
  panneau montre les pages de chacune, avec une ligne d'explication. Un clic ouvre la section.
- **Onglets de section** (`SectionTabs`) : les pages de la section, sous l'en-tête. Une fiche les
  remplace par son fil d'Ariane (`DetailToolbar`), l'ouverture de la liste à côté à partir de `xl`,
  et la fiche voisine.
- **Barre du bas** (`MobileNav`), sous `lg` : trois sections, la recherche au centre, le menu.
- **Liste** (`site-shell.tsx`) : seule, elle est la page (`layout="page"`).
- **Parties d'une fiche** (`PageSections`) : tout se suit, la barre collée montre où l'on en est et
  `?onglet=` ouvre à la bonne hauteur. Les parties lourdes attendent d'approcher (`Deferred`).
  Passer au Pokémon suivant garde la partie lue.

Une route nouvelle se déclare dans `features/navigation/pages.ts` : c'est ce qui lui donne sa
section, ses onglets et sa place dans le menu.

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
- **Attaques d'une fiche** : une carte par façon de les apprendre, le niveau en premier.
- **Évolutions** (`EvolutionTree`) : la branche de la forme affichée ; une forme régionale a la
  sienne, avec son lieu ou son objet.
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
| Ligne d'une liste, menu, onglet de section      | `navigate`            | `ColumnItem`, `MainMenu`, `SectionTabs`          |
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

- Une image de fond, un paysage, un motif ou une illustration décorative.
- Répéter sur chaque ligne ce que le titre dit déjà.
- Une teinte de type qui ne dit pas le type, un vert qui ne dit pas « fait ».
- Un cadre dans un cadre, un dégradé, une deuxième ombre, un emoji.
