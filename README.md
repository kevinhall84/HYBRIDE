# HYBRIDE — Journal sportif (V4.1.2)

PWA personnelle en français, hébergée sur GitHub Pages. Connexion privée Supabase et sauvegarde des données validées. Le design, les règles XP hors poids sont conservées. Les anciens journaux V1/V2.0 (format JSON 1) sont automatiquement migrés au format 12.

## Connexion et migration

1. Ouvrir https://kevinhall84.github.io/HYBRIDE/ dans Safari ou un navigateur PC.
2. Se connecter avec le compte personnel créé dans Authentication → Users du projet Supabase HYBRIDE (pas le compte GitHub ni le mot de passe de la base).
3. La première ouverture reprend automatiquement les journaux V1 présents dans le stockage de cet appareil. Si un journal existe déjà à distance, les entrées indépendantes sont fusionnées. En cas de même entrée divergente, choisir explicitement une version ; les deux journaux peuvent être exportés.
4. Attendre « Synchronisé » avant de nettoyer les données du navigateur. Sur l'autre appareil, ouvrir le même lien et se connecter avec le même compte.
5. Sur iPhone : Safari → Partager → Sur l'écran d'accueil. Une première ouverture en ligne est nécessaire pour préparer le cache hors connexion.

## Confidentialité et fonctionnement

- La page et le code restent publics. Les données validées ne sont pas publiées sur GitHub. Les fichiers FIT entiers restent sur l'appareil.
- Supabase Auth par adresse e-mail et mot de passe. Inscriptions publiques et anonymes désactivées dans le tableau de bord. RLS et privilèges SQL limitent lecture, création et modification au seul compte initial confirmé. Aucune clé secrète dans le code ; la clé publishable n'accorde pas les droits de ce compte.
- La sauvegarde distante est un document JSON versionné par le serveur. Mise à jour conditionnelle par révision pour empêcher l'écrasement concurrent, fusion à trois voies par activité, date de pesée, quête et pause. Les rangs justifiés par l’historique ne diminuent pas à cause de l’inactivité ; une correction peut les modifier. Les imports FIT sont dédoublonnés par identifiant FIT. Un conflit non résolu bloque les nouvelles écritures locales ; les deux versions sont exportables et la dernière résolution reste archivée localement.
- Sauvegarde locale puis synchronisation après les changements, à la réouverture, au retour en ligne, toutes les 20 secondes en utilisation et via le bouton de synchronisation. Les données non synchronisées peuvent être perdues lors d'un effacement du stockage. Le mode hors ligne requiert une session précédemment ouverte sur cet appareil. Le cache local, y compris les anciens journaux V1 et les archives de conflits, n'est pas chiffré par HYBRIDE ; ne pas utiliser sur un appareil partagé non sécurisé.
- Les brouillons musculation non validés restent locaux. L'export/import JSON reste disponible ; restaurer un JSON remplace volontairement le journal après confirmation. Les données V1 originales sont conservées sur l'appareil et migrées une seule fois.
- La date de départ la plus ancienne et le rang maximal sont conservés lors d'une fusion initiale. Sans historique commun entre deux journaux V1, une absence d'entrée ne peut pas être distinguée d'une suppression antérieure ; vérifier la fusion initiale.
- Supabase Free et GitHub Pages : aucun service payant ajouté. Le forfait gratuit peut être suspendu pour inactivité ou évoluer ; garder des exports JSON.

## Nouveautés V2.2

- Récupération quotidienne (fatigue, courbatures, motivation, sommeil facultatif, douleur, note), historique et conseils conservateurs. Les conseils ne sont pas un diagnostic ni une autorisation médicale. Pas de modification des règles XP ; la pause reste disponible.
- Records calculés sur les séries réellement saisies (charge maximale et répétitions) et les courses complètes à ±1 % des distances de référence. Aucun chrono intermédiaire n’est estimé.
- Quête principale « Devenir un athlète hybride équilibré » en quatre phases cumulatives et cinq branches de compétences, dérivées des séances et quêtes existantes, sans XP supplémentaires.
- Format JSON 4 : migration `supabase/v22_recovery.sql` obligatoire avant publication. Les exports de formats 1–3 restent lisibles. Synchronisation et fusion par date des bilans, comme les pesées.

