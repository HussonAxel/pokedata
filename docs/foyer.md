# Le Foyer

Un jeu de gestion privé : les Pokémon capturés vivent au foyer, y travaillent, et repartent en
expédition. Les règles sont dans `packages/game` (TypeScript pur, testé), l'interface dans
`apps/web/src/features/foyer`, la sauvegarde dans `packages/api/src/foyer`.

## La boucle

1. Les habitants mangent, boivent, dorment, se distraient et profitent du cadre : c'est leur
   **confort**, de 0 à 100 (`comfort.ts`).
2. Leur **humeur** rejoint peu à peu leur confort, et fait leur vitesse de travail : de ×0,7
   (Malheureux) à ×1,5 (Épanoui).
3. Le travail remplit la **réserve**, dont la place est limitée (`storage.ts`).
4. La réserve paie les constructions, qui améliorent le confort, et les expéditions, qui ramènent
   de nouveaux habitants. Il leur faut un lit.

Négliger le foyer le ralentit, mais personne ne part ni ne tombe malade. Une absence compte pour
huit heures au plus.

## Les besoins

| Besoin     | Points | Ce qui le couvre                                                             |
| ---------- | ------ | ---------------------------------------------------------------------------- |
| Nourriture | 25     | des repas de la Cuisine ; 15 avec de simples baies                           |
| Eau        | 15     | la Source                                                                    |
| Lit        | 25     | un abri à son goût ; 18 dans un autre, 14 au dortoir du Centre               |
| Loisirs    | 20     | son loisir préféré, d'après sa nature ; 12 pour un autre                     |
| Cadre      | 15     | les décors proches de son lit ou de son poste ; chaque sorte compte une fois |

La météo et le rythme de travail s'ajoutent à la fin. À partir de 70 d'humeur, un Pokémon gagne
20 % d'expérience en expédition et sa complicité grandit. Une caresse, toutes les 20 minutes, donne
8 points d'humeur.

## Les leviers

- **Consignes** d'un bâtiment (`care.ts`) : à l'arrêt, priorité, stock à laisser en réserve.
- **Rythme** du foyer : tranquille, normal, soutenu. Produire plus coûte du confort.
- **Chemins** (`paths.ts`) : +10 % pour un bâtiment relié au Centre Pokémon ou à un entrepôt.
- **Météo** (`weather.ts`) : la même pour tout le monde, par tranches de deux heures, annoncée à
  l'avance. Une sécheresse se prépare en faisant des réserves.
- **Lits et PC** : un Pokémon sans lit attend dans le PC, où il ne mange pas et ne travaille pas.
- **Paliers** (`foyer-ranks.ts`) : du Campement à la Cité radieuse. Chaque palier demande des
  objectifs de colonie et ouvre des constructions.

`alerts.ts` dit ce qui presse, et ce que l'interface doit ouvrir pour y répondre.

## Cultures et eau

Dans **Domaine → Cultures**, construis un potager sur quatre cases par trois. La première
parcelle coûte 8 minerais et 4 fibres. Les semences sont gratuites. La pousse s'arrête faute
d'eau et reprend sans perdre sa progression. Les durées et coûts du tableau sont ceux d'une
pousse sans jardinier, par temps sec hors sécheresse.

| Palier | Semence      | Durée  | Eau | Récolte de base | Affinités       |
| ------ | ------------ | ------ | --- | --------------- | --------------- |
| 1      | Fraisier     | 3 min  | 4   | 12 baies        | Plante, Insecte |
| 2      | Courge       | 8 min  | 18  | 12 repas        | Eau, Sol        |
| 3      | Lin bleu     | 12 min | 9   | 36 fibres       | Vol, Normal     |
| 4      | Fleur étoile | 30 min | 45  | 4 bonbons       | Fée, Psy        |

Un jardinier récolte et ressème pendant les absences. Au travail, il accélère la pousse de
20 %, ou 50 % avec une affinité. Son humeur, sa complicité et le rythme modulent ce bonus.
Sans jardinier, il faut cueillir à la main. Une récolte mûre reste en terre si la réserve manque
de place. Alterner deux cultures ajoute 25 % du rendement de base dès la prochaine plantation.
Chaque niveau supplémentaire ajoute aussi 25 %. Les règles sont dans `garden.ts`.

