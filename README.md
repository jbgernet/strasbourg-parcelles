# Strasbourg parcelle par parcelle

Site : https://jbgernet.github.io/strasbourg-parcelles/

## Mise à jour des données

Le site se met à jour seul **le 2 de chaque mois** (onglet *Actions* → « Mise à jour des données »).
Pour lancer une mise à jour tout de suite : *Actions* → « Mise à jour des données » → *Run workflow*.

Chaque mois, GitHub :
1. télécharge les sources (IGN, BAN, ADEME, Géorisques, Eurométropole) ;
2. recalcule les indicateurs des 48 250 parcelles (environ 10 minutes) ;
3. remplace `parcelles.json`, `parcelles_geo.json`, `adresses_index.json`, `rues.json` et `index.html`.

Les DPE affichés dans la fiche d'une parcelle sont en plus interrogés **en direct** auprès de l'ADEME.

### Si une source ne répond pas
- Cadastre, bâtiments, adresses ou DPE : la mise à jour s'arrête et le site garde ses données précédentes.
  GitHub envoie un e-mail d'échec ; relancer plus tard suffit en général.
- Autres sources (bruit, PPRI, PLUi, monuments, sols, vélo, IRIS) : la copie de `pipeline/cache/` est reprise,
  et le pied de page du site le signale. Ces copies sont créées par GitHub lui-même lors de la première exécution réussie. Le résumé de chaque exécution liste l'état des sources.

### Données à remettre à jour à la main (une fois par an)
`pipeline/static/` : INSEE recensement (logement par IRIS), Filosofi IRIS et carreaux de 200 m.

## Contenu du dépôt
- `index.html` et les 4 fichiers `.json` : le site publié par GitHub Pages.
- `pipeline/` : scripts de téléchargement (`fetch.py`) et de calcul (`s1` à `s4`, `build.py`), gabarit du site
  (`app.js`, `body.html`, `css.txt`), données de secours (`cache/`) et données INSEE (`static/`).
- `.github/workflows/update.yml` : la tâche mensuelle.
