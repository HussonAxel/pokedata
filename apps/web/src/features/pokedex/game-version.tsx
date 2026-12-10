import type { CSSProperties } from "react";

/**
 * Nom français et couleur de référence de chaque version (ids PokéAPI, table `version`).
 * Source unique des couleurs de jeu : à réutiliser partout où une version est affichée.
 */
export const GAME_VERSIONS: Record<number, { name: string; color: string }> = {
  1: { name: "Rouge", color: "#da3914" },
  2: { name: "Bleu", color: "#2e50d8" },
  3: { name: "Jaune", color: "#e0b400" },
  4: { name: "Or", color: "#b69e00" },
  5: { name: "Argent", color: "#8e9aaf" },
  6: { name: "Cristal", color: "#3fb8d9" },
  7: { name: "Rubis", color: "#cd2236" },
  8: { name: "Saphir", color: "#3d51a7" },
  9: { name: "Émeraude", color: "#009652" },
  10: { name: "Rouge Feu", color: "#f15c01" },
  11: { name: "Vert Feuille", color: "#7fb800" },
  12: { name: "Diamant", color: "#6f9fd8" },
  13: { name: "Perle", color: "#d0699f" },
  14: { name: "Platine", color: "#8a8a76" },
  15: { name: "Or HeartGold", color: "#d4a300" },
  16: { name: "Argent SoulSilver", color: "#8fa0bc" },
  17: { name: "Noir", color: "#444444" },
  18: { name: "Blanc", color: "#a8a8a8" },
  19: { name: "Colosseum", color: "#604e82" },
  20: { name: "XD", color: "#604e82" },
  21: { name: "Noir 2", color: "#303e51" },
  22: { name: "Blanc 2", color: "#c99a97" },
  23: { name: "X", color: "#025da6" },
  24: { name: "Y", color: "#ea1a3e" },
  25: { name: "Rubis Oméga", color: "#ab2813" },
  26: { name: "Saphir Alpha", color: "#26649c" },
  27: { name: "Soleil", color: "#f1912b" },
  28: { name: "Lune", color: "#5599ca" },
  29: { name: "Ultra-Soleil", color: "#e95b2b" },
  30: { name: "Ultra-Lune", color: "#226db5" },
  31: { name: "Let’s Go, Pikachu", color: "#e5c100" },
  32: { name: "Let’s Go, Évoli", color: "#d4924b" },
  33: { name: "Épée", color: "#00a1e9" },
  34: { name: "Bouclier", color: "#bf004f" },
  35: { name: "Épée : L’île solitaire de l’Armure", color: "#00a1e9" },
  36: { name: "Épée : Les terres enneigées de la Couronne", color: "#00a1e9" },
  37: { name: "Diamant Étincelant", color: "#44bae5" },
  38: { name: "Perle Scintillante", color: "#da7d99" },
  39: { name: "Légendes : Arceus", color: "#36597b" },
  40: { name: "Écarlate", color: "#f34134" },
  41: { name: "Violet", color: "#8334b7" },
  42: { name: "Écarlate : Le Masque Turquoise", color: "#f34134" },
  43: { name: "Écarlate : Le Disque Indigo", color: "#f34134" },
  44: { name: "Rouge (Japon)", color: "#da3914" },
  45: { name: "Vert (Japon)", color: "#3ab04a" },
  46: { name: "Bleu (Japon)", color: "#2e50d8" },
  47: { name: "Légendes : Z-A", color: "#2fa86b" },
  48: { name: "Méga-Dimension", color: "#8c5bd6" },
  49: { name: "Champions", color: "#f0a500" },
  50: { name: "Bouclier : L’île solitaire de l’Armure", color: "#bf004f" },
  51: { name: "Bouclier : Les terres enneigées de la Couronne", color: "#bf004f" },
  52: { name: "Violet : Le Masque Turquoise", color: "#8334b7" },
  53: { name: "Violet : Le Disque Indigo", color: "#8334b7" },
};

