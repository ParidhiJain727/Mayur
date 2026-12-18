# Putting Mayur live for the shop

Mayur runs on **one always-on computer in the shop**. Phones and tablets open it
from anywhere through a secure web address. Nothing is rented in the cloud, and
the data stays on that computer (plus its backups).

```
phones / tablets  --https-->  Cloudflare tunnel  -->  shop computer
                                                      |- Mayur (the app, port 3000)
                                                      '- PostgreSQL (the data)
```

Commands below are for **PowerShell**. Replace `C:\Mayur` if you put the project elsewhere.

---

## Part A: set up the shop computer (one time)

**1. Choose the computer.** Windows 10 or 11, switched on all day, on the shop's internet.
A small power backup (UPS) is worth it: a power cut mid-write is the main risk to the data.
Stop it from sleeping:

```powershell
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
```

**2. Install two programs.**
- **Node.js** (LTS version 20 or newer) from nodejs.org.
- **PostgreSQL 16** from postgresql.org, the normal Windows installer. It installs as a Windows
  service, so it starts by itself at boot. Write down the `postgres` password you choose.

**3. Copy the project** to `C:\Mayur` (copy the folder, or `git clone` your Mayur repo).

**4. Create the database.** Pick a strong password for `<DB-PASSWORD>`:

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres -c "CREATE ROLE mayur LOGIN PASSWORD '<DB-PASSWORD>';" -c "CREATE DATABASE crm_mayur OWNER mayur;"
```

**5. Create the settings file.** In `C:\Mayur`, copy `.env.example` to `.env` and fill it in:

```powershell
Copy-Item .env.example .env
notepad .env
```

Set at least these (use long, different, hard-to-guess passwords, not the examples):

| Setting | What to put |
|---|---|
| `DATABASE_URL` | `postgresql://mayur:<DB-PASSWORD>@127.0.0.1:5432/crm_mayur?schema=public` (the normal Postgres port is **5432**) |
| `AUTH_SECRET` | a random string: run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and paste the result |
| `ADMIN_PASSWORD` | the owner's password |
| `STAFF_PASSWORD` | the employees' password |
| `STOCK_PASSWORD`, `VYAPARI_PASSWORD`, `GOLD_PASSWORD` | one each, **do not leave the defaults** |
| `BACKUP_DIR` | a folder that is **not** only on this computer: a OneDrive or Google Drive synced folder, or a second drive |
| `BACKUP_INTERVAL_HOURS` | `6` is a good choice (default is 24) |

**Set the passwords in `.env` before the first step below.** The seed only sets a password when it
first creates a login. Changing `.env` later does nothing; to change one afterwards use
`npm run db:set-password -- <username>`.

**6. Install, create the tables, create the logins:**

```powershell
cd C:\Mayur
npm install
npx prisma db push
npm run db:seed
npm run build
```

Use `db push`, not `migrate`: the project's migration history cannot build a blank database.

**7. Make it start by itself.** In an **Administrator** PowerShell:

```powershell
cd C:\Mayur
.\deploy\windows\install-autostart.ps1
Start-ScheduledTask -TaskName "Mayur CRM"
```

It now starts at every boot and restarts itself within seconds if it stops.
Its log is `C:\Mayur\logs\mayur.log`.

**8. Check it.** On that computer open http://localhost:3000 and sign in as the owner.

---

## Part B: reach it from anywhere (Cloudflare Tunnel)

Phones need a secure `https://` address. This is also required for the camera, and for the app's
sign-in cookie, which is marked secure. The tunnel makes the address **without opening anything on
your router**.

1. **Buy a domain** (about ₹800 to 1,000 a year), for example `yourshopname.in`.
2. Make a free account at cloudflare.com and **add the domain** to it. Cloudflare shows two name
   servers; enter those at the place where you bought the domain.
3. Install **cloudflared** (Cloudflare's Windows installer), then in PowerShell:

```powershell
cloudflared tunnel login
cloudflared tunnel create mayur
cloudflared tunnel route dns mayur crm.yourshopname.in
```

4. Create `config.yml` in `C:\Users\<you>\.cloudflared\` (use the tunnel ID that `create` printed):

```yaml
tunnel: <TUNNEL-ID>
credentials-file: C:\Users\<you>\.cloudflared\<TUNNEL-ID>.json
ingress:
  - hostname: crm.yourshopname.in
    service: http://localhost:3000
  - service: http_status:404
```

5. Run it as a service so it survives reboots (Administrator PowerShell):

```powershell
cloudflared service install
```

If the service cannot find its settings, copy `config.yml` and the `.json` credentials file into
`C:\Windows\System32\config\systemprofile\.cloudflared\` and edit the `credentials-file` path to match.

6. **Strongly recommended: add a login gate in front.** In the Cloudflare dashboard, open
   Zero Trust, then Access, then add an application for `crm.yourshopname.in` that allows only your
   and your employees' email addresses (one-time code by email). It is free for up to 50 people.
   With it, a stranger cannot even reach the sign-in page.

7. On each phone: open `https://crm.yourshopname.in`, sign in, then browser menu → **Add to Home Screen**.

---

## Part C: before the shop depends on it

- [ ] Sign in as **owner** and as **employee** on a real phone, away from the shop Wi-Fi.
- [ ] On the phone, take a **purchase proof** (camera and signature) and check it appears on the
      owner's Purchase proofs page.
- [ ] Look in the `BACKUP_DIR` folder: backup files should appear (a `.json` and an `.html`).
- [ ] **Practise a restore** on a spare database before you ever need one (see below).
- [ ] Restart the computer and confirm the app comes back by itself.
- [ ] Run it **alongside the paper register for the first two weeks.**

### Known limits of this version

- **A wrong amount cannot be corrected.** There is no edit or delete for loans or payments yet.
  Check before you save.
- **It does not record which employee typed a loan or payment.** (Purchase proofs do record this.)
- The sign-in lockout blocks an address for 15 minutes after 8 wrong passwords.

---

## Everyday care

**Change a password** (hidden prompt; nothing is shown as you type):

```powershell
cd C:\Mayur
npm run db:set-password -- staff
```

**Restore from a backup** (this REPLACES all current data, so stop the app first):

```powershell
Stop-ScheduledTask -TaskName "Mayur CRM"
npm run db:restore -- "C:\path\to\auto-backup-2026-12-18_20-39-30.json"          # look first
npm run db:restore -- "C:\path\to\auto-backup-2026-12-18_20-39-30.json" --force   # then restore
Start-ScheduledTask -TaskName "Mayur CRM"
```

**Install an update** (new code from your repo):

```powershell
Stop-ScheduledTask -TaskName "Mayur CRM"
cd C:\Mayur
git pull
npm install
npx prisma db push
Remove-Item .next -Recurse -Force
Start-ScheduledTask -TaskName "Mayur CRM"      # rebuilds on start, takes a few minutes
```

Backups contain customer ID photos and signatures. Keep the backup folder private.
