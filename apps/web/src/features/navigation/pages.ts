import {
  BookOpenIcon,
  CircleDotIcon,
  LibraryBigIcon,
  SwordsIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";

import type { FileRouteTypes } from "@/routeTree.gen";

type RoutePath = FileRouteTypes["to"];

export type PageDefinition = {
  path: RoutePath;
  title: string;
  section: string;
  description: string;
};

/** Pages en ligne. Une page prévue passe de `plannedPages` à ce tableau à sa mise en service. */
export const pages = [
  {
    path: "/",
    title: "Accueil",
    section: "Accueil",
    description: "Le catalogue Pokémon, génération par génération.",
  },
  {
    path: "/plan-du-site",
    title: "Plan du site",
    section: "Accueil",
    description: "Toutes les pages en ligne, et celles qui sont prévues.",
  },
  {
    path: "/credits",
    title: "Crédits et sources",
    section: "Accueil",
    description: "D’où viennent les données et les images, et sous quelles licences.",
  },
  {
    path: "/explorer",
    title: "Encyclopédie",
    section: "Encyclopédie",
    description: "Attaques, talents, objets, lieux et types, à chaque génération.",
  },
  {
    path: "/pokedex",
    title: "Pokédex national",
    section: "Pokédex",
    description: "Toutes les espèces et leurs formes régionales, avec types et statistiques.",
  },
  {
    path: "/pokedex/$pokemonId",
    title: "Fiche Pokémon",
    section: "Pokédex",
    description: "Statistiques, faiblesses, talents, attaques, évolutions et lieux de rencontre.",
  },
  {
    path: "/pokedex/recherche",
    title: "Recherche avancée",
    section: "Pokédex",
    description:
      "Croiser types, statistiques, talent et attaques apprises pour trouver un Pokémon.",
  },
  {
    path: "/pokedex/regionaux",
    title: "Pokédex régionaux",
    section: "Pokédex",
    description: "Le Pokédex de chaque région, dans la numérotation de ses jeux.",
  },
  {
    path: "/pokedex/regionaux/$pokedexId",
    title: "Détail du Pokédex régional",
    section: "Pokédex",
    description: "Pokémon d’un Pokédex régional, dans son ordre.",
  },
  {
    path: "/encyclopedie/attaques",
    title: "Attaques",
    section: "Encyclopédie",
    description: "Puissance, précision, effet et Pokémon qui apprennent chaque attaque.",
  },
  {
    path: "/encyclopedie/attaques/$attaqueId",
    title: "Détail : Attaques",
    section: "Encyclopédie",
    description: "Effet, valeurs et Pokémon qui apprennent l’attaque.",
  },
  {
    path: "/encyclopedie/talents",
    title: "Talents",
    section: "Encyclopédie",
    description: "Effet de chaque talent et Pokémon qui peuvent l’avoir.",
  },
  {
    path: "/encyclopedie/talents/$talentId",
    title: "Détail : Talents",
    section: "Encyclopédie",
    description: "Effet du talent et Pokémon qui peuvent l’avoir.",
  },
  {
    path: "/encyclopedie/objets",
    title: "Objets",
    section: "Encyclopédie",
    description: "Objets, baies et machines, classés par catégorie.",
  },
  {
    path: "/encyclopedie/objets/$objetId",
    title: "Détail : Objets",
    section: "Encyclopédie",
    description: "Description et usages de l’objet.",
  },
  {
    path: "/encyclopedie/lieux",
    title: "Lieux",
    section: "Encyclopédie",
    description: "Pokémon sauvages de chaque lieu, avec niveaux et taux, jeu par jeu.",
  },
  {
    path: "/encyclopedie/lieux/$lieuId",
    title: "Détail : Lieux",
    section: "Encyclopédie",
    description: "Pokémon sauvages d’un lieu, jeu par jeu.",
  },
  {
    path: "/encyclopedie/types",
    title: "Table des types",
    section: "Encyclopédie",
    description:
      "Efficacité de chaque type d’attaque contre chaque type défenseur, par génération.",
  },
  {
    path: "/encyclopedie/types/$typeId",
    title: "Détail : Types",
    section: "Encyclopédie",
    description: "Forces, faiblesses, Pokémon et attaques d’un type.",
  },
  {
    path: "/encyclopedie/groupes-oeufs/$groupeId",
    title: "Détail : Groupes d’œufs",
    section: "Encyclopédie",
    description: "Pokémon d’un groupe d’œufs, qui peuvent se reproduire entre eux.",
  },
  {
    path: "/dex-custom",
    title: "Dex custom",
    section: "Pokédex",
    description:
      "Pokédex de jeux modifiés : statistiques, attaques, évolutions et lieux de capture tirés de la ROM.",
  },
  {
    path: "/dex-custom/$dexId",
    title: "Pokédex du jeu",
    section: "Pokédex",
    description: "Espèces et formes d’un jeu modifié.",
  },
  {
    path: "/dex-custom/$dexId/$pokemonId",
    title: "Fiche du dex custom",
    section: "Pokédex",
    description: "Statistiques, attaques, famille et lieux de capture d’un Pokémon du jeu.",
  },
  {
    path: "/dex-custom/$dexId/lieux",
    title: "Lieux de capture",
    section: "Pokédex",
    description: "Lieux du jeu qui ont des Pokémon sauvages.",
  },
  {
    path: "/dex-custom/$dexId/lieux/$lieuId",
    title: "Détail du lieu",
    section: "Pokédex",
    description: "Pokémon sauvages d’un lieu, avec niveaux et taux de rencontre.",
  },
  {
    path: "/strategie",
    title: "Stratégie",
    section: "Stratégie",
    description: "Formats, statistiques d’usage et analyse compétitive.",
  },
  {
    path: "/strategie/formats",
    title: "Formats",
    section: "Stratégie",
    description: "Formats Smogon par génération : usages, sets joués, coéquipiers et duos.",
  },
  {
    path: "/strategie/formats/$formatId/usages",
    title: "Statistiques d’usage",
    section: "Stratégie",
    description: "Classement d’usage d’un format.",
  },
  {
    path: "/strategie/formats/$formatId/pokemon/$pokemonId",
    title: "Analyse du Pokémon",
    section: "Stratégie",
    description: "Sets, options jouées, coéquipiers et menaces dans un format.",
  },
  {
    path: "/strategie/formats/$formatId/cores",
    title: "Duos et noyaux d’équipe",
    section: "Stratégie",
    description: "Duos les plus joués d’un format.",
  },
  {
    path: "/collection",
    title: "Collection",
    section: "Collection",
    description: "Les Pokémon capturés dans chaque jeu, et ceux qui manquent encore.",
  },
  {
    path: "/outils",
    title: "Outils",
    section: "Outils",
    description: "Comparer des Pokémon, leur Vitesse et la couverture d’une équipe.",
  },
  {
    path: "/outils/comparateur",
    title: "Comparateur de Pokémon",
    section: "Outils",
    description: "Deux à quatre Pokémon côte à côte : statistiques, types, talents et faiblesses.",
  },
  {
    path: "/outils/vitesse",
    title: "Comparateur de vitesse",
    section: "Outils",
    description: "Qui agit en premier, au niveau 50 ou 100, selon l’investissement en Vitesse.",
  },
  {
    path: "/outils/couverture",
    title: "Couverture des types",
    section: "Outils",
    description: "Les faiblesses communes d’une équipe et les types qu’elle ne frappe pas fort.",
  },
  {
    path: "/moi",
    title: "Mon espace",
    section: "Mon espace",
    description: "Équipes, favoris et progression personnelles.",
  },
  {
    path: "/moi/equipes",
    title: "Mes équipes",
    section: "Mon espace",
    description: "Vos équipes enregistrées.",
  },
  {
    path: "/moi/equipes/$equipeId/modifier",
    title: "Modifier mon équipe",
    section: "Mon espace",
    description: "Composer et renommer une équipe.",
  },
  {
    path: "/moi/favoris",
    title: "Mes favoris",
    section: "Mon espace",
    description: "Les Pokémon que vous avez mis de côté.",
  },
  {
    path: "/moi/progression",
    title: "Ma progression",
    section: "Mon espace",
    description: "Votre Pokédex national, génération par génération.",
  },
] as const satisfies readonly PageDefinition[];

/** Pages prévues : une adresse, mais pas encore de contenu. Listées au seul plan du site. */
export const plannedPages = [
  {
    path: "/encyclopedie/mecaniques",
    title: "Mécaniques",
    section: "Encyclopédie",
    description: "Statistiques, dégâts, capture, reproduction : les règles du jeu expliquées.",
  },
  { path: "/encyclopedie/mecaniques/$slug", title: "Détail : Mécaniques", section: "Encyclopédie" },
  { path: "/pokedex/$pokemonId/formes", title: "Formes et variétés", section: "Pokédex" },
  { path: "/pokedex/$pokemonId/evolutions", title: "Évolutions", section: "Pokédex" },
  { path: "/pokedex/$pokemonId/attaques", title: "Attaques apprises", section: "Pokédex" },
  { path: "/pokedex/$pokemonId/rencontres", title: "Rencontres", section: "Pokédex" },
  { path: "/pokedex/$pokemonId/reproduction", title: "Reproduction", section: "Pokédex" },
  { path: "/pokedex/$pokemonId/medias", title: "Images et cris", section: "Pokédex" },
  { path: "/pokedex/$pokemonId/historique", title: "Données par génération", section: "Pokédex" },
  {
    path: "/strategie/formats/$formatId/archetypes",
    title: "Archétypes",
    section: "Stratégie",
  },
  { path: "/equipes", title: "Équipes publiques", section: "Stratégie" },
  { path: "/equipes/$equipeId", title: "Équipe partagée", section: "Stratégie" },
  { path: "/outils/constructeur-equipe", title: "Constructeur d’équipe", section: "Outils" },
  { path: "/outils/degats", title: "Calculateur de dégâts", section: "Outils" },
  { path: "/outils/statistiques", title: "Calculateur de statistiques", section: "Outils" },
  { path: "/outils/capture", title: "Calculateur de capture", section: "Outils" },
  { path: "/outils/reproduction", title: "Outil de reproduction", section: "Outils" },
  { path: "/outils/shiny", title: "Probabilités chromatiques", section: "Outils" },
  { path: "/outils/evolutions", title: "Assistant d’évolution", section: "Outils" },
  { path: "/outils/transferts", title: "Compatibilité des transferts", section: "Outils" },
  {
    path: "/outils/fichiers",
    title: "Gestionnaire de fichiers",
    section: "Outils",
    description: "Démonstration, avec des fichiers d’exemple.",
  },
  {
    path: "/collection/living-dex",
    title: "Living Dex",
    section: "Collection",
    description: "Une boîte par Pokémon : suivez votre Pokédex vivant, espèce par espèce.",
  },
  {
    path: "/collection/living-dex-chromatique",
    title: "Shiny Living Dex",
    section: "Collection",
    description: "Le Living Dex en version chromatique.",
  },
  {
    path: "/cartes",
    title: "JCC",
    section: "Collection",
    description: "Cartes et extensions du Jeu de Cartes à Collectionner.",
  },
  {
    path: "/cartes-pocket",
    title: "JCC Pocket",
    section: "Collection",
    description: "Cartes et extensions du JCC sur mobile (Pokémon TCG Pocket).",
  },
  { path: "/cartes/$carteId", title: "Fiche de carte", section: "Collection" },
  {
    path: "/cartes/extensions/$extensionId",
    title: "Détail de l’extension",
    section: "Collection",
  },
  { path: "/collections/$partageId", title: "Collection partagée", section: "Collection" },
  {
    path: "/mini-jeux",
    title: "Mini-jeux",
    section: "Mini-jeux",
    description: "Défis, quiz et jeux de connaissance.",
  },
  { path: "/mini-jeux/defi-du-jour", title: "Défi du jour", section: "Mini-jeux" },
  { path: "/mini-jeux/devine-pokemon", title: "Devine le Pokémon", section: "Mini-jeux" },
  { path: "/mini-jeux/silhouettes", title: "Silhouettes", section: "Mini-jeux" },
  { path: "/mini-jeux/cris", title: "Reconnais le cri", section: "Mini-jeux" },
  { path: "/mini-jeux/types", title: "Quiz des types", section: "Mini-jeux" },
  { path: "/mini-jeux/evolutions", title: "Chaînes d’évolution", section: "Mini-jeux" },
  { path: "/mini-jeux/plus-ou-moins", title: "Plus ou moins", section: "Mini-jeux" },
  { path: "/mini-jeux/quiz", title: "Quiz", section: "Mini-jeux" },
  { path: "/mini-jeux/quiz/$quizId", title: "Jouer au quiz", section: "Mini-jeux" },
  { path: "/mini-jeux/grille", title: "Grille Pokémon", section: "Mini-jeux" },
  { path: "/mini-jeux/memory", title: "Memory", section: "Mini-jeux" },
  { path: "/mini-jeux/classements", title: "Classements des mini-jeux", section: "Mini-jeux" },
  {
    path: "/communaute",
    title: "Communauté",
    section: "Communauté",
    description: "Discussions et créations des membres.",
  },
  { path: "/communaute/discussions", title: "Discussions", section: "Communauté" },
  { path: "/communaute/discussions/$discussionId", title: "Discussion", section: "Communauté" },
  { path: "/membres/$pseudo", title: "Profil public", section: "Communauté" },
  { path: "/guides", title: "Tous les guides", section: "Communauté" },
  { path: "/guides/$slug", title: "Lire un guide", section: "Communauté" },
  { path: "/actualites", title: "Actualités", section: "Communauté" },
  { path: "/actualites/$slug", title: "Lire une actualité", section: "Communauté" },
  { path: "/moi/collections", title: "Mes collections", section: "Mon espace" },
  { path: "/moi/collections/$collectionId", title: "Ma collection", section: "Mon espace" },
  { path: "/moi/classeurs", title: "Mes classeurs", section: "Mon espace" },
  { path: "/moi/classeurs/$classeurId", title: "Mon classeur", section: "Mon espace" },
  { path: "/moi/chasses", title: "Mes chasses", section: "Mon espace" },
  { path: "/moi/chasses/$chasseId", title: "Ma chasse", section: "Mon espace" },
  { path: "/moi/souhaits", title: "Mes souhaits", section: "Mon espace" },
  { path: "/moi/doublons", title: "Mes doublons", section: "Mon espace" },
  { path: "/moi/historique", title: "Mon historique", section: "Mon espace" },
  { path: "/moi/notifications", title: "Notifications", section: "Mon espace" },
  { path: "/moi/parametres", title: "Paramètres du compte", section: "Mon espace" },
] as const satisfies readonly (Omit<PageDefinition, "description"> & { description?: string })[];

/**
 * Menu principal : l'en-tête sur ordinateur, la barre du bas sur mobile. Mini-jeux et Communauté
 * n'ont que des pages prévues : elles rejoindront ce tableau avec leur première page en ligne.
 */
export const sections = [
  { title: "Pokédex", path: "/pokedex", icon: CircleDotIcon },
  { title: "Encyclopédie", path: "/explorer", icon: BookOpenIcon },
  { title: "Stratégie", path: "/strategie", icon: SwordsIcon },
  { title: "Collection", path: "/collection", icon: LibraryBigIcon },
  { title: "Outils", path: "/outils", icon: WrenchIcon },
] as const satisfies readonly { title: string; path: RoutePath; icon: LucideIcon }[];

/** Chemin sans paramètre dynamique : une page qu'on peut lister et ouvrir telle quelle. */
type Openable<T extends { path: string }> = Exclude<T, { path: `${string}$${string}` }>;
const isOpenable = <T extends { path: string }>(page: T): page is Openable<T> =>
  !page.path.includes("$");

export type StaticPage = Openable<(typeof pages)[number]>;

/** Pages proposées dans les onglets d'une section et dans la recherche. */
export const staticPages: StaticPage[] = pages.filter((page) => isOpenable(page));

/** Pages d'une section, dans l'ordre du menu : son accueil d'abord, puis le reste. */
export const sectionPages = (title: string) => {
  const section = sections.find((entry) => entry.title === title);
  return staticPages
    .filter((page) => page.section === title)
    .map((page) => ({
      ...page,
      /** Dans la section même, son accueil ne répète pas son nom. */
      label:
        page.path === section?.path && page.title === section.title ? "Vue d’ensemble" : page.title,
    }))
    .sort((a, b) => Number(b.path === section?.path) - Number(a.path === section?.path));
};

/** Pages prévues qui ont une adresse fixe, pour le plan du site. */
export const staticPlannedPages = plannedPages.filter((page) => isOpenable(page));