/**
 * Groupes de versions (ids PokéAPI, table `version_group`) : nom court et première
 * version, dont ils reprennent la couleur.
 */
/** `short` : sigle usuel, pour les jeux dont le nom ne tient pas dans un sélecteur. */
export const VERSION_GROUPS: Record<number, { name: string; versionId: number; short?: string }> = {
  1: { name: "Rouge / Bleu", versionId: 1 },
  2: { name: "Jaune", versionId: 3 },
  3: { name: "Or / Argent", versionId: 4 },
  4: { name: "Cristal", versionId: 6 },
  5: { name: "Rubis / Saphir", versionId: 7 },
  6: { name: "Émeraude", versionId: 9 },
  7: { name: "Rouge Feu / Vert Feuille", versionId: 10, short: "RFVF" },
  8: { name: "Diamant / Perle", versionId: 12 },
  9: { name: "Platine", versionId: 14 },
  10: { name: "HeartGold / SoulSilver", versionId: 15, short: "HGSS" },
  11: { name: "Noir / Blanc", versionId: 17 },
  12: { name: "Colosseum", versionId: 19 },
  13: { name: "XD", versionId: 20 },
  14: { name: "Noir 2 / Blanc 2", versionId: 21, short: "N2B2" },
  15: { name: "X / Y", versionId: 23 },
  16: { name: "Rubis Oméga / Saphir Alpha", versionId: 25, short: "ROSA" },
  17: { name: "Soleil / Lune", versionId: 27 },
  18: { name: "Ultra-Soleil / Ultra-Lune", versionId: 29, short: "USUL" },
  19: { name: "Let’s Go", versionId: 31 },
  20: { name: "Épée / Bouclier", versionId: 33, short: "EB" },
  21: { name: "L’île solitaire de l’Armure", versionId: 35, short: "EB · Armure" },
  22: { name: "Les terres enneigées de la Couronne", versionId: 36, short: "EB · Couronne" },
  23: { name: "Diamant Étincelant / Perle Scintillante", versionId: 37, short: "DEPS" },
  24: { name: "Légendes : Arceus", versionId: 39, short: "LPA" },
  25: { name: "Écarlate / Violet", versionId: 40, short: "EV" },
  26: { name: "Le Masque Turquoise", versionId: 42, short: "EV · Masque" },
  27: { name: "Le Disque Indigo", versionId: 43, short: "EV · Disque" },
  28: { name: "Rouge / Vert (Japon)", versionId: 44, short: "RV (Japon)" },
  29: { name: "Bleu (Japon)", versionId: 46 },
  30: { name: "Légendes : Z-A", versionId: 47, short: "Légendes Z-A" },
  31: { name: "Méga-Dimension", versionId: 48 },
  32: { name: "Champions", versionId: 49 },
};

/** Pastille teintée d'une couleur de référence (jeu, méthode d'apprentissage…). */
export function ColorPill({ name, color }: { name: string; color: string | undefined }) {
  return (
    // `type-pill` teinte à partir de `--type` : on y pose la couleur du jeu.
    <span
      className="inline-flex h-5 items-center rounded-full border px-2 text-xs font-medium whitespace-nowrap type-pill"
      style={{ "--type": color ?? "var(--muted-foreground)" } as CSSProperties}
    >
      {name}
    </span>
  );
}

/** Pastille d'une version, teintée par sa couleur de jeu (même mélange que les types). */
export function GameVersionBadge({ versionId }: { versionId: number }) {
  const game = GAME_VERSIONS[versionId];
  return <ColorPill name={game?.name ?? `Version ${versionId}`} color={game?.color} />;
}

/** Pastille d'un groupe de versions, à la couleur de sa première version. */
export function VersionGroupBadge({ versionGroupId }: { versionGroupId: number }) {
  const group = VERSION_GROUPS[versionGroupId];
  return (
    <ColorPill
      name={group?.name ?? `Groupe ${versionGroupId}`}
      color={group ? GAME_VERSIONS[group.versionId]?.color : undefined}
    />
  );
}
