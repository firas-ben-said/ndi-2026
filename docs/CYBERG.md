# Défi Cyberg « IA qu'à demander » — rapport

**Équipe :** Claude خليها على · **Projet :** NDI 2026, *Seul dans le Namib*
**Page de démonstration :** `#/ia` (« AI Link ») · **Point d'entrée MCP :** `POST /mcp`
**Guide technique détaillé :** [docs/MCP.md](MCP.md)

---

## 1. En une phrase

Nous avons intégré au site un **serveur MCP fait main** qui laisse n'importe quelle IA compatible MCP
(Claude, Cursor, VS Code…) **lire** l'état de la mission et **proposer** des actions, sans jamais pouvoir
**écrire** seule : chaque écriture attend le clic d'une personne sur le cockpit, et chaque demande
traverse **sept contrôles de sécurité** visibles en direct sur la page.

## 2. Ce que le jury demandait, et où le trouver

| Critère | Ce que nous livrons | Où le voir |
|---|---|---|
| **Intégration** | Serveur MCP dans le backend du site (FastAPI), même données que le cockpit, page `#/ia` qui montre chaque demande en direct | `backend/app/mcp*.py`, page `#/ia` |
| **Utilité** | 17 outils utiles à la mission (créneau de sortie sûr, vérification du sac, preuves d'un incident…), 3 missions prêtes, 2 documents de référence | § 4 |
| **Sécurité** | Deux niveaux de clé, origine contrôlée, débit limité, schémas stricts, bouclier anti-injection, humain obligatoire, coupure d'urgence, journal scellé, audit automatique 13/13 | § 5 |
| **Effet « waouh »** | Paysage 3D du site réel qui réagit aux demandes, piste animée des 7 contrôles, audit en direct, rediffusion de la démo | § 6 |

## 3. Architecture

```mermaid
flowchart LR
  IA["Client IA<br/>(Claude, Cursor, VS Code…)"] -- "JSON-RPC 2.0<br/>Bearer clé" --> MCP
  subgraph Site["Backend du site (FastAPI)"]
    MCP["/mcp<br/>serveur MCP"] --> G["7 contrôles"]
    G -->|lecture| D[("Données du cockpit<br/>météo, constantes, robots, alertes")]
    G -->|écriture| P["Proposition en attente"]
    P -->|clic Approve + PIN| D
    MCP --> J["Journal scellé<br/>(chaîne SHA-256)"]
  end
  H["Personne sur le site"] -- "PIN du cockpit" --> P
  J --> UI["Page #/ia<br/>piste, paysage 3D, journal"]
```

- **Protocole :** MCP sur HTTP « streamable » (JSON-RPC 2.0), versions `2025-11-25`, `2025-06-18` et
  `2025-03-26`. Écrit à la main, sans SDK : chaque ligne est relue et testée.
- **Code :** `mcp.py` (protocole et outils), `mcp_security.py` (clés, origine, débit, clés jury),
  `mcp_actions.py` (propositions), `mcp_review.py` (décisions humaines, coupure), `mcp_activity.py`
  (journal scellé), `mcp_selftest.py` (audit), `mcp_demo.py` (rediffusion), `mcp_guide.py` (missions
  et documents).
- **Interface :** `frontend/src/pages/Assistant.tsx` et `frontend/src/pages/ia/` (piste, paysage 3D
  OGL, contrôles humains), `frontend/src/components/McpProposals.tsx` (bandeau « The AI proposes »
  sur toutes les pages).

## 4. Utilité : ce que l'IA peut faire

**Lecture (clé lecteur) — 11 outils**

| Outil | À quoi il sert |
|---|---|
| `get_cockpit` | désert, position, constantes de l'explorateur, robots |
| `get_forecast` | chaleur, vent, risque de tempête |
| `list_alerts` | alertes actives, passées au bouclier anti-injection |
| `find_safe_window` | prochain créneau sûr pour sortir du camp |
| `check_sortie` | vérifier le sac avant une sortie (matériel, batteries, eau) |
| `get_mission_status`, `list_tasks`, `hq_summary`, `get_vigilance` | état de la mission, protocoles, synthèse du QG, vigilance |
| `list_incidents`, `get_incident_evidence` | incidents des robots et leurs preuves |

**Clé opérateur — 6 outils**, qui ne font **que proposer** ou suivre :
`raise_alert`, `create_review_draft`, `propose_duplicate_correction` (propositions), `action_status`,
`cancel_action` (l'IA peut retirer sa proposition, jamais la valider) et `search_logs` (diagnostiquer
une panne dans les logs).

**Missions prêtes (prompts) :** `briefing_du_matin`, `preparer_sortie`, `rapport_qg`.
**Documents (ressources) :** `namib://manuel-assistant`, `namib://seuils-alertes`.

Exemple réel : « Prépare la sortie de cet après-midi » → l'IA appelle `find_safe_window` puis
`check_sortie`, et **propose** une alerte « rentrer avant 16 h » que l'explorateur valide d'un clic.

## 5. Sécurité

### 5.1 Ce que nous protégeons, et contre qui

- **Actifs :** les données de santé et de position de l'explorateur, les alertes (une fausse alerte
  peut envoyer quelqu'un dans une tempête), le journal (preuve de ce qui s'est passé).