La pluie arrose gratuitement. Une citerne capte 3 unités par minute sous la pluie et 6 sous
l'orage, jusqu'à 120 par niveau. Les potagers puisent d'abord dans la citerne disponible la
plus proche à cinq cases ou moins de leurs bords. La sécheresse augmente les besoins de 50 %.

- **Pluie** limite l'arrosage aux précipitations et aux citernes.
- **Économe** protège trois minutes de boisson pour les habitants présents selon la météo.
- **Libre** permet de puiser le reste de l'eau après la consommation du foyer.

Le foyer peut imposer le mode Pluie à tous les potagers sans effacer les réglages individuels.
On peut aussi transférer de l'eau entre la réserve et une citerne par lots de 50 au plus.

## Choisir un logement

Dans la fiche d'un habitant, l'onglet **Logement** (**Lit** sur téléphone) permet d'essayer
un abri. L'aperçu recalcule le confort, l'accès aux loisirs et les changements de lit des voisins
avant confirmation. Une réservation reste prioritaire pendant une expédition. Le PC, la Pension
et la démolition d'un abri libèrent le lit. Les autres lits sont attribués automatiquement.

## Anticiper une absence

Ouvre **Prévisions** ou sélectionne un stock. La projection sur huit heures part d'une copie
de la partie à l'ouverture. **Actualiser** repart de l'instant présent. Compare le rythme de
travail et l'arrosage avec les consignes actuelles en pointillés. **Appliquer les consignes**
modifie seulement ces deux réglages. Les courbes, les minima et les alertes de faim ou de soif
suivent les pas du rattrapage hors ligne, avec une précision d'environ deux minutes.

## La simulation

`catchUp` avance la partie jusqu'à maintenant, par pas de deux minutes au plus : c'est le même
calcul pour une seconde de jeu et pour une nuit d'absence. La carte n'a aucun effet sur les règles :
les Pokémon qui s'y promènent illustrent leur poste, leur lit et leur loisir.

Un changement de forme de la partie demande d'incrémenter `SAVE_VERSION` et d'ajouter une étape à
`migrateSave` (`state.ts`), puis d'adapter `save-schema.ts`. Une sauvegarde illisible renvoie une
erreur : elle n'est jamais remplacée par une partie neuve.

La version 10 conserve les constructions et les emplois de la version 9, laisse les lits en
attribution automatique et démarre sans potagers ni citernes. Les commandes sont enregistrées
toutes les dix secondes en cas de changement. Une session visible sans intervention enregistre
aussi la progression toutes les cinq minutes.

## Les images

`node apps/web/scripts/garden-art.mjs` produit les illustrations originales des cultures, des
citernes et de la météo dans `apps/web/public/foyer/garden` à partir de formes vectorielles.
La carte choisit l'image selon la progression de la pousse ou le remplissage de la citerne.

`scripts/foyer-assets.py` fournit les autres éléments de `apps/web/public/foyer`. Il utilise des
bâtiments, décors et ressources de Pokémon Pokopia (lus à un commit figé), des sols et Balls
dessinés par le script et des fonds de combat de Pokémon Showdown.
Après un changement, incrémenter `FOYER_ASSETS_VERSION`
(`features/foyer/assets.ts`).

`scene/art.ts` compose chaque bâtiment à partir de ces objets. Un nouveau bâtiment demande une
entrée dans `structures.ts` ou `data.ts`, sa composition dans `art.ts`, et sa place dans
`build-palette.tsx`.

Les Pokémon animés de la carte viennent de `/api/foyer/sprites/{id}[-shiny].webp` : le serveur
assemble les GIF de Pokémon Showdown en une planche de douze images de face et douze de dos, et se
rabat sur le rendu de Pokémon HOME.

Ces images appartiennent à Nintendo, Creatures, Game Freak et The Pokémon Company : elles restent
réservées à cet usage privé.
