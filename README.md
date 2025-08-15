# GSheet CSV Portal (Ready-to-Run)

## Backend
1) Put your real service account JSON into `backend/google-credentials.json` (replace placeholder).
2) Share the target Google Sheet with the service account email.
3) Run:
```bash
cd backend
npm install
npm start
```

## Frontend
```bash
cd frontend
npm install
npm start
```
(Proxy to http://localhost:5000 is pre-configured.)

## Test CSVs
See `/samples` for two CSVs.