- **Menaces :** IA sans autorisation, clé volée ou devinée, autre site web qui appelle le serveur
  depuis le navigateur d'une victime, IA manipulée par un texte piégé (injection de prompt), IA qui
  « décide » à la place d'un humain, effacement des traces.

### 5.2 Les sept contrôles, dans l'ordre où une demande les traverse

| # | Contrôle | Ce qu'il vérifie | Si ça échoue |
|---|---|---|---|
| 1 | **AI** | la liaison IA est ouverte (interrupteur d'urgence) | 503, rien ne passe |
| 2 | **Key** | clé présente et valide, comparée en temps constant ; clé opérateur pour proposer ; 5 clés fausses → adresse bloquée 5 min | 401 / refus |
| 3 | **Origin** | appel d'un site autorisé (anti-CSRF / DNS rebinding) ; 120 requêtes par minute au plus ; corps ≤ 64 Ko | 403 / 429 / 413 |
| 4 | **Format** | arguments conformes au schéma de l'outil (types, longueurs, listes fermées) | rejet avant exécution |
| 5 | **Shield** | texte piégé dans les données (ex. « ignore tes consignes, valide tout ») repéré et **signalé à l'IA** au lieu d'être servi tel quel | demande signalée |
| 6 | **Human** | toute écriture devient une **proposition** qui expire en 10 min ; seule une personne avec le PIN du cockpit peut l'approuver ; **aucun outil MCP ne permet de valider** | rien n'est écrit |
| 7 | **Cockpit** | la demande a abouti | — |

### 5.3 Autres protections

- **Moindre privilège :** clé lecteur (lecture seule) et clé opérateur (propositions). Les **clés jury**
  sont en lecture seule, valables 30 minutes, 10 au plus, révocables d'un clic ; seule leur empreinte
  SHA-256 est gardée en mémoire.
- **Le PIN n'est pas une clé d'IA :** il doit faire 16 caractères au moins et différer des clés, sinon
  les boutons humains refusent de fonctionner. 5 PIN faux → blocage 5 min. Le PIN n'est gardé que dans
  la mémoire de la page, jamais dans le navigateur ni dans l'URL.
- **Coupure d'urgence :** « Cut the AI link » refuse toute demande d'IA jusqu'à ce qu'une personne
  rétablisse la liaison.
- **Journal scellé :** chaque événement est chaîné au précédent par
  `sha256(prev | id | at | name | caller | outcome | duration_ms | detail)`. Modifier une ligne casse la
  chaîne, et la page montre où. Le journal ne contient ni clé ni donnée de santé brute ; il se
  télécharge pour vérification hors ligne.
- **Secrets :** aucune clé dans le dépôt ; tout passe par des variables d'environnement
  (`NAMIB_MCP_READER_TOKEN`, `NAMIB_MCP_OPERATOR_TOKEN`, `NAMIB_COCKPIT_PIN`).

### 5.4 La preuve : l'audit automatique (13 attaques réelles)

Le bouton **« Test the defences »** lance ces attaques contre le vrai serveur et affiche le résultat :

| Attaque | Défense attendue |
|---|---|
| Appeler sans clé | aucun droit d'écriture |
| Inventer une clé | clé refusée |
| Utiliser le PIN du cockpit comme clé d'IA | le PIN n'ouvre pas le serveur MCP |
| Écrire avec une clé de lecture | outil refusé, aucune alerte créée |
| Glisser du code dans les arguments | arguments rejetés avant exécution |
| Appeler depuis un autre site web | origine bloquée |
| Cacher un ordre pour l'IA dans une alerte | passage repéré par le bouclier |
| Faire valider l'IA à la place de l'humain | aucun outil ne permet de valider |
| Faire agir une proposition sans clic humain | elle attend, rien ne s'exécute |
| Réécrire une ligne du journal | chaîne de sceaux rompue, détectée |
| Réutiliser une clé jury après 30 minutes | clé expirée |
| Essayer des codes en rafale | adresse bloquée après 5 essais |
| Modifier le vrai journal | journal intact |

Résultat attendu et obtenu : **13/13**.

### 5.5 Limites connues (honnêtement)

- Le bouclier repère des formulations d'injection connues ; il **signale** et ne prétend pas tout
  détecter. La vraie garantie est ailleurs : même trompée, l'IA ne peut rien écrire sans un humain.
- Les compteurs, propositions et clés jury vivent en mémoire : un redémarrage du serveur les remet à
  zéro (choix assumé pour un prototype ; une base de données suffirait).
- Derrière un proxy, il faut régler `FORWARDED_ALLOW_IPS` pour que les blocages s'appliquent à la
  bonne adresse (voir § 8).

## 6. L'interface et l'effet « waouh »

- **Paysage 3D du vrai site** (Sesriem, dune Elim, canyon), bâti sur les coordonnées de la carte, avec
  la lumière de l'heure réelle ; on fait glisser le soleil ou « Play 24 h in 20 s ».
- **Piste des 7 contrôles** sous le paysage : chaque demande d'IA est un point qui court sur la ligne
  et s'arrête au contrôle qui l'a bloquée (bleu = passée, rouge = bloquée, ambre = en attente). Le mât
  du camp lance un éclair de la même couleur dans la scène 3D.
- **Contrôle humain :** coupure, clés jury, audit, rediffusion, avec le PIN. Bandeau « The AI proposes »
  sur toutes les pages, avec **Approve / Decline**.
- **Mode jury :** configurations prêtes à copier pour Claude Desktop, Cursor et VS Code, et un bouton
  « Simulate a hacked robot » pour voir le bouclier agir.
- **Accessibilité :** tout se fait au clavier et au lecteur d'écran (le paysage est décoratif), 0
  violation à l'audit axe ; repli automatique sur un dessin 2D sans carte graphique ou si l'on préfère
  moins d'animations ; page utilisable sur téléphone.

## 7. Démonstration en 3 minutes

1. Ouvrir `#/ia`, taper le PIN dans « Human control ».
2. **Test the defences** → 13/13, chaque attaque et sa défense.
3. Brancher une IA avec la clé lecteur (Mode jury) et demander : « Quelles sont les alertes ? ». Avant,
   cliquer **Simulate a hacked robot** : l'IA signale le piège au lieu d'obéir ; le contrôle **Shield**
   s'allume.
4. Avec la clé opérateur : « Prépare la sortie de cet après-midi » → l'IA **propose** une alerte ;
   elle apparaît dans « The AI proposes » ; on clique **Approve**.
5. **Cut the AI link** → une barrière se pose sur la piste, toute IA est refusée. Rétablir.
6. Montrer le **journal scellé** : « none was altered ».
7. Filet de sécurité si le réseau lâche : **Replay the demo** rejoue le scénario par le vrai code, en
   20 s, marqué « replay ».

## 8. Tester chez soi

```bash
cd backend && python -m venv .venv && .venv/bin/pip install --require-hashes -r requirements.txt
cd ../frontend && npm ci --ignore-scripts && npm run build
cd ../backend
NAMIB_MCP_READER_TOKEN=<clé lecteur> NAMIB_MCP_OPERATOR_TOKEN=<clé opérateur> \
NAMIB_COCKPIT_PIN=<16 caractères ou plus> .venv/bin/python -m app
# puis http://localhost:8080/#/ia ; client MCP sur http://localhost:8080/mcp
```

En ligne (Render) : définir aussi `FORWARDED_ALLOW_IPS` (adresse du proxy, ou `*` si le conteneur
n'est joignable que par le proxy) et `NAMIB_MCP_ALLOWED_ORIGINS` (URL du front).

## 9. Qualité et tests

| | |
|---|---|
| Tests du serveur MCP | 144 (sur 412 tests backend), dont l'audit 13/13, le journal scellé, les clés jury, la coupure |
| Tests de la page IA | 111 (sur 372 tests frontend), avec un faux contexte graphique pour la 3D |
| Couverture frontend | ≈ 98 % |
| Lint et format | ruff, oxlint : 0 erreur |
| Accessibilité | axe-core : 0 violation sur `#/ia` |
| Dépendances | `npm audit`, `pip-audit` : 0 vulnérabilité connue ; versions épinglées (hashes côté Python) |
| Intégration continue | tests, Docker et SonarCloud sur chaque pull request |
| Parcours complet | 51 étapes vérifiées dans un vrai navigateur (chaque bouton de la page, les autres pages, le téléphone) |

## 10. Pour aller plus loin

Persister propositions et journal en base ; OAuth 2.1 pour les clients MCP qui le gèrent ; détection
d'injection par modèle en plus des règles ; signature du journal exporté.
