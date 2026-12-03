# Local setup guide

Run the whole project on your own computer, create **new** Cloudinary and Gmail keys, and test
each one before you deploy. Commands are for macOS (Linux is the same; Windows notes are inline).

```
urban-services/
  Urban_Service/            the API     (http://localhost:4000/api)
  Urban_Service_Frontend/   the web app (http://localhost:3000)
```

---

## 1. Install the tools (once)

| Tool    | Version                          | Check with      | Get it                                    |
| ------- | -------------------------------- | --------------- | ----------------------------------------- |
| Node.js | 20 or newer (22 LTS recommended) | `node -v`       | https://nodejs.org (LTS installer)        |
| Git     | any                              | `git --version` | https://git-scm.com                       |
| MongoDB | 7 or 8                           | see below       | local install **or** a free Atlas cluster |

> **Older Mac (macOS 11 Big Sur or earlier)?** Everything works, with two notes:
>
> - The web app pins `esbuild` to 0.25.12 in `package.json` (`overrides`), the newest version
>   that runs on macOS 11. Newer versions need macOS 12 and fail `npm install` with
>   `Symbol not found: _SecTrustCopyCertificateChain`. Keep that override until you upgrade macOS.
> - Homebrew no longer supports macOS 11, so use **Option B (Atlas)** for MongoDB.

### MongoDB: pick one

**Option A: local (works offline).** On a Mac with Homebrew:

```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

Or with Docker, on any system:

```bash
docker run -d --name urban-mongo -p 27017:27017 mongo:8
```

Keep the default in `.env`: `MONGODB_URI=mongodb://127.0.0.1:27017/urban_services`

**Option B: MongoDB Atlas (free, and you need it for Render later anyway).**

1. Sign up at https://www.mongodb.com/cloud/atlas and create a free **M0** cluster.
2. **Database Access** → Add New Database User → username and a generated password (save it).
3. **Network Access** → Add IP Address → "Allow access from anywhere" (`0.0.0.0/0`).
   Render's free servers change IP, so this is needed for deployment too.
4. **Connect** → Drivers → copy the string, put your password in, and add a database name
   before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/urban_services?retryWrites=true&w=majority`
5. Put it in `MONGODB_URI`. If the password has `@ : / ? #`, URL-encode it or pick a simpler one.

---

## 2. Run the API

```bash
cd Urban_Service
npm install
```

The download already contains a `.env` with a generated `JWT_SECRET`. If you clone from GitHub
instead, create it:

```bash
cp .env.example .env          # Windows: copy .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
# paste the output as JWT_SECRET=... in .env
```

Check the services, add sample data, start:

```bash
npm run check:services        # MongoDB should say OK; Cloudinary and Email say SKIPPED for now
npm run seed:demo             # catalog + admin + demo customer/provider with bookings
npm run dev                   # restarts when you change code
```

Open http://localhost:4000/api/health. You should see `"message":"OK"` and the database as `connected`.

## 3. Run the web app

In a second terminal:

```bash
cd Urban_Service_Frontend
npm install
npm run dev                   # opens on http://localhost:3000
```

`.env` holds `VITE_API_URL=http://localhost:4000/api` (copy `.env.example` if it is missing).

| Log in as | Email                       | Password                                                          |
| --------- | --------------------------- | ----------------------------------------------------------------- |
| Customer  | `customer@demo.local`       | `Demo@12345`                                                      |
| Provider  | `provider@demo.local`       | `Demo@12345`                                                      |
| Admin     | `admin@urbanservices.local` | `SEED_ADMIN_PASSWORD` from `.env` (`Admin@12345` in the download) |

At this point everything works except photo uploads (they need Cloudinary) and real emails
(they are printed in the API terminal instead). That is normal.

---

## 4. Create new Cloudinary keys

Cloudinary stores the service photos that providers upload.

### Get the keys

1. Sign in at https://cloudinary.com (or sign up for the free plan).
2. Your **Cloud name** is shown on the dashboard (also under Settings → Product environment).
3. Open **Settings** (gear icon) → **API Keys**.
4. Click **Generate New API Key**. Copy the **API Key** and click the eye icon to reveal and
   copy the **API Secret**.
5. Revoke the old exposed key: on the same page, open the menu next to the old key and
   deactivate or delete it. (If it is the only key, create the new one first.)

### Put them in `Urban_Service/.env`

```bash
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=the-secret-you-copied
CLOUDINARY_FOLDER=urban-services
```

### Test them

```bash
npm run check:services
# [OK     ] Cloudinary: cloud "your-cloud-name": upload and delete both work
```

Then in the app: restart `npm run dev`, log in as the provider → **My services** → **New service**
→ add a photo → save. The photo appears on the card, and in Cloudinary's **Media Library**
inside the `urban-services` folder.

---

## 5. Create a new Gmail App Password

The API sends a welcome email on signup and a 6-digit code for "Forgot password". Gmail needs an
**App Password**: a separate 16-character password only for this app. Your normal Gmail password
does not work for this, and should never go in `.env`.

Tip: use a separate Gmail account for the project, not your personal one.

### Get the password

1. Go to https://myaccount.google.com/security and turn on **2-Step Verification**.
   App Passwords only exist when it is on.
