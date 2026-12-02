# Clothing shop (Node + SQLite)

Run locally: `npm install` then `npm start` -> http://localhost:3000

## Deploy on Railway
1. Push this folder to a GitHub repo (node_modules and clothing.db are ignored).
2. Railway -> New Project -> Deploy from GitHub repo.
3. Service -> Volumes -> add a Volume, mount path: /data
4. Service -> Variables:
   DB_PATH=/data/clothing.db
   ADMIN_EMAIL=your@email.com
   ADMIN_PASSWORD=a-strong-password
5. Settings -> Networking -> Generate Domain. Open the link.
The admin account is created on first start using those variables.
