# TPI-only version: setup (about 10 minutes)

The whole app now runs inside your Google Apps Script. Employees open your script's link, sign in with their TPI Google account, and file reports. Nothing is public.

## 1. Update the script project you already made

1. Open your project at **script.google.com**.
2. In **Code.gs**, delete everything and paste in all of `tpi-only/Code.gs`.
3. Edit **RECIPIENTS** at the top with the addresses that should get every report.
4. Click the **+** next to *Files* and choose **HTML**. Name it exactly **Index** (Google adds `.html` itself). Delete its sample content and paste in all of `tpi-only/Index.html`.
5. Click **Save**. Pick **testSend** in the function dropdown and click **Run**. Approve permissions if asked, then check that the test email arrived.

## 2. Redeploy

1. **Deploy > Manage deployments**, then click the **pencil** on your existing deployment.
2. *Version*: **New version**. *Execute as*: **Me**. *Who has access*: **Anyone within TPI**.
3. Click **Deploy**. The link stays the same:
   `https://script.google.com/a/macros/tpiengineering.com/s/AKfycbwofSQ7CJm2k9EOZBAIE4N4GKBhtiHPYZOjWVhg69TjP6-EuWgLdjMRx1Gvx7uMcQg/exec`

## 3. Give employees the link

They open it in Safari (iPhone) or Chrome (Android), sign in with their TPI Google account the first time, then add it to the home screen:

- **iPhone**: Share > **Add to Home Screen**.
- **Android**: ⋮ menu > **Add to Home screen**.

## Good to know

- **Voice**: Google runs script pages inside a protected frame, and some phones won't allow the microphone there. If that happens, the app tells the employee to tap the description box and use the **microphone key on the keyboard** to dictate. That still gives a transcript, but no audio file is attached.
- **Reply-to**: each email's reply-to is set to the employee who reported it, so recipients can just hit Reply.
- **Email limit**: Google Workspace accounts can email about 1,500 recipients a day.
- **Changing recipients**: edit RECIPIENTS, save, then redeploy as a **New version** (step 2).
