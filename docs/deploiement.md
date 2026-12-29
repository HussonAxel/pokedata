# Déploiement

Cible : un serveur personnel, exposé par un tunnel Cloudflare. Le site, la base
et les migrations tournent dans `docker-compose.prod.yml`.

```
Internet → Cloudflare → tunnel sortant → cloudflared → web:3001
                                                         └→ postgres:5432
```

Aucun port n'est publié sur l'hôte et aucune redirection n'est à configurer sur
la box : c'est le serveur qui établit la connexion vers Cloudflare. L'adresse IP
du domicile n'est jamais exposée, et le montage fonctionne derrière un CGNAT.

## Prérequis

- Docker et le plugin compose.
- Un nom de domaine dont les DNS sont gérés par Cloudflare.
- 2 Go de RAM, 10 Go de disque. La base occupe environ 250 Mo une fois le
  catalogue importé, dont l'essentiel dans le schéma `staging`.

## Première mise en ligne

```bash
git clone https://github.com/HussonAxel/pokedata.git
cd pokedata
cp .env.production.example .env
```

Remplir `.env` :

```bash
openssl rand -base64 32   # BETTER_AUTH_SECRET
openssl rand -base64 24   # POSTGRES_PASSWORD
```

`TUNNEL_TOKEN` peut rester vide à ce stade : le tunnel se lance séparément.

### 1. L'application

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Le service `migrate` applique les migrations et s'arrête ; `web` n'accepte de
démarrer qu'après sa réussite. Vérifier :

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f web
curl -I http://localhost:3001
```

Le port 3001 n'est publié que sur la boucle locale du serveur : il permet cette
vérification, mais reste injoignable depuis le réseau local et depuis Internet.

### 2. Le tunnel

Créer le tunnel dans le dashboard Cloudflare (Zero Trust → Networks → Tunnels),
ajouter un hostname public pointant vers `http://web:3001`, copier le jeton dans
`TUNNEL_TOKEN`, puis :

```bash
docker compose -f docker-compose.prod.yml --profile tunnel up -d
```

Le profil est nécessaire à chaque commande qui doit inclure le tunnel, y compris
les redémarrages et les mises à jour.

## Importer le catalogue

Le catalogue n'est pas dans les migrations : il se construit depuis les CSV
PokéAPI (voir `docs/ingestion.md`). Depuis le dépôt, sur le serveur :

```bash
pnpm install
DATABASE_URL=postgresql://postgres:<mot-de-passe>@localhost:5433/pokedata \
  pnpm ingest:fetch && pnpm ingest:stage && pnpm ingest:transform && pnpm ingest:strategy
```

La base de production n'expose pas de port sur l'hôte. Deux options : publier
temporairement `5432` dans le compose, ou lancer l'ingestion depuis un conteneur
rattaché au réseau Docker. La seconde évite d'exposer la base :

```bash
docker compose -f docker-compose.prod.yml run --rm --workdir /app web \
  sh -c 'pnpm ingest:fetch && pnpm ingest:stage && pnpm ingest:transform && pnpm ingest:strategy'
```

Ces données se rafraîchissent ensuite toutes seules, une fois par mois (voir
« Rafraîchissement mensuel des données »).

Quand une migration ajoute une table au modèle métier, seule la transformation
est à rejouer : elle reprend le schéma `staging` déjà chargé et retrouve sa
source dans `ingest.import_run`, sans retélécharger les CSV.

```bash
docker compose -f docker-compose.prod.yml run --rm --no-deps --workdir /app web \
  pnpm ingest:transform
```

## Mise à jour du site

La CI/CD est définie dans `.github/workflows/ci.yml`. Chaque push ou fusion sur
`master` lance les vérifications de format, lint et types, les tests et un build
Docker sur un runner hébergé par GitHub. Les pull requests exécutent ces mêmes
contrôles sans déploiement. Les durées mesurées et les pistes pour accélérer la CI sont
dans [ci-pistes.md](ci-pistes.md).

Le serveur interroge GitHub chaque minute via un timer systemd utilisateur. Il
déploie uniquement le dernier commit de `master`, après la réussite de sa CI
déclenchée par un **push**. Un simple `git pull` local ne déclenche rien.
Ce choix évite d'installer un runner GitHub sur le serveur d'un dépôt public.

Le déploiement utilise un répertoire dédié `~/.local/share/pokedata-deploy`,
indépendant du dossier de développement. Il reconstruit l'image avec le lockfile,
sauvegarde toute la base, exécute les migrations, lance un test de fumée, remplace
le web, puis attend son healthcheck.

Le test de fumée démarre la nouvelle image dans un conteneur temporaire
(`pokedata-smoke`, port `127.0.0.1:3002`) sur la base de production, puis vérifie
que quelques pages clés répondent avec leur contenu rendu côté serveur : accueil,
Pokédex, fiche Pokémon et son onglet attaques, talent, page de section. Un échec
laisse le site en place ; la liste des pages est dans `scripts/deploy-production.sh`.
Le timer exécute une copie installée du script : après une modification, une fois
la CI passée, la remplacer sur le serveur avec
`install -m 700 scripts/deploy-production.sh ~/.local/share/pokedata-deploy/deploy-production.sh`. Le projet Docker reste `pokedata` et conserve le volume existant.
PostgreSQL doit déjà être démarré : cette automatisation met à jour une production
existante, elle ne réalise pas son initialisation.

