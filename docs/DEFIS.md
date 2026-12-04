# Défis relevés — Seul dans le Namib

État des défis de la Nuit de l'Info 2026 et où les voir dans le projet.

## Développez façon TPS (Toyota)

- Workflow d'appel imposé : `.github/workflows/tps-challenge.yml` (non modifié).
- Détail de la démarche : [TPS.md](TPS.md).

## curl-moi ça

- `curl <hôte>/` : cockpit, alertes et prévisions en texte UTF-8 sur 80 colonnes.
- Aussi `/api/cockpit`, `/api/alerts`, `/api/hq/summary` ; `?format=text` pour forcer.

## Un café, deux sucres, trois erreurs dans les logs

- Logs JSON (stdout + mémoire) corrélés par `request_id`, crashs récupérés avec la stack.
- Explorateur : page `#/admin/logs` (filtres, live, statistiques par composant).

## IA qu'à demander (MCP)

- Serveur MCP sur `POST /mcp` : outils cockpit, alertes, check-list, QG et logs.
- Démo : `npx @modelcontextprotocol/inspector` puis `http://localhost:8080/mcp`.

## Démo rapide

```bash
make setup && make dev   # API :8080 + front :5173
curl localhost:8080/      # version terminal
```

## Qualité mesurée

- SonarCloud : Quality Gate vert, sécurité A, maintenabilité A, couverture ~97 %.
- Dépendances : aucune vulnérabilité HIGH/CRITICAL (Trivy).

## Sujet national

- Cockpit, alertes, check-list de sortie et télé-assistance vie pour un explorateur seul dans le désert.
- Capteurs simulés de façon déterministe (`backend/app/simulator.py`).

## Pour le jury

- Code : `backend/app/` (FastAPI) et `frontend/src/` (React/Preact).
- Règles d'équipe : [REGLES_EQUIPE.md](../REGLES_EQUIPE.md).

---

Mis à jour pendant la nuit du 3 au 4 décembre 2026.
