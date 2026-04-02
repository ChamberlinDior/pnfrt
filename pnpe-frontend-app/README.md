# Frontend React Native PNPE

Frontend Expo / React Native aligné au backend PNPE.

## Fonctionnel
- Parcours public demandeur d'emploi dominant dès l'accueil.
- Connexion agents internes dans l'entête, puis vue selon rôle.
- Menu gauche professionnel via Drawer.
- Écrans DG, conseiller, accueil, pôle scan, gestionnaire, entreprises, entretiens, formations, placements.
- Appels alignés sur le backend livré :
  - POST /api/auth/login
  - POST /api/public/pre-registrations
  - GET/POST /api/pre-registrations
  - POST /api/pre-registrations/{id}/validate?counselorId=
  - GET/POST /api/job-seekers
  - GET /api/job-seekers/search?keyword=
  - GET/POST /api/companies
  - GET/POST /api/interviews
  - PATCH /api/interviews/{id}/status
  - GET /api/dashboard/summary
  - GET /api/references/agencies
  - GET /api/references/departments
  - GET /api/references/counselors
  - POST /api/documents/pre-registration/{id}
  - POST /api/documents/job-seeker/{id}
  - GET /api/documents?ownerType=&ownerId=
  - POST /api/counselors/actions
  - GET /api/counselors/actions/job-seeker/{jobSeekerId}
  - GET /api/counselors/{counselorId}/performance
  - GET/POST /api/trainings
  - POST /api/trainings/enrollments
  - GET/POST /api/placements

## Configuration
Modifier `src/constants/config.ts` pour pointer vers ton backend Spring Boot.

Exemple Android émulateur:
- http://10.0.2.2:8080

Exemple appareil physique:
- http://192.168.x.x:8080

## Démarrage
```bash
npm install
npm run start
```