### Installer ou mettre à jour l'automatisation

Prérequis : Linux avec systemd utilisateur, Docker Compose, Git, GitHub CLI
authentifié (`gh auth login`), curl, flock et Python 3. Aucun secret de production
n'est envoyé à GitHub. Le compte système doit pouvoir utiliser Docker.

```bash
bash scripts/install-auto-deploy.sh "$PWD/.env"
loginctl show-user "$USER" -p Linger
# Si Linger=no, activer le démarrage au boot sans session ouverte :
sudo loginctl enable-linger "$USER"
```

L'installation copie le `.env` dans `production.env` avec des permissions 600.
Relancer l'installation après une modification du script de déploiement, du script
de rafraîchissement ou du `.env` : ces fichiers locaux ne sont pas remplacés automatiquement par un push.

```bash
systemctl --user list-timers pokedata-deploy.timer
journalctl --user -u pokedata-deploy.service -n 100
cat ~/.local/share/pokedata-deploy/deployed-sha
# Vérifier immédiatement (la CI doit déjà avoir réussi) :
systemctl --user start pokedata-deploy.service
# Suspendre les prochains déploiements :
systemctl --user stop pokedata-deploy.timer
```

Une CI en échec laisse la production en place. Un échec de build, sauvegarde ou
migration empêche le remplacement du web. Une migration partiellement appliquée
peut toutefois affecter l'ancienne application : privilégier les migrations
compatibles avec la version précédente. Un healthcheck en échec après remplacement
est signalé dans le journal ; aucun rollback automatique de code ou de base n'est
effectué. Le timer réessaie après une minute. Pour intervenir, arrêter le timer
et le service (`systemctl --user stop pokedata-deploy.timer pokedata-deploy.service`).

Les archives complètes dans `~/.local/share/pokedata-deploy/backups/` et les sources
dans `releases/` sont conservées ; prévoir leur nettoyage et une copie distante
des sauvegardes. Pour revenir à une version précédente, pousser un revert sur
`master` : il repasse par la CI et le déploiement. Les migrations de base ne sont
pas annulées par un revert Git.

### Rafraîchissement mensuel des données

L'installation pose aussi `pokedata-refresh.timer`, qui lance
`scripts/refresh-data.sh` le 3 de chaque mois à 4 h 30 : Smogon publie le 1er et
les fichiers convertis suivent le 2. Un serveur éteint ce jour-là rattrape au
démarrage. Le script sauvegarde la base, recharge le catalogue PokéAPI puis les
statistiques Smogon avec le code de la version déployée, redémarre le web (il
garde une partie du catalogue en mémoire) et vérifie une page de chaque source.

Il partage le verrou du déploiement : l'un attend l'autre. Chaque import remplace
ses tables dans une transaction, donc un échec garde les données en ligne, et une
source en panne n'empêche pas l'autre. L'échec se voit dans le journal, et sur le
site par le mois affiché dans les pages Stratégie.

```bash
systemctl --user list-timers pokedata-refresh.timer
journalctl --user -u pokedata-refresh.service -n 100
# Rafraîchir tout de suite :
systemctl --user start pokedata-refresh.service
# Suspendre :
systemctl --user disable --now pokedata-refresh.timer
```

La sauvegarde prise avant chaque passage est
`~/.local/share/pokedata-deploy/backups/<date>-refresh.sql.gz`, gardée un an.

### Mise à jour manuelle de secours

Arrêter le timer avant une intervention manuelle pour éviter deux déploiements
concurrents. Le dossier de travail doit contenir la version que l'on veut publier.

```bash
git pull
docker compose -f docker-compose.prod.yml --profile tunnel up -d --build
```

Les migrations en attente sont appliquées automatiquement au démarrage.

## Sauvegardes

```bash
./scripts/backup-db.sh /chemin/vers/sauvegardes
```

Le script exclut le schéma `staging`, reconstructible depuis PokéAPI : une
archive fait environ 250 Ko au lieu de 9 Mo. Les 14 dernières sont conservées.

Une sauvegarde qui reste sur le serveur ne protège de rien. À planifier dans
`cron`, suivi d'une copie vers un stockage distant :

```cron
30 3 * * * cd /srv/pokedata && ./scripts/backup-db.sh ./backups >> ./backups/cron.log 2>&1
```

Restauration :

```bash
zcat sauvegarde.sql.gz | docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U postgres -d pokedata
```

Une restauration qui n'a jamais été testée n'est pas une sauvegarde : la vérifier
une fois sur une base jetable.

## Points de vigilance

- **Coupure de courant ou d'accès** : le site tombe, sans bascule. C'est le coût
  de l'hébergement à domicile.
- **Débit montant** : c'est lui qui sert les pages. Cloudflare met en cache les
  fichiers statiques, pas le rendu serveur.
- **Isolation réseau** : si le routeur le permet, placer le serveur sur un VLAN
  séparé. À défaut, ne monter aucun partage de fichiers personnel dessus.
- **SSH** : par clé uniquement, et jamais exposé par le tunnel.
- **Secrets** : `.env` n'est pas versionné et ne doit pas l'être. Le changement
  de `BETTER_AUTH_SECRET` invalide toutes les sessions en cours.
