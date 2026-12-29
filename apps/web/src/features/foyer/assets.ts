/**
 * Adresse d'une image du Foyer (public/foyer). Les fichiers gardent le même nom d'une
 * version à l'autre : le numéro de version force les navigateurs à recharger ceux qui
 * ont changé. À incrémenter après chaque `scripts/foyer-assets.py` qui modifie un fichier.
 */
export const FOYER_ASSETS_VERSION = 5;

export const foyerAsset = (path: string) => `/foyer/${path}?v=${FOYER_ASSETS_VERSION}`;