## Nouveautés V2.1.1

- Rowing haltères en A et B ; les anciens rowings unilatéraux restent consultables et modifiables.
- Bilan hebdomadaire consultable depuis l’accueil, pour la semaine actuelle ou passée.
- Format JSON 3 : appliquer `supabase/v211_rowing.sql` avant la publication ; les anciens formats restent importables, les écritures rétrogrades sont refusées.

## Nouveautés V2.1

- **Musculation :** suggestion de répétitions ou de charge sur la base des séries précédentes. Une augmentation n'est proposée qu'après deux séances complètes au haut de la fourchette, à charge identique, et reste conditionnée à la technique et aux répétitions en réserve. Les suggestions ne sont jamais enregistrées comme performances.
- **Poids :** moyenne des sept derniers jours affichée à partir de trois pesées. Un palier de +0,5 kg est attribué lorsque deux moyennes admissibles, espacées d'au moins sept jours, atteignent le palier. On conserve les XP attribués, y compris les paliers V1/V2.0 ; le poids initial et le rang acquis sont conservés.
- **Pauses :** une période de dates neutralise le malus des semaines touchées, passées ou futures. Elle ne modifie pas les séances ni les XP gagnés. Les semaines de pause sont synchronisées individuellement.
- **Sauvegardes automatiques :** Supabase archive chaque révision réellement enregistrée. Conservation des 20 révisions les plus récentes plus la dernière révision par jour sur 30 jours, sous un plafond de 40 Mio de données JSON mesurées (la dernière est toujours conservée). L'historique est en lecture seule côté client et accessible uniquement à son propriétaire. Dans Réglages, consulter, exporter ou restaurer une version ; la restauration ajoute une révision et conserve les acquis. Un rappel dans l'accueil apparaît lorsqu'aucun export local n'a été effectué depuis 30 jours. Les archives ne remplacent pas un export indépendant.
- **Migration :** après la première écriture au format 2, le serveur interdit les écritures au format 1 pour éviter qu'un ancien onglet efface les nouveaux champs. Recharger tous les appareils en ligne ; les données locales en attente restent conservées.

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

Objectif 65 kg, historique et courbe. Une mesure par date. Aucun XP pour une pesée seule. V2.1 : +30 XP à chaque palier de +0,5 kg par rapport au poids de départ, jusqu’à 65 kg. Deux moyennes sur 7 jours, chacune avec au moins 3 pesées et espacées d’au moins 7 jours, doivent atteindre le palier. Les paliers acquis sont conservés. Cela ne constitue pas un objectif de prise de poids hebdomadaire : privilégier une progression graduelle et la santé.

## Développement

- Fichiers statiques, pas de build requis. `fit.js` inchangé ; `core.js` contient les règles V2.1.
- `sync-merge.js` : fusion pure ; `sync.js` : authentification et synchronisation.
- `supabase/schema.sql` : schéma appliqué sur le projet existant (installe uniquement sur un projet neuf ayant un seul compte confirmé). Appliquer ensuite `supabase/v21_history.sql` pour la V2.1, puis `supabase/v211_rowing.sql` pour la V2.1.1, puis `supabase/v22_recovery.sql` pour la V2.2.
- SDK Supabase 2.121.0 épinglé, bundle distribué localement dans `vendor/` (licence incluse). Pour le régénérer : `npm ci`, puis copier `node_modules/@supabase/supabase-js/dist/umd/supabase.js` dans `vendor/`.
- Lancer `npm ci`, `npx playwright install chromium`, puis `npm test`. Le test navigateur utilise des réponses Supabase simulées ; le test RLS de production est réalisé séparément avec des transactions annulées.
- Lancer un serveur statique local : `python -m http.server 8000`. Ne pas ouvrir index.html directement.

