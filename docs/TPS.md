# Notre usine logicielle (défi Toyota TPS)

Comment l'équipe applique le Toyota Production System au projet « Seul dans le Namib ».

## Jidoka : la ligne s'arrête au premier défaut

- Chaque PR passe `backend` (ruff + pytest), `frontend` (oxlint + Vitest), `docker` (build + healthcheck hors ligne) et le **SonarCloud PR Gate**.
- `main` et `develop` sont protégées : aucun merge si un contrôle est rouge.

## Poka-yoke : les erreurs ne peuvent pas entrer

- Hook `commit-msg` (`make setup`) : identité Git obligatoire, branches nommées d'après le travail.
- Dépendances Python verrouillées avec hashes (`make lock`), `npm ci --ignore-scripts`.

## Kaizen : amélioration continue

- Qualité SonarCloud passée de 15/60 (version Go sans tests) à 60/60 : vulnérabilités corrigées, couverture 97 %+.
- Chaque avertissement Sonar traité à la racine (classification des tests via `sonar-project.properties`).

## Heijunka : un rythme régulier

- Petites PR vers `develop`, fusion vers `main` chaque heure.
- Pas de rush final : la régularité des commits est mesurée.

## Résilience

- Exercice de résilience à 04:19 UTC : 4 échecs volontaires (`test_resilience_drill.py`), chacun corrigé au commit suivant, `main` revenu à l'identique.

## Couverture

- Backend : pytest + pytest-cov (Cobertura). Front : Vitest + couverture v8 (LCOV).
- Les deux rapports sont repris par le pipeline Toyota et par notre PR Gate.

## Où regarder

- `.github/workflows/ci.yml`, `sonar-project.properties`, `REGLES_EQUIPE.md`, `CONTRIBUTING.md`.
