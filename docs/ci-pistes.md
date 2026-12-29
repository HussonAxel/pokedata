# CI : état des lieux et pistes d'amélioration

Mesures du 29 décembre 2026, sur les runners gratuits de GitHub (`ubuntu-latest`). La durée est
celle ressentie : de la création du run à la fin du dernier job, file d'attente comprise (7 à 9 s).

## Où on en est

| Version de la CI                       | Run complet, caches remplis | Pull request |
| -------------------------------------- | --------------------------- | ------------ |
| Avant (un seul job séquentiel)         | 163 s en moyenne            | idem         |
| Après les PR #3, #4, #5 et #8          | 139 s                       | 95 s         |
| PR #9 : jobs parallèles, rien en série | 53 s                        | 57 s         |

L'objectif était 2x au minimum et 4x si possible, soit environ 41 s. On est à 3x. Les durées varient
de quelques secondes d'un run à l'autre, selon la machine attribuée par GitHub.

Le chemin critique est le job « Production image » (45 s), suivi de « Types » (31 à 42 s). Accélérer
un autre job ne change rien à l'attente.

## Pistes, de la plus utile à la moins utile

Les pistes 1 et 2 vont ensemble : la première seule laisse « Types » comme limite, vers 40 à 45 s.
Avec les deux, viser une trentaine de secondes est réaliste.

### 1. Ne construire l'image que si Docker peut être concerné

Pour un changement limité au code, `vp build` sur le runner (environ 20 s avec la préparation)
vérifie presque la même chose que l'image (45 s). Garder le build complet quand changent le
Dockerfile, `.dockerignore`, un `package.json` ou le lockfile.

Risque moyen : un fichier exclu à tort par `.dockerignore` ne serait vu qu'au déploiement. Celui-ci
reconstruit l'image et laisse le site en place en cas d'échec.

### 2. Vérifier les types avec TypeScript 7 (compilateur natif)

`tsc` sur `apps/web` prend 14 à 23 s, c'est l'essentiel du job « Types ». Le compilateur natif est
annoncé environ dix fois plus rapide. À traiter comme une montée de version à part entière
(`typescript` 6 → 7 dans le catalogue pnpm), pas comme un réglage de CI : vérifier d'abord l'éditeur,
TanStack et shadcn.

### 3. Répartir les vérifications de types

Les quatre `tsc` tournent ensemble sur quatre processeurs virtuels et se gênent. Déplacer `ui`,
`game` et `ingest` dans le job « Format & lint », qui finit bien avant les autres, ferait gagner
quelques secondes à `web`. Sans intérêt si la piste 2 est retenue.

### 4. Transporter les couches Docker avec `actions/cache`

`pnpm install` prend 15 à 20 s dans le build de l'image. Banc d'essai sur trois runs : exporter
l'étape `deps` (`type=local`, zstd), la transporter avec `actions/cache`, puis construire à partir
d'elle. Résultat : 31, 37 et 44 s, restauration comprise, contre 35 à 46 s sans cache. Le gain est
faible et irrégulier, car le disque du runner limite l'extraction.

À ne reprendre que si la piste 1 est refusée. Dans ce cas, mettre l'empreinte de `node:24-slim` dans
la clé (`docker buildx imagetools inspect`), sinon le cache cesse de servir, sans prévenir, dès que
l'image de base est mise à jour.

## Essayé et écarté

- **Cache Docker `type=gha`** : 39 à 44 s de build avec, 35 à 46 s sans. BuildKit le télécharge à
  environ 20 Mo/s. Il ajoutait 3 à 5 s à chaque push et 48 s quand le lockfile change.
- **`tsc --incremental`** : 3,8 s si rien ne change, mais 18,5 s dès qu'un composant est modifié,
  comme sans cache. Les types du routeur relient presque tous les fichiers entre eux.
- **Job « Detect changes » en amont et job `CI` en aval** : 12 à 14 s puis 7 à 11 s d'attente à chaque
  run. Chaque job décide maintenant lui-même s'il est concerné (`.github/actions/changes`).
- **Blacksmith** : écarté le 29 décembre 2026. **Depot** : payant, sans intérêt à ce volume.

## À savoir avant d'y toucher

- `apps/web/scripts/generate-routes.mjs` écrit `routeTree.gen.ts` en 1 à 2 s. Le fichier est identique
  à celui du build complet, qui n'est donc plus lancé dans le job « Types ». Le build de production
  reste vérifié par le job « Production image ».
- La clé du cache `node_modules` est exacte : tout changement de lockfile ou de `package.json` repasse
  par `pnpm install --frozen-lockfile`. La préparation passe alors de 6 à environ 14 s.
- Pour exiger la CI avant fusion, ajouter les cinq jobs aux règles de la branche. Ils s'exécutent
  toujours, même quand ils n'ont rien à vérifier.
- `shellcheck` ne couvre que trois des six scripts de `scripts/`. Restent `backup-db.sh`,
  `check-production-env.sh` et `init-production-env.sh`.

## Mesurer un run

```bash
gh run view <id> --json createdAt,jobs --jq '.createdAt as $t | .jobs[]
  | "\(.name)\t+\((.startedAt|fromdate)-($t|fromdate))s\t→ +\((.completedAt|fromdate)-($t|fromdate))s"'
```
