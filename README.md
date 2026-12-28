# HYBRIDE — Journal sportif (V1.0.0)

PWA personnelle en français, conçue pour un iPhone. Interface sombre originale, inspirée de la progression par rangs des RPG et animés, sans ressources graphiques externes. Aucun serveur d'application, aucun compte, aucune API, aucune dépendance JavaScript d'exécution.

## 1. Mise en ligne sur GitHub Pages (gratuite)

1. Décompresser l'archive.
2. Sur https://github.com, créer un dépôt public, par exemple `hybride`, depuis **New repository**. GitHub Pages est disponible sur les dépôts publics avec l'offre Free.
3. Dans le dépôt, cliquer sur **Add file → Upload files**. Importer le **contenu du dossier** décompressé, et non le dossier parent. `index.html` doit être à la racine du dépôt. Conserver intégralement le dossier `icons` et les chemins relatifs. Le dossier `tests` et le README sont facultatifs pour la mise en ligne. Il n'y a pas de build.
4. Si l'interface d'import masque le fichier caché `.nojekyll`, ajouter un fichier vide de ce nom via **Add file → Create new file**.
5. Valider le commit dans la branche `main`.
6. Ouvrir **Settings → Pages**, puis sous **Build and deployment**, choisir **Deploy from a branch**. Sélectionner la branche `main` et le dossier `/(root)`. Sauvegarder.
7. Attendre la publication. Le lien affiché par GitHub ressemble à `https://TON-PSEUDO.github.io/hybride/`.
8. Vérifier que le site s'ouvre en HTTPS. Ne pas publier de sauvegarde JSON, de FIT ni de données personnelles dans le dépôt !

Documentation officielle : https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

Si tu utilises Git en local, tu peux aussi créer un dépôt vide sur GitHub puis, dans le dossier contenant index.html :

```bash
git init
git add .
git commit -m "Initialisation HYBRIDE V1"
git branch -M main
git remote add origin https://github.com/TON-PSEUDO/hybride.git
git push -u origin main
```

Ne pas utiliser ces commandes dans un autre dépôt existant sans vérifier le répertoire courant.

## 2. Installation et vérification sur iPhone

1. Ouvrir le lien GitHub Pages dans Safari.
2. Utiliser **Partager → Sur l'écran d'accueil** (le libellé peut varier selon la version iOS), confirmer l'ajout.
3. Ouvrir HYBRIDE depuis l'icône, avec une connexion, pour initialiser son stockage et son cache.
4. Vérifier dans Réglages que l'application indique « Application hors ligne préparée ».
5. Activer le mode avion, fermer puis rouvrir l'application. Vérifier les quatre onglets, saisir une pesée ou une séance de test.
6. Fermer puis rouvrir l'application, contrôler que la saisie est toujours présente. Supprimer l'entrée de test si nécessaire.
7. Exporter une sauvegarde JSON depuis Réglages et conserver le fichier dans l'app Fichiers. Restaurer cette sauvegarde si tu veux vérifier l'import.

Le téléchargement peut passer par l'interface de téléchargement ou de partage Safari selon iOS. Ouvrir l'app depuis son icône pour utiliser la même instance de stockage au quotidien. Une ouverture dans un autre navigateur, un autre profil ou une autre origine n'accède pas nécessairement aux mêmes données.

**Confidentialité :** le site et le code sont publics sur GitHub Pages, mais ton journal et les FIT sont traités localement. Le stockage de l'application n'est pas chiffré par elle et n'est pas un substitut à une sauvegarde. La suppression des données Safari, un changement d'appareil, une réinstallation ou les politiques de stockage iOS peuvent effacer les données. Le JSON exporté contient tes données sportives : garde-le privé.

## 3. Utilisation

### Accueil et XP

- La semaine locale débute le lundi et se termine le dimanche.
- Une séance A/B enregistrée, même avec moins de séries que prévu : 100 XP, 3 séances de muscu maximum comptabilisées par semaine.
- Une course enregistrée (manuelle ou FIT) : 100 XP, 3 courses maximum comptabilisées par semaine.
- Dès que 2 séances de muscu ET 2 courses ont été enregistrées dans la même semaine : +100 XP.
- Les activités supplémentaires restent dans ton historique, mais ne rapportent plus d'XP au-delà des plafonds.
- Trois quêtes par lundi, renouvelées par rotation déterministe ; aucune répétition d'une semaine à l'autre. Elles rapportent 30 XP chacune, et peuvent être décochées si elles ont été validées par erreur.
- Conformément à la limite de 5 minutes, la quête « 10 min de mobilité » a été raccourcie à 5 minutes.
- Malus choisi pour la V1 : −100 XP pour une semaine **terminée** sans aucune muscu ni course, à partir de la semaine d'installation, sauf si la pause a été activée pour cette semaine. Une seule activité suffit à éviter le malus. Aucun malus si le total est déjà à zéro ; un solde ne peut être négatif.
- Le bouton Pause concerne la semaine en cours, ne bloque ni les saisies ni les bonus, et ne déclenche pas d'obligation de s'entraîner.
- Historique : la correction ou suppression d'une entrée recalcule les XP et les semaines validées. Le rang déjà atteint est conservé. En restaurant une sauvegarde, le rang le plus élevé entre le journal actif et la sauvegarde est conservé.

