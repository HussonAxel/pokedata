/**
 * Mécaniques de jeu prévues dans l'encyclopédie. Leur contenu sera rédigé page
 * par page ; la liste fixe déjà les sujets et leurs adresses.
 */
export const MECHANICS = [
  {
    slug: "statistiques",
    title: "Statistiques, IV et EV",
    summary: "Calcul des statistiques depuis les valeurs de base, les IV, les EV et le niveau.",
  },
  {
    slug: "natures",
    title: "Natures",
    summary: "Statistique augmentée et diminuée par chaque nature, et goûts de baies.",
  },
  {
    slug: "degats",
    title: "Calcul des dégâts",
    summary:
      "Formule des dégâts : STAB, efficacité des types, coups critiques et part d’aléatoire.",
  },
  {
    slug: "coups-critiques",
    title: "Coups critiques",
    summary: "Taux et multiplicateur des coups critiques, génération par génération.",
  },
  {
    slug: "priorite",
    title: "Priorité et vitesse",
    summary: "Ordre d’action d’un tour : priorité des attaques, Vitesse, Distorsion.",
  },
  {
    slug: "statuts",
    title: "Altérations de statut",
    summary: "Brûlure, paralysie, sommeil, gel, poison et leurs effets selon la génération.",
  },
  {
    slug: "meteo-terrains",
    title: "Météo et champs",
    summary: "Soleil, pluie, tempête de sable, neige et champs : effets et durées.",
  },
  {
    slug: "transformations",
    title: "Méga-Évolution, Dynamax et Téracristal",
    summary: "Les transformations de combat propres à chaque génération.",
  },
  {
    slug: "capture",
    title: "Capture",
    summary: "Formule de capture : taux de l’espèce, Poké Balls, PV restants et statut.",
  },
  {
    slug: "reproduction",
    title: "Reproduction",
    summary: "Groupes d’œufs, transmission des IV, de la nature, du talent et des attaques.",
  },
  {
    slug: "chromatiques",
    title: "Pokémon chromatiques",
    summary: "Probabilités et méthodes pour rencontrer un Pokémon chromatique.",
  },
  {
    slug: "amitie",
    title: "Amitié",
    summary: "Ce qui fait monter ou baisser l’amitié, et ce qu’elle débloque.",
  },
] as const;