2. Open https://myaccount.google.com/apppasswords
   (or search "App passwords" in the search bar at the top of your Google Account).
3. Type a name such as `Urban Services` → **Create**.
4. Google shows a 16-character password once, like `abcd efgh ijkl mnop`. Copy it **without the
   spaces**.
5. Revoke the old exposed one: on the same page, delete the old app password.

If the App passwords page says the setting is not available: 2-Step Verification is off, the
account uses Advanced Protection, or it is a work or school account whose admin blocks it.

### Put it in `Urban_Service/.env`

```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=yourproject@gmail.com
SMTP_PASS=abcdefghijklmnop
MAIL_FROM="Urban Services <yourproject@gmail.com>"
```

Use the same Gmail address in `SMTP_USER` and `MAIL_FROM` (Gmail replaces any other "from"
address with yours anyway).

### Test it

```bash
npm run check:services                                  # logs in only
npm run check:services -- --send your-personal@gmail.com  # also sends a test email
```

Then in the app: restart `npm run dev` and

- **Sign up** a new account with a real address → a welcome email arrives.
- **Log in → Forgot password** → the 6-digit code arrives by email → reset the password.

Check the spam folder the first time. Free Gmail sends up to about 500 emails a day, which is far
more than this project needs.

---

## 6. Emails on Render: Brevo

Render's **free** plan blocks the usual email ports (25, 465 and 587), so Gmail cannot send from
there: emails time out and never arrive. Brevo (free: 300 emails a day) accepts port **2525**,
which Render does not block. The code stays the same; only the `SMTP_*` settings change.

You can keep using Gmail on your own computer, and use Brevo on Render. Or use Brevo in both.

### Create the account and verify a sender

1. Sign up at https://www.brevo.com (free plan). Fill in the profile it asks for.
2. Go to **Senders, domains & dedicated IPs → Senders → Add a sender**. Use the Gmail address
   you want emails to come from, and click the link Brevo emails to it.

### Get the SMTP login and key

1. Open **SMTP & API** (top-right menu → **SMTP & API**, or
   https://app.brevo.com/settings/keys/smtp) → the **SMTP** tab.
2. Copy the **Login**. It looks like `9a1b2c001@smtp-brevo.com`; it is not your account email.
3. Click **Generate a new SMTP key**, name it `Urban Services`, and copy the key. It is shown once.
   Use the **SMTP key**, not an API key: the API key does not work as a password.

If the page says SMTP is not active yet, new accounts are sometimes reviewed first. Brevo emails
you when it is ready (usually within a day), or you can ask their support to activate it.

### Test it on your computer

In `Urban_Service/.env`:

```bash
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=2525
SMTP_SECURE=false
SMTP_USER=9a1b2c001@smtp-brevo.com
SMTP_PASS=your-brevo-smtp-key
MAIL_FROM="Urban Services <the-sender-you-verified@gmail.com>"
```

```bash
npm run check:services -- --send your-personal@gmail.com
npm run email:preview -- --send your-personal@gmail.com     # the three designed emails
```

### Put it on Render

`render.yaml` already sets `SMTP_HOST`, `SMTP_PORT=2525` and `SMTP_SECURE=false`. In the
service's **Environment** tab, set `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` to the same values,
then **Save, rebuild and deploy**. Sign up with a real address on the live site to test.

Emails sent "from" a Gmail address through another service can land in **spam** at first. Mark
the first one as "Not spam"; using your own domain in Brevo later fixes this for good.

---

## 7. When something fails

| You see                                                  | Fix                                                                                             |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `Invalid environment configuration`                      | A value in `.env` is wrong; the message names it. `JWT_SECRET` needs 32+ characters             |
| MongoDB `ECONNREFUSED 127.0.0.1:27017`                   | MongoDB is not running: `brew services start mongodb-community`                                 |
| MongoDB `bad auth` / timeout (Atlas)                     | Wrong user or password in the URI, or your IP is not in Network Access                          |
| Cloudinary `Invalid api_key` / `401`                     | Key and secret are not a pair, or the key was deactivated                                       |
| Email `EAUTH` / `535 Username and Password not accepted` | Use the App Password (no spaces), with 2-Step Verification on                                   |
| Email `ETIMEDOUT`                                        | Your network blocks port 465: use `SMTP_PORT=587` and `SMTP_SECURE=false` (Brevo: 2525)         |
| Email works locally but not on Render                    | Render's free plan blocks Gmail's ports: use Brevo (section 6)                                  |
| Web app: "Cannot reach the server"                       | The API is not running, or `VITE_API_URL` is wrong (restart `npm run dev` after editing `.env`) |
| Browser console: CORS error                              | `CORS_ORIGINS` in the API's `.env` must include `http://localhost:3000`                         |
| Port 3000 or 4000 already in use                         | Stop the other process, or change `PORT` (API) / `server.port` in `vite.config.js`              |

---

## 8. Keep the keys safe

- `.env` is in `.gitignore` in both projects. Run `git status` before every commit and make sure
  `.env` is not listed.
- Only `.env.example` (with empty values) goes to GitHub.
- On Render and Vercel, the same values go into each platform's **Environment** settings.
- If a key ever ends up in Git, a chat or a screenshot: revoke it and create a new one. Deleting
  the commit is not enough, because the history and any copies keep it.