| Rang | XP | Semaines validées cumulées |
|---|---:|---:|
| D | 0 | 0 |
| C | 2 000 | 3 |
| B | 6 000 | 10 |
| A | 12 000 | 20 |
| S | 20 000 | 36 |

Les deux conditions doivent être réunies. Les semaines n'ont pas besoin d'être consécutives.

### Musculation

Séances corps entier A et B, alternance de mouvements pour le haut et le bas du corps, avec haltères, gilet et poignées. Les charges sont saisies en kg selon l'indication de chaque exercice : par haltère, charge totale, gilet ou charge unique. Le poids du corps correspond à 0 kg de charge ajoutée. Les valeurs grisées suggèrent la performance précédente ou la cible ; elles ne sont pas saisies automatiquement. Les séries vides ne sont pas enregistrées et le brouillon est conservé localement.

Utiliser une charge adaptée à la technique, environ 2 répétitions en réserve, et éviter de multiplier les séances intenses pour chercher des XP. L'XP récompense la régularité, pas la charge, le chrono ou la souffrance.

### Course

Saisie manuelle : date, distance (km), durée en heures/minutes/secondes, effort perçu de 1 à 10 (facultatif), note. L'allure est calculée automatiquement.

Pour un FIT Garmin, sur Garmin Connect Web, ouvrir l'activité puis le menu d'options et sélectionner l'export original lorsqu'il est proposé. Si Garmin fournit un ZIP, le décompresser dans Fichiers et sélectionner le fichier .FIT dans HYBRIDE. Vérifier la prévisualisation puis confirmer. Les doublons d'un même FIT sont détectés à partir de la session (date/heure de début, distance, durée). L'import d'une sortie déjà saisie manuellement n'est pas automatiquement fusionné : vérifier l'historique.

Le parseur FIT autonome lit les messages Session de course à pied (sport running), avec total_distance, total_timer_time (temps actif ; à défaut temps écoulé) et start_time ou timestamp de fin moins le temps écoulé. Il prend en charge les définitions locales, les architectures little/big endian, les champs développeur ignorés et les horodatages compressés. Les autres sports, les traces GPS, les tours, les séries de fréquence cardiaque et les fichiers FIT sans session de course complète ne sont pas pris en charge. La structure et les limites sont vérifiées ; le CRC FIT n'est pas actuellement vérifié. Référence : https://developer.garmin.com/fit/protocol/.

### Poids

Objectif 65 kg, historique et courbe. Une mesure par date. Aucun XP pour une pesée seule. Décision V1 : +30 XP à chaque palier de +0,5 kg par rapport à la première pesée jusqu'à 65 kg. Pour confirmer, il faut deux pesées atteignant ce palier séparées d'au moins 7 jours, sans pesée intermédiaire sous le palier. Chaque palier est compté une seule fois dans le journal ; les corrections du journal recalculent les paliers. Cela ne constitue pas un objectif de prise de poids hebdomadaire : privilégier une progression graduelle et la santé.

## 4. Fichiers

- `index.html` : structure, métadonnées et navigation.
- `styles.css` : interface mobile, zones sûres iPhone, mode sombre.
- `app.js` : interactions, formulaires, stockage local, historique, import/export.
- `core.js` : règles pures et validateur de sauvegarde.
- `fit.js` : lecteur FIT autonome.
- `manifest.webmanifest`, `sw.js`, `icons/` : installation et ressources hors ligne.
- `.nojekyll` : publication statique sans Jekyll.
- `tests/` : tests unitaires et simulations.

Pour tester sur un PC, ouvrir un terminal dans ce dossier puis exécuter `python -m http.server 8000` (ou `py -m http.server 8000` sous Windows), et ouvrir http://localhost:8000. Un double-clic sur index.html ne permet pas de tester correctement l'installation PWA et le service worker.

Pour modifier les fichiers lors d'une nouvelle version, conserver la clé de stockage et le format du JSON ou prévoir une migration ; incrémenter aussi la constante CACHE dans sw.js pour rafraîchir le cache de ressources. Exporter une sauvegarde avant les mises à jour importantes.

## 5. Tests effectués et limites

Les tests s'exécutent avec Node.js, sans dépendance d'exécution à installer :

```bash
node tests/core.test.cjs
node tests/ui.test.cjs
node tests/sw.test.cjs
```

Tests passés : calcul des XP, plafond d'activités, rangs et maintien du rang, semaines avec/sans pause, rotation de quêtes, bonus de poids, validation de sauvegarde, FIT synthétiques avec plusieurs architectures et types de message, rendu des écrans et saisies utilisant un DOM simulé, ressources de cache et fallback offline simulé.

Limites : pas de véritable fichier d'activité Garmin Connect fourni pour vérifier la compatibilité avec ton modèle de montre, pas de test sur un iPhone réel, pas de navigateur utilisable dans l'environnement de création pour effectuer un test visuel ou valider le cycle complet d'installation PWA. La vérification pratique de l'étape 2 constitue donc la dernière recette.
