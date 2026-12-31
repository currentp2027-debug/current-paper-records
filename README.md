# Current Paper Record

A simple, mobile- and desktop-friendly web application to store, search, filter, update, and export police station case records. Built with plain HTML, CSS, and JavaScript (no build step), using **Sign in with Google** (Google Identity Services) and calling the **Google Drive & Google Sheets APIs** directly from the browser. Hostable for free on GitHub Pages.

---

## Features

- **Sign in with Google** using only the `https://www.googleapis.com/auth/drive.file` scope
- **Automatic `"Current Paper Records"` Spreadsheet**:
  - Created automatically in your Google Drive on first login (`Cases` and `History` tabs)
  - Found and reused automatically on later logins
- **Auto-generated `SDO`** and **`DD-MM-YYYY` date formatting**
- **Unique `Reference No` (Reference Type + Reference Number) per Police Station** (case- and whitespace-insensitive)
- **Add Case Form** with validation and `"Saved"` confirmation only after Google confirms the write
- **Paginated Table** (desktop table + responsive mobile cards)
- **Edit Any Record** & update **Case Status** (`Pending` / `Closed`) and **Closed Date**
- **Search by Reference Type / Number** showing full details for all matching records across stations
- **Filter by Police Station**, **Case Status**, and **From / To Date** (`Case Date` or `Closed Date`)
- **Automatic Change History** logging who changed what and when
- **No Delete** (records cannot be deleted from the app)
- **Excel Export (`.xlsx`)** for all or filtered records via SheetJS
- **XSS-Safe Rendering** (all record text rendered safely via `textContent`)

---

## Files in This Project

- `index.html` — Google Sign-In view, main dashboard, Edit & History modals
- `styles.css` — Responsive styling for mobile and desktop
- `app.js` — Google Identity Services OAuth flow, Drive lookup/create, Sheets API CRUD + History, filters, search, and `.xlsx` export
- `config.js` — Holds your Google OAuth 2.0 Web Client ID (`GOOGLE_CLIENT_ID`)
- `config.example.js` — Template for `config.js`

---

## Step 1: Google Cloud Setup (5 Minutes)

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and sign in.
2. Click the project selector at the top and create a **New Project** (e.g., `Police Case Records`).
3. **Enable APIs**:
   - Open **APIs & Services** → **Library**.
   - Search for and enable **Google Sheets API**.
   - Search for and enable **Google Drive API**.
4. **Configure OAuth Consent Screen**:
   - Go to **APIs & Services** → **OAuth consent screen** (or **Google Auth platform** → **Branding / Audience**).
   - Choose **External** (or Internal if using Google Workspace), fill in the app name (`Current Paper Record`) and your email.
   - Under **Scopes**, add `https://www.googleapis.com/auth/drive.file`.
   - Under **Audience / Publishing status**, click **Publish App** (set to **In production**) so any user can sign up/sign in with their existing Google account (or add specific emails under **Test users** if keeping it in Testing mode).
5. **Create OAuth 2.0 Client ID**:
   - Go to **APIs & Services** → **Credentials** → **Create Credentials** → **OAuth client ID**.
   - Application type: **Web application**.
   - Under **Authorized JavaScript origins**, add:
     - Your GitHub Pages origin, e.g. `https://<your-username>.github.io`
     - (Optional for local testing) `http://localhost:8765`
   - Click **Create** and copy your **Client ID** (ends with `.apps.googleusercontent.com`).

> **Note**: Never put a Client Secret in frontend code — browser-based Google Identity Services uses only the public **Client ID**.

---

## Step 2: Add Your Client ID to `config.js`

1. Open `config.js`.
2. Replace `[CLIENT ID]` with your OAuth 2.0 Client ID:
   ```js
   window.APP_CONFIG = {
     GOOGLE_CLIENT_ID: "1234567890-abcdefg.apps.googleusercontent.com"
   };
   ```
3. Save `config.js`.

---

## Step 3: Deploy Free on GitHub Pages

1. Create a repository on [github.com](https://github.com) and upload `index.html`, `styles.css`, `app.js`, and `config.js`.
2. Go to **Settings** → **Pages**.
3. Under **Build and deployment**, select **Deploy from a branch** → `main` → `/ (root)` and click **Save**.
4. Open your live site (`https://<your-username>.github.io/<repo-name>/`) and click **Sign in with Google**.

---

## Weekly Backup Guide

### Option A: One-Click Excel Backup from the App
1. Sign in to the web app.
2. Click **Export All (.xlsx)** at the top of the table.
3. Save the downloaded `.xlsx` file to a safe folder or external drive.

### Option B: Google Sheet Copy in Google Drive
1. Open **Current Paper Records** in [Google Drive](https://drive.google.com).
2. Click **File** → **Make a copy** (include the date in the name, e.g., `Current Paper Records Backup 2026-12-31`).
3. Or click **File** → **Download** → **Microsoft Excel (.xlsx)** to save both the `Cases` and `History` tabs together.