## V3.0 — compagnons et activité multisport

- La version de journal 5 conserve tous les journaux antérieurs, leurs séances A/B, leurs poids, leurs quêtes, leur rang et leurs sauvegardes. Une fois converti, un ancien client ne peut pas écraser le format 5. Les anciennes données locales non rattachées à un compte ne sont plus importées implicitement : restaurer leur JSON en connaissance de cause.
- Un nouveau compte démarre sans données personnelles ou objectif de poids imposé. Le profil, les équipements, les exercices A/B, les sports favoris et les objectifs sont modifiables. Les nouvelles cibles d'un profil déjà configuré prennent effet le lundi suivant ; le calendrier passé est inchangé.
- Activités multisport : discipline, durée et date (aujourd'hui par défaut). 100 XP par entrée, maximum 3 activités supplémentaires comptées par semaine, et bonus de validation des objectifs personnels. Les séances A/B et la course conservent leurs règles. Le bonus poids V2 historique reste inchangé pour les comptes migrés ; aucun bonus de poids pour les nouveaux comptes.
- Titres cosmétiques calculés sur l'historique, à équiper sur son profil. Le pacte coopératif permet d'obtenir « Frères d’effort » après quatre semaines actives validées par les deux amis dans la fenêtre disponible.
- Partage **désactivé par défaut**. Deux comptes approuvés échangent leur code ami (identifiant non secret ; il ne donne aucun droit seul), puis le destinataire accepte. Les seuls éléments publiés sont pseudo, rang, titre et résumé hebdomadaire plafonné (9 semaines, dont la semaine courante), jamais le journal brut, les charges, notes, pesées ou bilans de récupération. Les scores sont déclaratifs et destinés à un groupe d'amis, pas à une compétition vérifiée. Le classement compare l'atteinte relative des cibles non nulles ; pause ou absence de cibles = non classée. Le retrait d'un ami révoque immédiatement l'accès à ses résumés ; désactiver son partage supprime le résumé dès que la modification est synchronisée.
- Pour inviter un deuxième sportif, créer son compte confirmé dans Supabase > Authentication > Users, sans ouvrir les inscriptions publiques. L'administrateur ajoute ensuite son identifiant à `public.hybride_members` (cf. commentaire dans `supabase/v30_multiuser.sql`). Il n'est pas nécessaire de communiquer le mot de passe à HYBRIDE ou à GitHub.
- Déploiement : appliquer une seule fois `supabase/v30_multiuser.sql`, puis `supabase/v301_share_validation.sql`, avant la publication du client. Ne jamais exposer de clé Supabase secrète. Les nouveaux comptes et les données sociales sont soumis à une liste d'autorisation et à RLS.
- Garmin : import manuel FIT en course maintenu. La Personal API officielle mérite un test, mais l'activation automatique exige une validation de ses conditions pour l'usage privé collaboratif, des clés personnelles et une architecture côté serveur sécurisée. Aucun secret Garmin n'est inclus dans ce client.

## V3.1 — cercle privé et activités réutilisables

- Les courses et autres sports peuvent être repris depuis l'historique : une nouvelle saisie est préremplie avec la date du jour, sans modifier l'ancienne entrée. La validation reste obligatoire. Aucune table de modèles ni duplication de données n'est nécessaire.
- Le journal utilise désormais le format 6. Les profils V5 conservent leurs données, leurs objectifs et leurs titres ; le partage est remis à désactivé afin de demander un consentement distinct pour le cercle.
- Le cercle remplace les invitations d'amitié : tout compte approuvé est membre du cercle. Le résumé des utilisateurs qui activent explicitement le partage devient visible aux autres membres approuvés. Les anciens résumés à visibilité `friends` ne sont pas élargis.
- Le poids, les notes, les séries détaillées et la récupération restent exclusivement dans les journaux privés. Le classement repose sur les cibles sportives personnelles, non sur la masse corporelle.
- Appliquer `supabase/v31_circle.sql` après les migrations V3.0 avant publication.
- Les titres sont accessibles directement depuis l'accueil et l'onglet Progression.

## V3.2 — récompenses visibles
- Format journal 7, compatible avec les exports 1 à 6. Appliquer `supabase/v32_rewards.sql` avant la publication ; les consentements du cercle V6 sont conservés.
- Feedback à chaque activité/quête validée, variation réelle d'XP (plafonds inchangés), records réellement améliorés et nouveaux titres. Fenêtre de rang plein écran, animation désactivable via préférence système.
- Série personnelle : semaines avec activité, pauses neutralisées, semaine en cours vide ne casse pas la série avant dimanche soir. Titres calculés depuis l'historique et donc recalculés après une suppression. Heure réelle de départ facultative pour la course, jamais déduite de l'heure de saisie.
- Classement amical : 70 % du pourcentage d'objectifs personnels + 30 % du nombre de séances, plafonné à quatre. Ne mesure pas le niveau ou l'intensité ; pauses et absence d'objectif non classées.
- Quêtes rares toutes les quatre semaines à partir du lundi 4 janvier 2027, rotation parcours nouveau / mobilité / diversité sportive. Titres seulement, pas d'XP ni obligation.
- Garmin : import FIT local inchangé. API personnelle à valider séparément avec une clé détenue par l'utilisateur et stockée côté serveur, jamais dans le client ou GitHub.
- Test Garmin (sans import) : déployer la fonction `garmin-connect-check` avec vérification JWT. Dans les secrets Edge Functions, configurer `GARMIN_PERSONAL_KEY` et `GARMIN_OWNER_ID` (UUID du compte personnel dans Auth > Users). Ne jamais enregistrer ces valeurs dans le dépôt. Le serveur vérifie l'identité et l'appartenance au cercle puis échange la clé contre un jeton Garmin, qu'il ne conserve ni ne renvoie. Réglages > Garmin > Tester la connexion. La validation des endpoints de données et l'import/dédoublonnage restent à réaliser.

## V3.3 — notifications et Garmin
- Journal format 8, migration additive `supabase/v33_garmin.sql` ; la lecture d'une notification est monotone lors de la fusion. Les entrées lues restent uniquement comme historique interne pour empêcher leur retour sur un autre appareil. Aucun événement historique n'est créé à la migration.
- Cloche : activité, gain d'XP réel, rang, titre, record et objectif hebdomadaire. Lecture individuelle ou globale, synchronisation via le journal privé.
- Garmin : cutoff UTC par compte à l'activation, y compris si une ancienne activité est téléversée tardivement. Pas de données historiques, pas de données de santé. Import limité aux résumés ; aucune série ou charge inventée. Une séance détaillée saisie manuellement le même jour prime sur un résumé de musculation Garmin isolé. Courses rapprochées par date, durée et distance ; les identifiants Garmin déjà vus persistent même après suppression. Les correspondances restent heuristiques.
- Clés serveur : le propriétaire garde `GARMIN_PERSONAL_KEY` et `GARMIN_OWNER_ID`. Pour un autre compte, l'administrateur ajoute dans Edge Functions > Secrets `GARMIN_KEY_<UUID sans tirets en majuscules>`, puis le membre active Garmin depuis Réglages. Chaque clé est vérifiée/consommée uniquement pour le compte correspondant ; aucun secret dans le journal.
- Déployer `garmin-sync` avec vérification JWT de la passerelle désactivée : la fonction vérifie elle-même le JWT auprès de Supabase Auth et l'appartenance au cercle, ou le secret aléatoire Cron validé par RPC exclusivement service_role. Fournir `index.ts` avec les modules racine `core.js`, `progression.js`, `social.js`, `notifications.js`, `garmin-import.js` au même niveau dans le bundle.
- Activer pg_cron et pg_net, appliquer `supabase/v33_worker_grants.sql` avant la mise en service de la fonction, puis appliquer `supabase/v33_schedule.sql` après publication. Synchronisation toutes les 30 minutes ; les appels manuels sont également possibles. Le cercle est rafraîchi lors de la prochaine synchronisation de l'application. Le journal reste la source de vérité.


## V3.3.1 / V3.4 / V3.6 — fiabilité, performance, communauté
Pour une installation déjà en V3.2, exporter le journal d'abord. Appliquer uniquement les migrations manquantes : `v32_rewards.sql` si nécessaire, `v33_garmin.sql`, activer pg_cron et pg_net, `v33_worker_grants.sql`, puis `v36_performance_circle.sql`. Déployer `garmin-sync` avec les modules racine et publier Pages, puis `v33_schedule.sql` si le cron n'existe pas déjà. Ne pas rejouer les scripts appliqués. La version 9 refuse les écritures d'anciens clients ; recharger tous les appareils.
- Course : différence de départ jusqu'à 15 min, même date et tolérances de distance/durée inchangées ; aucune fusion en présence de plusieurs candidats. Les identifiants Garmin restent mémorisés après suppression. Une fusion conserve les données manuelles et les métriques Garmin disponibles ; les XP sont recalculés.
- Diagnostic Garmin : état, dernier contrôle, nombre d'imports, code technique sans secret. Import uniquement après activation ; métriques facultatives des résumés (FC moyenne/max, D+, cadence course, distance/durée multisport) ; aucun historique ni données de santé séparées (VO2 max, FC repos, zones non importées).
- Progression : calendrier et bilan mensuel locaux dérivés du journal, graphes de charges/répétitions, objectifs datés privés sans XP. Les objectifs mesurent uniquement les performances enregistrées entre création et échéance.
- Cercle : fil de 14 jours, consentement distinct (désactivé par défaut), uniquement date, discipline, nombre ; 40 lignes maximum par membre. Encouragement unique par pair/semaine, uniquement participants au cercle qui partagent ; défi collectif sans bonus XP ni pénalité. Le fil s'actualise à la prochaine synchronisation de l'application du membre. Les données privées restent dans le journal.
- La V3.5 mode entraînement n'a pas été développée.


## V3.7 — titres et Wrapped
Aucune migration SQL et aucun changement de format : journal v9. Les titres existants gardent leurs conditions et restent cosmétiques. Les quatre raretés sont des niveaux de difficulté définis dans `social.js`, pas des statistiques de possession. Le titre équipé apparaît sous le pseudo, dans le classement et dans le fil si le partage est activé. Les titres secrets non acquis restent masqués.
Le Wrapped est calculé localement à partir des activités existantes, uniquement pour les mois et années terminés, à partir de la première activité enregistrée. Les rapports restent consultables dans Progression > Wrapped ; une notification privée idempotente (identifiant par période) est ajoutée au premier accès après le changement de mois/année, y compris si l'app était fermée. Les notifications ne sont pas des push système. Seuls le mois précédent et l'année précédente sont annoncés lors d'un retour, sans avalanche de notifications des périodes anciennes. Les anciens rapports sont recalculés après modification du journal. Les semaines sont comptées lorsqu'elles se terminent dans la période, hors pauses ; les XP nets et le rang historique sont reconstitués selon l'historique actuel ; les durées manquantes ne sont pas inventées ; les records excluent les premières valeurs de référence. Le titre coopératif n'est daté que si sa notification de déblocage est présente. Aucune statistique historique d'amis n'est récupérée. Carte PNG générée localement (partage natif si disponible, sinon téléchargement), sans poids, notes, fréquence cardiaque, nom ou données d'amis. Le service Garmin ne nécessite pas de redéploiement pour cette mise à jour client.

## V3.8 — Le cercle HYBRIDE
Format 10 (compatible à la lecture des sauvegardes 1 à 9). Les rangs historiques restent acquis ; D+, C+, B+, A+ et SS ajoutent des objectifs intermédiaires. Le bonus collectif ne remplace jamais le nombre de semaines validées requis.

**Déploiement d'une installation V3.7** : exporter le journal, appliquer une seule fois `supabase/v38_collective.sql`, mettre à jour l'Edge Function `garmin-sync` avec les modules racine (core, progression, social, notifications, garmin-import), puis publier Pages. Le cron Garmin existant ne change pas. Recharger tous les appareils. Les anciens clients ne peuvent pas écraser un journal format 10.

Dans Profil, activer explicitement « Participer aux quêtes, titres et Wrapped collectifs ». Le partage de progression reste indépendant de l'autorisation de publier des événements dans le fil. Les activités antérieures à l'activation ne sont pas incluses. Une semaine commune requiert au moins deux participants actifs, inscrits depuis le lundi, qui atteignent chacun leurs propres objectifs ; les pauses sont neutralisées. Les semaines sont attribuées au mois de leur dimanche. Chaque mois, un défi commun (2, 3 ou 4 semaines selon le niveau, ajusté aux semaines communes disponibles) est clôturé lors d'une synchronisation suivante. Une récompense serveur de 100/200/300 XP maximum par mois et membre éligible. Aucune séance supplémentaire requise. Les titres acquis restent conservés même après retrait. Le Wrapped collectif est calculé d'après les journaux actuels des membres consentants : corrections et retrait peuvent modifier les anciens totaux. Les XP privés (poids, quêtes personnelles, malus) ne sont jamais exposés ; le bilan collectif affiche les XP sportifs bruts et bonus collectifs, pas les soldes individuels. Les réactions sont réservées aux exploits visibles durant 14 jours, une par membre et événement, modifiable/supprimable ; elles ne donnent pas d'XP.

Les données conservées en plus sont limitées : date de consentement, récompenses, titres et réactions. Pas de nouveau cron, ni de duplication du journal. Les bilans sont calculés à la demande (cache local en mémoire pendant la session). La désactivation du partage collectif supprime les données du membre des futurs calculs ainsi que ses réactions, mais conserve les récompenses obtenues. L'export individuel reste privé.

Tests : `npm test` ; `supabase/test_v38_security.sql` uniquement sur une base de test isolée sans participants réels (fixtures et horloge simulée, transaction annulée).

## V3.8.1 — Correctifs de fiabilité

- Format 11 : rang recalculé par rejeu chronologique des semaines. Une inactivité ne retire pas un rang légitime ; une correction du journal peut le retirer. Les rangs anciens sans preuve dans le journal peuvent être ajustés.
- Musculation : fusion Garmin uniquement si les deux heures de départ sont connues, proches (15 min) et si le rapprochement est unique. Une fusion ancienne ne peut pas être annulée automatiquement.
- Garmin : fenêtre de 30 jours maximum avec pagination, curseur persistant, chevauchement de deux jours en rattrapage puis contrôle des sept derniers jours. La date d'activation reste le seuil absolu. Les activités envoyées avec plus de sept jours de retard nécessitent un import manuel après rattrapage.
- Le classement est actualisé par le worker sous réserve du consentement, de la révision et du bail actif.
- Les objectifs collectifs mensuels sont fixes (2/3/4 semaines selon le défi), même en cas de pause. Les récompenses déjà attribuées ne sont pas retirées.

**Déploiement depuis V3.8** : exporter le journal, appliquer une seule fois `supabase/v381_reliability.sql`, redéployer `garmin-sync` avec les modules racine à jour, publier Pages, recharger tous les appareils. Le cron et les secrets restent inchangés. L'ancien client ne peut pas écraser le format 11.

## V3.8.2 — Identité visuelle

Emblème hexagonal HYBRIDE sur les icônes PWA/iPhone, la connexion, la barre haute et les cartes Wrapped (écran et PNG). Aucun changement du format 11, de Supabase ou des règles sportives. Recharger l’application ; iOS peut conserver une ancienne icône pour un raccourci déjà installé.

## V3.8.3 — Bleu HYBRIDE

Emblème et icônes dans le cyan existant (#73C9FB), sans changement de forme ni de fonctionnement. Les anciens fichiers restent disponibles pour les clients non rechargés ; le cache est renouvelé.

## V3.8.4 — Harmonisation du bandeau

Fond bleu nuit #1B1E34 légèrement transparent et séparation #343D56 pour la barre supérieure. Aucun changement fonctionnel.

## V3.8.5 — Garmin plus réactif

Contrôle toutes les 5 minutes de 05:30 inclus à 23:30 exclu (Europe/Paris, changements d’heure automatiques), contrôle manuel possible à toute heure, deux nouvelles tentatives espacées sur erreurs HTTP temporaires (500/502/503/504) et délais réseau. Budget de récupération de 65 secondes, pas de réessai immédiat sur 401/403/429. Pour une limite 429, pause persistante d’au moins une heure, ou davantage si Retry-After le demande. Les clés refusées sont contrôlées automatiquement au maximum toutes les 6 heures (contrôle manuel disponible). Aucun changement du format du journal, du seuil d’activation ou du dédoublonnage.

Déploiement : appliquer `supabase/v385_garmin_backoff.sql`, déployer `garmin-sync` avec les modules habituels plus `garmin-retry.js`, puis appliquer `supabase/v385_garmin_schedule.sql` et publier Pages.

## V3.9.0 — Programmes personnalisés
- Musculation → Personnaliser mes séances : noms libres (45 caractères), catalogue de 44 exercices classés par zone musculaire, matériel indiqué, séance C facultative.
- Les identifiants A/B/C restent stables. Renommer une séance ne modifie aucun entraînement, record, XP ni objectif ; l'historique affiche le nom actuel. Désactiver C retire uniquement son programme, pas son historique. Les objectifs hebdomadaires restent indépendants.
- Déploiement : appliquer `supabase/v39_program.sql` (format 12, compatible 1–11 en lecture ; refus des rétrogradations), redéployer `garmin-sync` avec le nouveau core.js, puis publier GitHub Pages. Aucun nouveau service ni table.
- Tests : `npm test` comprend migration, catalogue, noms, séance C, conservation des records, fusion et parcours navigateur.

## V4.0.0 — Fiabilité, pérennité et simplicité
- Format JSON **12 inchangé**. Navigation à quatre destinations, accueil compact, raccourcis directs, progression XP et semaines, campement et couleurs des rangs. Les quêtes, titres, records, historiques, bilans et Wrapped sont conservés.
- Notifications regroupées uniquement à l’affichage ; identifiants `rank:...` et `title:...` et données du fil inchangés. Saisie de récupération par choix explicites, pesée préremplie à confirmer, copie de série précédente sans validation automatique.
- Contrôle CRC FIT, CSP côté page, marge d’un jour à la lecture des journaux ; formulaires d’activités restent bornés à aujourd’hui. Ouverture hors ligne avec timeout de navigation de 3 secondes. Les mises à jour attendent la fermeture des anciennes fenêtres, avec avertissement.
- Polling de 20 secondes : lecture légère de la révision si journal propre et format déjà confirmé, chargement complet uniquement si nécessaire. Les écritures gardent la fusion et le verrou optimiste. Pas de nouvelle table.
- Garmin : lease existant + délai minimum d’une minute entre contrôles par membre, sélection des anciens contrôles en priorité, exclusion des backoffs. Créneaux horaires inchangés. Déploiement reproductible : `node scripts/bundle-garmin.cjs --json` produit le paquet exact depuis le code racine. Le script accepte aussi un répertoire temporaire en argument.
- Réglages : diagnostic, effacement des données locales de ce compte après vérification de la révision distante (bloqué si brouillon, conflit ou archive), avertissement appareils partagés. La suppression ne concerne pas les éventuelles archives V1 non attribuées.
- Déploiement : vérifier que V3.9 est déjà appliquée, appliquer `supabase/v40_circle_snapshot.sql` (fonction seule, révision du journal du demandeur et alignement total/mensuel), redéployer Garmin à partir du bundle, exécuter `npm test`, publier Pages.

Vérification de publication : `npm run check-release` contrôle les versions des assets, du cache, du format et les dépendances Garmin ; `npm run coverage` mesure la couverture V8 des suites de logique métier (pas de mesure de couverture Playwright/SQL). Le rapport ne constitue pas un audit de sécurité exhaustif.

## V4.1.0 — Identité de l’athlète
- Fiche personnelle même sans partage : classe calculée sur les 60 derniers jours, XP, rang, titre équipé et campagne de neuf semaines ; fiche des membres depuis les données déjà partagées uniquement. La classe reste privée, sans XP ni règle sportive supplémentaire.
- Chapitres mensuels cosmétiques et chronique tirée des récompenses collectives serveur existantes, campement dans le Cercle, échos des titres acquis.
- Fenêtre système pour nouveaux titres secrets, phases de quête et récompenses mensuelles; identifiants déterministes et lecture synchronisée. Aucun rejeu automatique de l'historique; fermeture explicite marque les notifications comme lues. Hors ligne, une même célébration peut être visible sur deux appareils avant synchronisation.
- Copie de série sans déplacement de page, regroupement XP seulement pour une activité unique, cible facultative explicite, CRC de chaque segment FIT chaîné, chemin de test indépendant du répertoire courant.
- Format JSON 12 conservé, aucune migration SQL ni table; redéployer Garmin à partir du bundle pour les nouvelles notifications de phase, puis publier Pages.

## V4.1.1 — Finition
- Le pseudo et son chevron ouvrent la même fiche que l’avatar dans le Cercle. Aucun changement de données, de règles ou de serveur.


## V4.1.2 — Stabilisation après audit

- Format JSON 12 inchangé, aucune migration SQL. La restauration sportive conserve les réglages, objectifs et notifications du compte et fusionne les identifiants Garmin pour éviter des doublons. La restauration complète en ligne remplace le journal (y compris les objectifs, notifications et identifiants Garmin du fichier), via une écriture conditionnée à la dernière révision synchronisée. Le consentement actuel au partage, le badge collectif historique et le registre collectif serveur sont préservés. Une activité récente absente de la sauvegarde peut être récupérée de nouveau par Garmin si elle se trouve encore dans sa fenêtre de recherche : la restauration ne rembobine pas le curseur de la connexion. Exporte le journal actuel avant remplacement.
- Compatibilité indépendante du format : `node scripts/rules-version.cjs --write` génère l’empreinte des modules métier et du worker. La CI refuse une empreinte périmée. Le client vérifie le worker avant la première synchronisation, avant les écritures et périodiquement (5 min) ; en cas d’incompatibilité ou d’indisponibilité, les données restent sur l’appareil. Le worker vérifie lui-même le manifeste public Pages sur chaque appel automatique ou manuel d’import, avant toute écriture ; pas de secret dans ce manifeste. Les clients antérieurs à V4.1.2 ne disposent pas de ce contrôle côté journal ; les mises à jour futures doivent être appliquées sur tous les appareils. Redéployer `garmin-sync` avec le bundle complet et publier Pages ensemble. Un refus temporaire est attendu pendant le décalage de publication.
- Les semaines, mois, et dates de référence utilisent Europe/Paris. Les dates explicites et la date locale fournie par Garmin restent inchangées ; si Garmin ne donne pas de date locale, Paris est utilisée, ainsi que pour les nouvelles importations FIT. Le Wrapped est recalculable depuis le journal, non une archive figée.
- Les notifications de titres individuels devenues fausses après correction sont supprimées, y compris au moment de la fusion et dans le worker ; les titres collectifs détenus et les autres notifications valides sont conservés.
- Dans Réglages, exporte l’archive de conflit en un seul JSON contenant les deux versions, vérifie le fichier, puis supprime-la explicitement. Les brouillons et conflits non résolus ne sont jamais effacés par cette opération.
- Tests de régression : version des règles/crons, authentification simulée, dates internationales, restauration complète, consentement et notifications. Les scénarios SQL destructifs doivent être exécutés uniquement sur une base isolée ; les performances Safari iPhone restent à éprouver en usage réel.
