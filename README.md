# Propheties Begin — Phase 17
Thème Forumactif ModernBB, base Blank Theme. Les fichiers sont chargés par overall_header, sauf le guidebook et les documents iframe (Atlas et Chatbox).

- Modifier les 12 valeurs de référence dans **02-variables.css** pour personnaliser les modes clair/sombre. Les couleurs de statut, clans et données graphiques restent distinctes.
- Les modules ont des noms stables. Les suffixes de version internes restent intacts pour les diagnostics et la compatibilité des templates.
- Les fichiers 17-redaction et 17-redaction-finitions sont complémentaires. La CB externe et interne sont complémentaires. PB_groupes fournit les groupes à PB_messages et aux profils.
- `guidebook/` : Guidebook autonome, atlas et contenus ; `PB_guidebook_admin.html` : atelier du staff ; `images/bandeaux` : illustrations propres aux clans.
- Les scripts PB_sujets, PB_navigation-laterale, PB_accueil, PB_qeel, PB_categories et PB_persistance-navigation proviennent des six scripts actifs du panneau Forumactif.
- Les CSS variables sont partagées avec les iframes via une feuille importée ou un lien. Incrémenter le paramètre ?v= de toutes les références lors d'une publication suivante.
- Conserver les ID, classes, variables natives, conditions Forumactif et les illustrations existantes.


<!-- PB-MAINTENANCE-19.5:BEGIN -->

## Maintenance du thème PB — phase 19.5

### Où modifier quoi ?

| Besoin | Source de référence |
|---|---|
| Couleurs clair/sombre, identités des clans, images et dimensions | `02-variables.css` |
| Contenus éditoriaux du staff, accueil, prédéfinis, lune, météo, QEEL | `PB_config.js` ou l'interface `PB_admin.html` |
| Structure globale du forum | `01-blank-theme.css` et les templates Forumactif |
| Navigation latérale et fixe | `03-navigation.css`, `21-navigation-fixe.css`, modules `PB_navigation-*` |
| Accueil, catégories, QEEL | `04-accueil.css`, `05-categories.css`, `06-qeel.css` et modules associés |
| Sujets, messages, profils et mini-profils | `08-sujets.css` à `11-miniprofils.css` et modules associés |
| Annuaire, messagerie, registre, suivi, groupes | `12-membres.css` à `16-groupes.css` et modules associés |
| Rédaction, accès, pages utilitaires | `17-redaction.css`, `17-redaction-finitions.css`, `18-acces.css`, `19-utilitaires.css` |
| Guidebook et atlas | `guidebook/index.html`, `guidebook/PB_guidebook.css`, `guidebook/PB_guidebook.js`, `guidebook/PB_guidebook_data.js` ou l'atelier `PB_guidebook_admin.html` |
| Chatbox et nuancier | `22-chatbox.css`, `22-chatbox-interne.css`, `PB_chatbox.js` |
| Chargement par page | `PB_loader.js` |
| Lectures réseau partagées | `PB_requetes.js` |

### Publication
Modifier les sources, enregistrer, puis vérifier `git status --short` et lancer :

```bash
python3 PB_publier.py "Description des modifications"
```

Attendre la publication GitHub Pages avant de vérifier le forum.
Ne pas éditer directement `PB_forum.css` ou `version.json` : ils sont générés par la publication. Ne pas modifier le lien du chargeur dans `overall_header` lors des mises à jour ordinaires.

### Diagnostics dans la console du forum

```javascript
console.table(window.PBLoader?.diagnostic());
console.table(window.PBRequetes?.diagnostic());
console.log(window.PBLoader?.modules());
```

Tests de secours sur la page concernée :
- `?pb-load=all` : charge tous les modules du forum.
- `?pb-network=native` : désactive le service de lectures partagées.
- Si l'URL contient déjà des paramètres, utiliser `&`, avant le fragment `#`.

Ces diagnostics ne modifient pas le serveur. Les modules non pertinents pour la page ne sont normalement pas chargés. Le cache des lectures reste temporaire, propre à la page et au compte.

### Précautions de maintenance

- Conserver les noms stables des fichiers : le manifeste versionne automatiquement leurs contenus.
- Garder les anciennes versions dans l'historique Git plutôt que multiplier les copies actives.
- Ne pas supprimer un sélecteur ou une variable sur la seule base d'une recherche textuelle : les templates Forumactif et les scripts peuvent l'utiliser dynamiquement.
- Les déclarations CSS différentes, les variantes responsive, les états, les règles de compatibilité et les correctifs validés restent en place.
- Vérifier les thèmes clair/sombre, mobile/ordinateur, membre/invité, et les interfaces de rédaction, d'administration et de recherche après chaque évolution importante.
- En cas de retour arrière, ne rétablir que le commit qui pose problème, puis republier avec `PB_publier.py`.

<!-- PB-MAINTENANCE-19.5:END -->
