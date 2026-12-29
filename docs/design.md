# Pokedata — design.md

L’interface privilégie un texte presque noir sur blanc en mode clair et des valeurs inversées
en mode sombre. Figtree sert aux titres et au texte courant. Les illustrations du catalogue
et les pictogrammes de type gardent leurs couleurs.

Ce fichier fait référence pour les agents : toute nouvelle interface s'y conforme, et les valeurs
vivent dans `packages/ui/src/styles/globals.css`.

## Principes

- **La réponse d'abord.** Une page s'ouvre sur ce qu'on vient chercher ; le détail suit sur la même
  page, avec des raccourcis pour y aller. Rien d'important derrière un onglet.
- **Une hiérarchie qu'on lit de loin.** Un titre de page, des titres de partie, des titres
  d'encart : trois tailles franches, et une seule chose en grand par écran.
- **« Ma partie » partout.** Le jeu choisi une fois donne la génération, les lieux et la collection.
- **La couleur renseigne.** Elle distingue les types, les jeux, les séries de données et les états
  comme la capture. Les fonds et les commandes restent neutres.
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

Sur l’accueil, `HomeHero` associe la recherche au Pokémon du jour. Sur les fiches,
`EntryHero` place le texte à gauche et l’illustration à droite. `EntryBanner` accompagne le titre
d’une icône facultative. `ListHeader` présente la liste en une phrase.

## Couleurs

| Rôle              | Clair            | Sombre          |
| ----------------- | ---------------- | --------------- |
| Fond              | blanc            | presque noir    |
| Panneau           | blanc avec filet | gris anthracite |
| Texte et primaire | presque noir     | blanc cassé     |
| Capturé, complet  | vert (`success`) | vert clair      |

Les utilitaires `type-pill` et `type-surface` donnent un fond neutre aux icônes et aux vignettes.
Les barres `type-bar` et `type-bar-strong` distinguent les valeurs par leur intensité.

Les **séries superposées** d'un graphique prennent `--series-1` à `--series-4` dans l'ordre, par
`data-series` : bleu, rouge, or, violet, distincts deux à deux même pour un œil daltonien (les
`--chart-*` ne le sont pas). Chaque série a aussi sa forme de point, et ses valeurs restent
lisibles hors du graphique.

## Typographie

| Usage                              | Police      | Style                                     |
| ---------------------------------- | ----------- | ----------------------------------------- |
| Titres, noms, grands nombres, logo | **Figtree** | utilitaire `display` : gras, serré        |
| Tout le reste                      | **Figtree** | 15 px (`text-sm`), 16 px pour un texte lu |
| Libellés, notes                    | **Figtree** | utilitaire `caption` ou `text-xs`, 13 px  |

Rien sous 13 px. Pas de capitales espacées ni de police à chasse fixe : les nombres alignés
prennent `tabular-nums`.

## Formes

- Les boutons et champs courants emploient `rounded-lg`. Les panneaux utilisent `rounded-2xl`
  ou `rounded-3xl`. Les pastilles de type restent arrondies.
- L’utilitaire `elevated` trace un filet de séparation autour des panneaux.
- Pas de cadre dans un cadre : dans un panneau, des filets ou de l'espace séparent les lignes.
- Cibles : 40 px, 44 px sur un écran tactile (`pointer-coarse:`).

## Navigation

- **En-tête** (`SiteHeader`) : une barre sur fond neutre, toujours visible, avec le menu, la recherche et
  « Ma partie ». La section ouverte porte un trait de la couleur du texte.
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
- **Pokédex** : vignettes neutres, filtres à gauche sur grand écran et dans une fenêtre sur mobile.
  Les critères actifs se retirent directement au-dessus des résultats.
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

### Références des interactions

Ces adaptations utilisent les primitives du projet et Motion.

- La [palette repérée sur Marked](https://marked.dev/ref/4c576440-df98-525a-8b11-ecb05fb764d7)
  inspire les catégories persistantes et les raccourcis de `SearchPalette`.
- [Shared Layout Background de beUI](https://beui.dev/components/motion/shared-layout-bg)
  inspire le fond commun des raccourcis et sommaires. Le
  [menu de Kobra](https://kobra.systems/components/navigation-menu) inspire le suivi de la rubrique ouverte.
- Les [Filter Chips de UI Stacks](https://uistacks.dev/components/filter-chips) et la
  [Filter Toolbar d’Arc UI](https://uiarc.dev/components/filter-toolbar) inspirent la sélection
  multiple et le retrait des filtres dans `PokemonFilters`.
- Comme dans [Animated Number de Glaze](https://glazeui.xyz/components?component=animated-number),
  `NumberTicker` conserve la position des unités pendant les changements de valeur. Les compteurs
  du Pokédex et de la collection affichent leur première valeur sans animation.

## Sons

Le moteur Web Audio de [Capitales](https://github.com/HussonAxel/capitales)
synthétise les sons dans le navigateur. Le premier geste prépare la sortie audio.
Le bouton de l'en-tête coupe les sons en cours et mémorise le choix dans
`pokedata:sons` si le navigateur autorise le stockage local.

| Action                                                                    | Son                                | Déclenchement                             |
| ------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------- |
| Navigation, ouverture ou fermeture d'un menu, d'un volet ou d'une fenêtre | `tap`                              | `data-sound="tap"`                        |
| Choix d'une option, filtre, partie de fiche, favori, capture ou thème     | `select`                           | `data-sound="select"`                     |
| Pokémon précédent ou suivant                                              | `select` avec variation de hauteur | `sounds.select(-1)` ou `sounds.select(1)` |
| Réactivation du son                                                       | `toggle`                           | `sounds.toggle()` via `SoundToggle`       |
| Connexion, création ou enregistrement réussi                              | `success`                          | `sounds.success()`                        |
| Formulaire invalide ou échec d'enregistrement                             | `error`                            | `sounds.error()`                          |

`useInterfaceSounds` traite le clic sur l'élément marqué le plus proche, y compris
dans les portails. Vérifier les attributs des composants de `packages/ui` avant
d'ajouter un son. Un seul son par action. Le survol, la frappe, le chargement
d'une page et les changements automatiques restent silencieux.

## À éviter

- Une image de fond, un paysage, un motif ou une illustration décorative.
- Répéter sur chaque ligne ce que le titre dit déjà.
- Une teinte de type qui ne dit pas le type, un vert qui ne dit pas « fait ».
- Un cadre dans un cadre, un dégradé, une deuxième ombre, un emoji.
