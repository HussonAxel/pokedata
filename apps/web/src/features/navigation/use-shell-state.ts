import { useMatches } from "@tanstack/react-router";

import { pages, plannedPages, sections, staticPages } from "@/features/navigation/pages";

const allPages = [...pages, ...plannedPages];

const normalize = (path: string) => path.replace(/\/+$/, "") || "/";

/** Où se trouve-t-on : la section du menu, sa page, et ce que la route demande à la coquille. */
export function useShellState() {
  const matches = useMatches();
  const fullPath = normalize(matches.at(-1)?.fullPath ?? "/");

  const sectionTitle = allPages.find((page) => page.path === fullPath)?.section;
  const section = sections.find((entry) => entry.title === sectionTitle);

  const sectionPages = section ? staticPages.filter((page) => page.section === section.title) : [];
  const page = sectionPages
    .filter((entry) => fullPath === entry.path || fullPath.startsWith(`${entry.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];

  const itemsColumn = matches
    .map((match) => match.staticData.itemsColumn)
    .filter(Boolean)
    .at(-1);
  const detail = matches.some((match) => match.staticData.detail);
  const immersive = matches.some((match) => match.staticData.immersive);

  return {
    section,
    page,
    /** Pages de la section, en onglets ; une fiche les remplace par sa barre d'outils. */
    tabs: detail || immersive || sectionPages.length < 2 ? [] : sectionPages,
    itemsColumn,
    detail,
    /** Une liste seule occupe toute la page. */
    list: itemsColumn !== undefined && !detail,
  };
}

export type ShellState = ReturnType<typeof useShellState>;
