# Notre usine logicielle (défi Toyota TPS)

Comment l'équipe applique le Toyota Production System au projet « Seul dans le Namib ».

## Jidoka : la ligne s'arrête au premier défaut

- Chaque PR passe `backend` (ruff + pytest), `frontend` (oxlint + Vitest), `docker` (build + healthcheck hors ligne) et le **SonarCloud PR Gate**.
- `main` et `develop` sont protégées : aucun merge si un contrôle est rouge.
