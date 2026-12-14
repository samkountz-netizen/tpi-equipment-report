# Report Broken Equipment: setup guide

The app has two parts:

1. **The phone app** (`app/` folder). It's a web app that employees open from a link and add to their home screen. It works on iPhone and Android with no app store. It takes the photo, records and transcribes the description, and builds the PDF.
2. **The email sender** (`email-sender/Code.gs`). It's a small free Google Apps Script that receives each report and emails the PDF (plus the voice recording) to your recipient list. Emails come from the Google account that sets it up.

Setup takes about 15 minutes.

---

## Step 1: Set up the email sender (Google Apps Script)

1. Go to **script.google.com** and sign in with the Google account the reports should come from (ideally a shared company account, not a personal one).
2. Click **New project**. Delete the sample code and paste in all of `email-sender/Code.gs`.
3. Edit the **SETTINGS** at the top:
   - `RECIPIENTS`: the email addresses that should get every report.
   - `APP_KEY`: already filled in to match the app. Leave it as is.
   - `ATTACH_AUDIO`: `true` to include the voice recording, `false` for PDF only.
   - `LOG_SHEET_ID` (optional): the ID of a Google Sheet if you also want a running log of every report.
4. Click **Save**. Then pick `testSend` in the function dropdown and click **Run**. Google asks you to approve permissions (click *Advanced* and then *Go to project* if it warns you). Check that the test email arrived.
5. Click **Deploy > New deployment**. Click the gear and choose **Web app**. Set:
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
6. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

> To change recipients later, edit `RECIPIENTS`, save, then go to **Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy**. The URL stays the same, so phones need no update.

## Step 2: Connect the app to the email sender

Open `app/config.js` and set:

- `SCRIPT_URL`: the Web app URL from step 1.
- `APP_KEY`: the same phrase you used in `Code.gs`.
- `COMPANY_NAME`: shown on the PDF header.

## Step 3: Put the app online

Phones only allow camera and microphone use on a secure (https) website, so the `app/` folder must be hosted. Any static web host works. The easiest free options:

- **GitHub Pages**: upload the `app/` folder's files to a GitHub repository and turn on Pages in its settings.
- **Netlify** (netlify.com, "Deploy manually"): drag the `app/` folder onto the page.
- **Your company website**: give the `app/` folder to whoever runs it and ask them to put it at a URL such as `yourcompany.com/report`.

## Step 4: Give it to employees

Send employees the link. On the phone:

- **iPhone (Safari)**: open the link, tap **Share**, then **Add to Home Screen**.
- **Android (Chrome)**: open the link, tap the **⋮** menu, then **Add to Home screen** or **Install app**.

The first time someone records, the phone asks for microphone permission. They should tap **Allow**.

---

## Good to know

- **Transcription** uses the phone's built-in speech recognition, live, while the voice is recorded. It works well in Chrome on Android and Safari on iPhone. If a phone can't transcribe, the app says so and the employee can type or use the microphone key on their keyboard. The audio recording is still attached to the email either way, so nothing is lost.
- **Item ID** is typed by the employee from the tag, and the photo of the tag is in the PDF so it can be double-checked.
- **Email limits**: a free Gmail account can send to about 100 recipients a day (each recipient on each report counts). A Google Workspace account allows about 1,500. With 3 recipients, a free account handles about 33 reports a day.
- **No signal?** If sending fails, the employee can tap **Save PDF to phone instead** and share it later.
- **Updating the app**: after changing any file in `app/`, change `VERSION` in `sw.js` (for example `v1` to `v2`) so phones pick up the new version.
