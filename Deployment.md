# HCL Domino Login Tracking + Login Activity: Deployment Guide

> **Version:** 4.2.2 | **Last Updated:** 2026-12-18 | **Targets:** HCL Domino 12.0.1+ / 14.x, HCL Verse on-premises 3.2.x (developed against 3.2.7)
> Written to documented HCL behaviour; **not yet executed on a server**. Items marked *(verify)* are menu labels or behaviour to confirm on your version. Do everything on a test server first.

## What you get

- Every successful web sign-in is recorded on the server: time, IP address, browser, device, sign-out time and time spent.
- Users open **More > Login Activity** in HCL Verse and see their last 5 sign-ins. They can press **This wasn't me** to report one.
- A branded login page (your logo, works without internet access).
- Everything is stored in **`domcfg.nsf`**, the database that already holds your Domino login settings. No new database is needed.

## How this guide is organised

| Part | What it is | Do you need it? |
|---|---|---|
| **Part 1. Install** | Steps 1 to 15, in order. One path, no choices. | **Yes. Do every step.** |
| **Part 2. Additional capabilities** | Optional extras and alternatives (your own login form, the automatic installer, SSO buttons, proxy, ...) | Only if you want that extra |
| **Part 3. Reference** | How it works, all settings, full test plan, troubleshooting, upgrade, uninstall | When you need to look something up |

## Words used in this guide

| Word | Meaning |
|---|---|
| **Notes client** | HCL Notes, the desktop program |
| **Designer** | HCL Domino Designer (installed with the Notes client) |
| **Domino Administrator** | the Domino admin program (installed with the Notes client) |
| **Server console** | the Domino server console window, or *Server > Console* in Domino Administrator |
| **`<SERVER>`** | the host name users type in the browser, for example `mail.example.com` |
| **`<SERVER_NAME>`** | the Domino server's name, for example `Mail01/Example` |
| **Signing ID** | the Notes ID that signs the new agents (Step 0) |
| **`<REPO_FOLDER>`** | the folder on your PC that holds the files of this package |

Replace every `<...>` with your own value. Never write passwords into any file of this package.

---

# Part 1. Install

## Step 0. Before you start (checklist)

Tick every line. If one is missing, sort it out first.

| ✓ | You need | How to check / get it |
|---|---|---|
| ☐ | Domino 12.0.1 or later, HTTP task running | Server console: `show server` lists the version; `show tasks` lists `HTTP Server` |
| ☐ | **Session authentication** switched on (a login *page*, not the browser pop-up) | Step 0.1 below |
| ☐ | `domcfg.nsf` exists on the server | Step 0.2 below |
| ☐ | A Windows or Mac PC with Notes client, Designer and Domino Administrator | Start Designer once to confirm it opens |
| ☐ | Your own ID has **Manager** access to `domcfg.nsf` | Notes client > open `domcfg.nsf` > **File > Application > Access Control**: find your name or a group you are in |
| ☐ | A **signing ID**: a Notes ID that is a member of the group **`LocalDomainAdmins`**, with its ID file and password on your PC | Domino Administrator > *People & Groups* > *Groups* > open `LocalDomainAdmins`: the ID's name is listed. For production use a separate service ID (ask the person who registers IDs: *People & Groups > Register*). For a test server your own admin ID can be used if it is in `LocalDomainAdmins` |
| ☐ | HCL Verse installed (for the Login Activity window) | Open `https://<SERVER>/verse` and sign in |
| ☐ | About 2 hours | |

**Write down your values** (you will type them later):

| Value | Example | Your value |
|---|---|---|
| `<SERVER>` (browser host name) | `mail.example.com` | |
| `<SERVER_NAME>` (Domino server name) | `Mail01/Example` | |
| Signing ID full name | `LoginAudit Signer/Example` | |
| `<REPO_FOLDER>` | `C:\LoginTracking` | |
| Where users should land after sign-in | `/verse` | |
| Your company name | `Example Ltd` | |

### Step 0.1 Check that session authentication is on

1. Domino Administrator > **Configuration** tab > **Server > All Server Documents** > double-click `<SERVER_NAME>`.
2. **Basics** tab: look at *Load Internet configurations from Server\Internet Sites documents*.
   - **Disabled** → go to the **Internet Protocols** tab > **Domino Web Engine** tab > *Session authentication*.
   - **Enabled** → close the Server document. Go to **Configuration > Web > Internet Sites**, open the **Web Site** document for `<SERVER>` > **Domino Web Engine** tab > *Session authentication*.
3. *Session authentication* must say **Single Server** or **Multiple Servers (SSO)**. If it says *Disabled*, ask your Domino administrator before you change it (it changes how every user signs in to the web).
4. On the same tab note *Idle session timeout* (minutes). You need it in Step 5. *(verify the field names on your version)*

### Step 0.2 Check that `domcfg.nsf` exists

1. Notes client > **File > Open > HCL Notes Application** (Ctrl+O) > *Look in*: `<SERVER_NAME>` > type `domcfg.nsf` > **Open**.
2. It opens (title is usually *Domino Web Server Configuration*) → continue.
3. *"File does not exist"* → create it: **File > Application > New** > *Server* `<SERVER_NAME>`, *Title* `Domino Web Server Configuration`, *File name* `domcfg.nsf`, template server `<SERVER_NAME>`, tick *Show advanced templates*, select **Domino Web Server Configuration** (`domcfg5.ntf`) > **OK**.

---

## Step 1. Put the package files on your PC

1. Copy the whole package folder to your PC, for example `C:\LoginTracking`. This is `<REPO_FOLDER>`.
2. Check that these files exist. You will use them in the next steps:

| File | Used in |
|---|---|
| `nsf\ScriptLibraries\LoginAuditLib.lss` | Step 5 |
| `nsf\Agents\LoginLanding.lss`, `LogoutLanding.lss`, `GetLoginHistory.lss`, `Heartbeat.lss`, `NotMe.lss`, `PurgeLoginAudit.lss` | Step 6 |
| `nsf\WebContent\LoginActivityViewer.html` | Step 11 |
| `domcfg\DominoEmbeddedForm.html` | Step 12 |
| `verse\applications.json` | Step 13 |

Open `.lss`, `.html` and `.json` files with a plain text editor (Notepad, Notepad++, VS Code, TextEdit in plain-text mode). Do not use Word.

---

## Step 2. Back up `domcfg.nsf`

1. Notes client > open `domcfg.nsf` on `<SERVER_NAME>` (Step 0.2).
2. **File > Application > New Copy**.
3. *Server*: **Local**. *File name*: `domcfg_backup.nsf`. Select **Application design and documents**, tick **Access Control List** > **OK**.
4. Keep this copy until the system is live. To undo everything later: Part 3, *Uninstall*.

---

## Step 3. Give the signing ID access to `domcfg.nsf`

1. Notes client > open `domcfg.nsf` on `<SERVER_NAME>` > **File > Application > Access Control**.
2. Click **Add** > type the signing ID's full name > **OK**. Set:
   - *User type*: **Person**
   - *Access*: **Editor**
   - tick **Create documents** and **Delete documents**
3. Find **`LocalDomainAdmins`** in the list.
   - Listed with Editor, Designer or Manager → leave it.
   - Not listed → **Add** `LocalDomainAdmins`, *User type* **Person group**, *Access* **Editor**.
4. Click **-Default-**: *Access* must be **Reader** or higher. Click **Anonymous**: *Access* must be **Reader** or higher. If either is lower, raise it to **Reader** (the login page must load before anyone has signed in; the recorded sign-ins stay private because each one is protected by its own reader list).
5. **OK**.

---

## Step 4. Allow the signing ID to run agents on the server

1. Domino Administrator > **Configuration** tab > **Server > All Server Documents** > double-click `<SERVER_NAME>` > **Edit Server**.
2. **Security** tab > section *Programmability Restrictions*.
3. Field **Sign or run restricted LotusScript/Java agents**: add the signing ID's full name (keep what is already there, separate with a comma).
4. **Save & Close**.

The server reads this change within a few minutes. You restart HTTP in Step 9.

---

## Step 5. Create the script library `LoginAuditLib`

1. Start **Designer**. **File > Open > HCL Notes Application** > *Look in* `<SERVER_NAME>` > `domcfg.nsf` > **Open**. The database appears in the *Applications* list on the left.
2. Expand `domcfg.nsf` > **Code** > **Script Libraries**. Click **New LotusScript Library**.
3. Open `<REPO_FOLDER>\nsf\ScriptLibraries\LoginAuditLib.lss` in a text editor. Press **Ctrl+A**, **Ctrl+C**.
4. In Designer click into the empty script area and press **Ctrl+V**.
   - Designer places the lines into *(Options)*, *(Declarations)* and one entry per `Sub` / `Function` by itself. Check: the *Objects* list on the left of the script area shows `(Options)`, `(Declarations)` and several names such as `GetCaller` and `SafeNext`.
   - If instead everything stays in one entry and red errors appear: delete it, and paste the parts one by one as shown in Part 3, *R7 Pasting a .lss file by parts*.
5. Change these lines near the top (in *(Declarations)*). Keep the quotes:

| Line | Change to |
|---|---|
| `Const DEFAULT_NEXT = "/verse"` | where users land after sign-in (normally keep `/verse`) |
| `Const SESSION_IDLE_MIN = 30` | the *Idle session timeout* you noted in Step 0.1 |
| `Const RETENTION_DAYS = 365` | how many days sign-ins are kept (ask your privacy owner; 180 or 365) |

   Leave every other line as it is. (All settings: Part 3, *R2 Settings*.)
6. **File > Save** (Ctrl+S). Name: **`LoginAuditLib`** (exactly). Click **OK**.
7. Check: the *Problems* tab at the bottom shows **no errors** for `LoginAuditLib`.

---

## Step 6. Create the 6 agents

You create 6 agents. Each one is done the same way. The names must be **exactly** as written (the login page and HCL Verse call them by name).

| # | Agent name | File |
|---|---|---|
| 1 | `LoginLanding` | `nsf\Agents\LoginLanding.lss` |
| 2 | `LogoutLanding` | `nsf\Agents\LogoutLanding.lss` |
| 3 | `GetLoginHistory` | `nsf\Agents\GetLoginHistory.lss` |
| 4 | `Heartbeat` | `nsf\Agents\Heartbeat.lss` |
| 5 | `NotMe` | `nsf\Agents\NotMe.lss` |
| 6 | `PurgeLoginAudit` | `nsf\Agents\PurgeLoginAudit.lss` |

**For each agent in the table:**

1. Designer > `domcfg.nsf` > **Code** > **Agents** > click **New Agent**.
2. In the dialog: *Name* = the agent name from the table, *Type* = **LotusScript** > **OK**.
3. Open the agent's properties: **File > Properties** (or double-click the agent's title bar) and set:
   - **Basics** tab: *Trigger* **On event**, then **Action menu selection**. *Target* **None**.
   - **Security** tab: **Run as web user** must be **unticked**. *Set runtime security level*: **1. Do not allow restricted operations**.
   - Close the properties box. *(verify the tab and field names on your version)*
4. Open the agent's file in a text editor: **Ctrl+A**, **Ctrl+C**.
5. In Designer click into the script area of the agent, select everything that is there (**Ctrl+A**) and paste (**Ctrl+V**). Check: the *Objects* list shows `(Options)`, `(Declarations)` and `Initialize`. If not: Part 3, *R7*.
6. **File > Save**. Check: no errors in the *Problems* tab. An error `Use "LoginAuditLib"` means Step 5 was not saved with exactly that name.

When all 6 are done, the *Agents* list shows the 6 names.

---

## Step 7. Create the 4 views

For **each** view below:

1. Designer > `domcfg.nsf` > **Views** > click **New View**.
2. In the dialog:
   - *View name*: the name in the heading, **including the brackets**, for example `(LoginsByUser)`.
   - *View type*: **Shared**.
   - *Copy style from view*: **-Blank-**.
   - *Selection conditions*: choose **Select by formula**, click into the formula box and paste the **Selection** formula below.
   - Click **Save and Customize**.
3. The view opens with one column titled `#`. Double-click that column header and set it to column 1 of the table:
   - *Title*: the title from the table.
   - At the bottom of the screen (*Programmer's pane*), *Display*: **Formula**, paste the formula from the table.
   - Column properties > *Sorting* tab (second tab): choose **Ascending** or **Descending** if the table says so, otherwise **None**.
4. For each further row of the table: **Create > Append New Column** and repeat step 3.
5. **File > Save**.

### View 1: `(LoginsByUser)` (required, columns 1 and 2 exactly like this)

Selection: `SELECT Form = "LoginEvent"`

| Column | Title | Formula | Sorting |
|---|---|---|---|
| 1 | User | `UserCanonical` | **Ascending** |
| 2 | Login | `LoginTime` | **Descending** |
| 3 | IP | `IP` | None |

### View 2: `(Sessions)`

Selection: `SELECT Form = "LoginEvent"`

| Column | Title | Formula | Sorting |
|---|---|---|---|
| 1 | Signed in | `LoginTime` | **Descending** |
| 2 | User | `UserCommon` | None |
| 3 | Signed out | `EndTime` | None |
| 4 | Minutes | `@If(@IsAvailable(DurationSec); @Round(DurationSec / 60); "")` | None |
| 5 | Ended | `@If(EndReason = ""; "OPEN"; EndReason)` | None |
| 6 | IP | `IP` | None |
| 7 | Browser | `Browser + " / " + OS` | None |

### View 3: `(NotMeReports)`

Selection: `SELECT Form = "LoginEvent" & NotMeFlag = "1"`

| Column | Title | Formula | Sorting |
|---|---|---|---|
| 1 | Status | `ReviewStatus` | None |
| 2 | User | `UserCanonical` | None |
| 3 | Login | `LoginTime` | **Descending** |
| 4 | IP | `IP` | None |

### View 4: `(AuditErrors)`

Selection: `SELECT Form = "AuditError"`

| Column | Title | Formula | Sorting |
|---|---|---|---|
| 1 | When | `ErrWhen` | **Descending** |
| 2 | Agent | `Agent` | None |
| 3 | Error | `ErrNum` | None |
| 4 | Message | `ErrMsg` | None |

---

## Step 8. Schedule the clean-up agent and sign everything with the signing ID

Designer signs every element with the ID you are using when you save it. The new elements must carry the **signing ID's** signature.

1. Notes client: **File > Security > Switch ID** > select the signing ID's file > type its password.
2. Designer > `domcfg.nsf` > **Code** > **Agents** > double-click **`PurgeLoginAudit`** > **File > Properties**, **Basics** tab:
   - *Trigger*: **On schedule**, **Daily**.
   - Click **Schedule...**: *Run at times* **02:00**, *Run on* **`<SERVER_NAME>`** > **OK**.
   - *Target*: **None**.
   - **File > Save**.
3. In the *Agents* list, make sure `PurgeLoginAudit` is **enabled** (tick in the first column; click it to switch it on).
4. Sign the library and the agents:
   - **Code > Script Libraries**: right-click `LoginAuditLib` > **Sign**.
   - **Code > Agents**: click `GetLoginHistory`, hold **Ctrl**, click the other five agents > right-click > **Sign**.
5. Sign the views: **Views**: click `(AuditErrors)`, hold **Ctrl**, click `(LoginsByUser)`, `(NotMeReports)`, `(Sessions)` > right-click > **Sign**.
6. Notes client: **File > Security > Switch ID** > back to **your own** ID.

> From now on: if you change and save any of these elements with your own ID, sign it again with the signing ID (repeat this step).

---

## Step 9. Restart HTTP

Server console:

```
tell http restart
```

Wait until the console shows that the HTTP server has started.

---

## Step 10. Check that the agents work

Open a **private browser window** (Chrome: Ctrl+Shift+N, Edge: Ctrl+Shift+N, Firefox: Ctrl+Shift+P) and open these three addresses one by one:

| Address | Expected answer |
|---|---|
| `https://<SERVER>/domcfg.nsf/LoginLanding?OpenAgent&probe=1` | `{"ok":true,"agent":"LoginLanding"}` |
| `https://<SERVER>/domcfg.nsf/LogoutLanding?OpenAgent&probe=1` | `{"ok":true,"agent":"LogoutLanding"}` |
| `https://<SERVER>/domcfg.nsf/GetLoginHistory?OpenAgent` | `{"ok":false,"reason":"auth","events":[]}` (correct: you are not signed in) |

If you see something else:

| You see | Cause | Fix |
|---|---|---|
| `Error 404 ... Couldn't find design note - LoginLanding` | the agent is not in `domcfg.nsf`, or its name is spelled differently | Step 6: check the agent name and that you opened `domcfg.nsf` on `<SERVER_NAME>` (not a local copy) |
| `Error 500` or "Document is not signed" | not signed by the signing ID, or the signing ID may not run agents | repeat Step 8 and Step 4, then Step 9 |
| "not authorized" / login page | `Anonymous` below Reader | Step 3, point 4 |

**Do not continue until all three answers are correct.**

---

## Step 11. Add the Login Activity page

1. Designer > `domcfg.nsf` > **Resources** > **Files** > click **Import File...** (or **New File Resource** > *Import*) *(verify the button name)*.
2. Select `<REPO_FOLDER>\nsf\WebContent\LoginActivityViewer.html` > **Open**.
3. Open the new file resource's properties: *Name* exactly **`LoginActivityViewer.html`**, *MIME type* **`text/html`**. Save.
4. Check in the private browser window: `https://<SERVER>/domcfg.nsf/LoginActivityViewer.html` shows a page that says you are not signed in. That is correct.

---

## Step 12. Set up the branded login page

### 12a. Enter your company details

1. Make a copy of `<REPO_FOLDER>\domcfg\DominoEmbeddedForm.html` (keep the original). Open the copy in a text editor.
2. Near the top, find the block that starts with `const DominoLoginConfig = {`. Change only these lines (keep the quotes and the comma at the end of each line):

| Find | Change the text between the quotes to |
|---|---|
| `companyName: "Your Company Name",` | your company name |
| `appName: "HCL Verse",` | the name shown in "Log in to ..." (keep `HCL Verse` or use e.g. `Mail`) |
| `footerText: "© 2026 Your Company Name. All rights reserved.",` | your copyright line |
| `forgotPasswordUrl: "#",` | the address of your password-reset page (or keep `"#"` and set `showForgotPassword: false,` on the line above) |
| `defaultNext: "/verse"` (inside `loginAudit`) | where users land after sign-in (same as Step 5) |
| `text: "This system is for the use of authorized users only. ..."` (inside `disclaimer`) | your approved notice text. **Have your legal / compliance owner approve it** |

3. Save the file.

Your logo, a picture on the left, SSO buttons and other extras are optional: Part 2, *D. Login page extras*. Without a logo the company name is shown as text; without a picture a colour gradient is shown.

### 12b. Create the login form in `domcfg.nsf`

1. Designer > `domcfg.nsf` > **Forms** > click **New Form**.
2. **File > Save**. *Name*: **`LoginFormBranded`** > **OK**. (A new name, so that a later design refresh of `domcfg.nsf` never overwrites it.)
3. In your text editor, in the edited copy of `DominoEmbeddedForm.html`: **Ctrl+A**, **Ctrl+C**.
4. In Designer click into the empty form area, **Ctrl+V**.
5. **Edit > Select All** (Ctrl+A), then **Text > Pass-Thru HTML**. The text turns **green** (or grey on a green background).
6. **File > Save**. Close the form.

### 12c. Tell Domino to use this form for sign-in

1. **Notes client** (not Designer) > open `domcfg.nsf` on `<SERVER_NAME>`.
2. On the left select **Sign In Form Mappings**. Click **Add Mapping** (or **Create > Sign In Form Mapping**). *(verify the button name)*
3. Fill in:
   - *Site information*: **All Web Sites / Entire Server** (or only the web site of `<SERVER>`).
   - *Target database*: `domcfg.nsf`
   - *Target form*: `LoginFormBranded`
   *(verify the field labels on your version)*
4. **Save & Close**.
5. If a mapping for the same site already exists, open it and change its *Target form* instead of adding a second one.

### 12d. Restart and check

1. Server console: `tell http restart`
2. New private browser window > open `https://<SERVER>/verse`.
3. Expected: your branded login page appears. Below the **Log In** button it says *"For your security, each successful sign-in is recorded ..."*. (This line appears only when the page has found the `LoginLanding` agent from Step 10.)
4. Sign in with a test user. Expected: HCL Verse opens.

If the old login page still appears: Part 3, *R4 Troubleshooting*, row "Old login page still shown".

---

## Step 13. Add Login Activity to HCL Verse

1. Copy `<REPO_FOLDER>\verse\applications.json` and open the copy in a text editor.
2. Replace `YOUR_DOMINO_SERVER` with `<SERVER>`. The line must read, for example: `"link": "https://mail.example.com/domcfg.nsf/LoginActivityViewer.html",`
3. Save it as `applications.json`.
4. Check on the server whether Verse extensions are already configured. Server console:

   ```
   show config VOP_Extensibility_Applications_Json_FilePath
   ```

   - **Empty** (no value): copy your `applications.json` into the server's Domino data folder (for example `D:\Domino\Data`). Then on the server console, with the full path of that file:

     ```
     set config VOP_Extensibility_Data_Provider_Name=localFileProvider
     ```

     ```
     set config VOP_Extensibility_Applications_Json_FilePath=D:\Domino\Data\applications.json
     ```

   - **A path is shown**: an `applications.json` already exists. Open that file, and add the part from `verse\merge-snippet.json` (with `YOUR_DOMINO_SERVER` replaced) as one more entry inside the outer `[ ... ]`, with a comma before it. Keep a copy of the old file first.

5. Server console: `tell http restart`
6. Sign in to Verse, press **Ctrl+F5** (Mac: Cmd+Shift+R) once.
7. Click **More** (top bar) > **Login Activity**. Allow pop-ups for `<SERVER>` if the browser asks.
8. Expected: a window with your sign-in from Step 12d, tagged *This device*, *Signed out*: "Still signed in".

---

## Step 14. Test

Do these with a test user. Write down the result of each.

| # | Do this | Expected |
|---|---|---|
| 1 | Private window, open `https://<SERVER>/verse`, sign in | Verse opens |
| 2 | **More > Login Activity** | Your sign-in from test 1 is the first row |
| 3 | Sign in once with a **wrong** password, then correctly | Only the correct sign-in is listed |
| 4 | Sign in from a second browser (e.g. Edge and Chrome) | New row tagged *New device* |
| 5 | In Login Activity press **Sign out** | Verse goes to the login page; the Login Activity window closes |
| 6 | Sign in again, open Login Activity | The previous row shows a sign-out time and *Time spent* "Exact" |
| 7 | Press **This wasn't me** on one row, confirm | Row shows *Reported: not me* |
| 8 | Sign in as a **second** test user, open Login Activity | Only that user's sign-ins are shown |
| 9 | Designer > `domcfg.nsf` > **Views** > `(AuditErrors)` > **Design > Preview in Notes** | Empty (no errors) |

All as expected → Step 15. Anything else → Part 3, *R4 Troubleshooting*. The complete test plan (31 tests) is in Part 3, *R3*.

---

## Step 15. Go live

1. **Turn the clean-up on.** Designer > `PurgeLoginAudit` > in *(Declarations)* change `Const PURGE_DRY_RUN = True` to `Const PURGE_DRY_RUN = False`. Save. Sign it with the signing ID (Step 8, points 1, 4, 6).
   - Before that, check one run: the next morning, Designer > right-click `PurgeLoginAudit` > **Log**: it lists counts and deleted nothing.
2. **Privacy.** IP addresses and browser details are personal data in many countries. Have your privacy owner approve: what is stored, `RETENTION_DAYS`, the notice on the login page, and how users can ask for their data.
3. **Who reviews reports.** Members of `LocalDomainAdmins` see "This wasn't me" reports in the view `(NotMeReports)`. To also get an e-mail: Part 2, *E*.
4. **Behind a reverse proxy or load balancer?** Then every sign-in shows the proxy's IP until you do Part 2, *F*.
5. Delete `domcfg_backup.nsf` from your PC when you no longer need the restore point.

**Done.**

---

# Part 2. Additional capabilities

Each section is optional and independent. Do Part 1 first.

| Section | Use it when |
|---|---|
| A. Keep your own login form | you do not want the branded page from Step 12 |
| B. Exact sign-out time from your own pages | you have portal or intranet pages with a sign-out link |
| C. Install with the automatic installer | you prefer a tool to create Steps 3, 5, 6, 7 |
| D. Login page extras | logo, picture, SSO buttons, system status, links, languages |
| E. E-mail alerts | mail on "This wasn't me" or on a new device |
| F. Reverse proxy / load balancer | users reach Domino through a proxy |
| G. Multi-factor sign-in and SSO | TOTP, OIDC, SAML |
| H. Forms to open records in Notes | reviewers want to open and close reports |
| I. Separate database | sign-in data must not replicate with `domcfg.nsf` |
| J. Diagnostics | the agent records nothing and you need to see why |

## A. Keep your own login form (instead of Step 12)

Domino sends the user to the address in the login form's `RedirectTo` field after a successful sign-in. Tracking works when that address is `/domcfg.nsf/LoginLanding?OpenAgent&next=<where the user wanted to go>`. Choose **one** way:

| Way | Change to your form | Use when |
|---|---|---|
| **A.1 Script line** (recommended) | add one line | your form is an HTML page or a Designer form you can edit |
| **A.2 Entry link** | none | you cannot change the form; users start from a link you control |
| **A.3 Field formula** | change one formula | a Notes-designed form and no JavaScript allowed |

First find your current form: Notes client > `domcfg.nsf` > **Sign In Form Mappings**: the mapping shows *Target form*. No mapping: Domino's built-in form is used, which you cannot edit (use A.2).

### A.1 Script line

1. Designer > `domcfg.nsf` > **Resources > Files** > **Import File...** > `<REPO_FOLDER>\domcfg\loginaudit-hook.js`. Properties: *Name* `loginaudit-hook.js`, *MIME type* `application/javascript`. Save.
2. Check: private window > `https://<SERVER>/domcfg.nsf/loginaudit-hook.js` shows JavaScript.
3. Open your login form in Designer. If it is the template's `$$LoginUserForm`, do not edit it: select it, **Edit > Copy**, **Edit > Paste**, rename the copy (for example `LoginFormTracked`) and change the Sign In Form Mapping's *Target form* to the copy (Step 12c).
4. At the very end of the form type this line, select it, **Text > Pass-Thru HTML**:

   ```html
   <script src="/domcfg.nsf/loginaudit-hook.js" defer></script>
   ```

   (Form that is already all HTML: paste it just before `</body>`.)
5. Save, `tell http restart`.
6. Check: private window > `https://<SERVER>/verse` > F12 > *Console*: type `LoginAuditHook.status()` > Enter. Expected `{landing: true, logout: true}`. Sign in: the sign-in appears in Login Activity.

The script asks the agent first (`&probe`) and changes nothing while it does not answer, so sign-in never breaks. Options on the `<script>` tag:

| Attribute | Default | Meaning |
|---|---|---|
| `data-landing` | `/domcfg.nsf/LoginLanding?OpenAgent` | sign-in agent address |
| `data-logout` | `/domcfg.nsf/LogoutLanding?OpenAgent` | sign-out agent address (Part 2 B) |
| `data-default-next` | `""` | target when the form has none (`""` = `DEFAULT_NEXT` of the library) |
| `data-field` | `RedirectTo` | name of the redirect field |
| `data-enable` | `true` | `false` turns all tracking off without removing the line |
| `data-track-logout` | `true` | `false` leaves sign-out links on the page unchanged |
| `data-verify` | `true` | ask the agent first; keep `true` |

The same settings can be given as `window.LoginAuditHookConfig = { landingUrl, logoutUrl, defaultNext, fieldName, enable, trackLogout, verify }` before the line. If you cannot import a file resource, paste the whole file inside a `<script>` block instead.

### A.2 Entry link

1. Give users this address as their link to mail (portal, bookmark, intranet):

   ```
   https://<SERVER>/domcfg.nsf/LoginLanding?OpenAgent&next=/verse
   ```

2. Not signed in: Domino shows your normal login form, then returns to the agent, which records the sign-in and opens `/verse` *(verify on your Domino version)*. Already signed in: recorded, then `/verse`.
3. Limit: users who start from another address (for example a bookmark to their mail file) are not recorded. Combine with A.1 or A.3 where possible.

### A.3 Field formula

1. Copy and map the form as in A.1 point 3.
2. Open the copy, find the field `RedirectTo` (often hidden: **View > Show > Hidden Text**), open its formula. Copy the existing formula into a text file as a backup.
3. Replace it with this, pasting the old formula where it says `<the field's existing formula>`:

   ```
   _orig := <the field's existing formula>;
   _landing := "/domcfg.nsf/LoginLanding?OpenAgent";
   _path := @If(@Contains(_orig; "://"); "/" + @Right(@Right(_orig; "://"); "/"); _orig);
   @If(@Contains(@LowerCase(_orig); "loginlanding"); _orig;
       _path = "" | _path = "/"; _landing;
       _landing + "&next=" + @URLEncode("UTF-8"; _path))
   ```

4. Save, `tell http restart`. Check: private window, page source contains `RedirectTo` with `/domcfg.nsf/LoginLanding?OpenAgent&next=`.

A.2 and A.3 do not check that the agent exists: set them up only after Step 10 answers correctly.

## B. Exact sign-out time from your own pages

The sign-out time (and so the time spent) is exact only when the user signs out through the `LogoutLanding` agent. Already done for you: the **Sign out** button in Login Activity.

| Where users sign out | What to do |
|---|---|
| Login Activity window | nothing |
| Your portal / intranet pages | point the sign-out link to `https://<SERVER>/domcfg.nsf/LogoutLanding?OpenAgent&next=/` (`next` = page after sign-out, same site only) |
| Pages that include `loginaudit-hook.js` (A.1) | nothing: clicks on `?Logout` links go through the agent automatically |
| HCL Verse's own sign-out menu | not tracked. Those sessions end after `SESSION_IDLE_MIN` minutes without activity, or at the next sign-in, and their time spent is shown as approximate *(verify whether your Verse version can use another logout address)* |

A sign-out link can be opened from another site; the only effect is that the user is signed out.

## C. Install with the automatic installer (instead of Steps 3, 5, 6, 7)

`installer\Agent0_Installer_DXL.lss` creates the ACL entries, library, agents, views and forms in one run. You then continue with Step 4 and Step 8.

1. Notes client > **File > Application > New**: *Server* **Local**, *Title* `Installer scratch`, *File name* `installer_scratch.nsf`, template **-Blank-** > **OK**. (Only a container for the installer.)
2. Designer > `installer_scratch.nsf` > **Code > Agents > New Agent**: *Name* `Installer`, *Type* **LotusScript**. Properties: *Trigger* **On event > Action menu selection**, *Target* **None**.
3. Paste all of `installer\Agent0_Installer_DXL.lss` (as in Step 5 point 4). Save; no errors.
4. In *(Declarations)* set (keep the quotes):

| Line | Set to |
|---|---|
| `TARGET_SERVER` | `<SERVER_NAME>` |
| `TARGET_FILE` | `domcfg.nsf` (leave) |
| `REPO_FOLDER` | `<REPO_FOLDER>` (the folder that contains `nsf`) |
| `SIGNER_ID` | the signing ID's full name |
| `INSTALL_MODE` | `CHECK` |

   Leave all other lines. Save.
5. Notes client > open `installer_scratch.nsf` > **Actions > Installer**. Expected: `CHECK ONLY - nothing was changed.`, the server and file it found, and `0 of ...` elements on a first install. If it shows `NOT FOUND`, fix `TARGET_SERVER`.
6. Set `INSTALL_MODE` to `UPDATE`, save, run **Actions > Installer** again. Read the confirmation, answer **Yes**.
7. Expected final report: `Installer finished and VERIFIED.`, `Forms: 2 of 2`, `Views: 4 of 4`, `Script libraries: 1 of 1`, `Agents: 6 of 6`. A message `imported WITH WARNINGS` means a compile error: the log `<REPO_FOLDER>\installer_*.log` names it.
8. Set the three settings of Step 5 point 5 in `LoginAuditLib`, save. Continue with **Step 4**, then **Step 8** to Step 15.
9. Delete `installer_scratch.nsf` afterwards.

The installer never lowers ACL entries, never changes `-Default-` / `Anonymous`, never imports documents and never changes a login form.

## D. Login page extras

All in the `DominoLoginConfig` block of your copy of `DominoEmbeddedForm.html`. After a change: paste the file into `LoginFormBranded` again (Step 12b points 3 to 6) and `tell http restart`.

| Extra | How |
|---|---|
| **Logo** | Designer > `domcfg.nsf` > **Resources > Files** > import `logo.png` (PNG, JPG or GIF, no SVG). Set `logoUrl: "/domcfg.nsf/logo.png",` |
| **Picture on the left** | Import a JPG (about 1600×1200, under 300 KB) as file resource, e.g. `login-hero.jpg`. In `showcase` set `heroImageUrl: "/domcfg.nsf/login-hero.jpg",`. Missing or broken picture → the gradient is shown |
| **Gradient colours** | `showcase.gradient`: 5 colours |
| **Card on the picture** | `showcase.card`: `show`, `showLogo`, `title`, `text` |
| **SSO buttons** | `sso`: `enable: true,` and `providers: [ { label: "Microsoft Entra ID", url: "<SIGN_IN_URL>", icon: "diamond", color: "#2f8fe6" } ]`. Use the real sign-in address of your Domino OIDC/SAML setup (G). Entries without a `url` are not shown |
| **System status** | `systemStatus`: `enable: true,` and `text`, or `checkUrl` = a same-site address that answers HTTP 200 when the service is up |
| **Footer links** | `footerLinks: [ { text: "IT Service Desk", url: "mailto:<SUPPORT_EMAIL>" } ]` (same-site paths, `https:` or `mailto:` only) |
| **On/Off chips** | `features.showStatusChips: true` |
| **Access mode choice** | `accessModes.options`: e.g. HCL Verse `/verse`, HCL iNotes `/iwaredir.nsf` *(verify iwaredir.nsf exists)*. `enable: false` hides it |
| **Shared computer / remember user name** | `form.showSharedComputer`, `form.showRememberMe`. Only the user name is stored in the browser, never the password |
| **Languages** | `i18n`: English, Spanish, French, German, Arabic, Hindi, Tamil, Telugu are built in |
| **Layout** | `layout.style`: `"showcase"` (default), `"centered"`, `"split"` |
| **Security notice text** | `features.securityNoticeTitle`, `securityNoticeText` (title shown only on HTTPS) |
| **Smaller file** | with Python 3 and Node.js: `python3 tools/build_login_page.py` creates `DominoEmbeddedForm.min.html` (about 35% smaller); paste that instead |
| **Turn tracking off** | `features.enableLoginAudit: false` (the page then works as a normal login page) |

The page loads nothing from the internet (no web fonts, no CDN, local CAPTCHA). It fits laptop and desktop screens without scrolling (checked from 1280×720 to 1920×1080); phones scroll. Only `Username`, `Password`, `RedirectTo` and the CAPTCHA/MFA fields are sent to Domino.

## E. E-mail alerts

In `LoginAuditLib` (Designer > Code > Script Libraries), then save and sign (Step 8):

| Line | Effect |
|---|---|
| `Const SECURITY_MAILBOX = "security@example.com"` | a mail to this address for every "This wasn't me" report |
| `Const ALERT_ON_NEW_SIGNIN = True` | a mail to the user when they sign in from a new IP address or device |

Both need working Domino mail routing.

## F. Reverse proxy / load balancer

Behind a proxy Domino sees the proxy's address. To record the real user address:

1. The proxy must add the user's address to the `X-Forwarded-For` header (append or overwrite).
2. Domino's HTTP port must accept connections **only from the proxy** (firewall); otherwise anyone could fake the header.
3. In `LoginAuditLib`: `Const TRUSTED_PROXIES = "<PROXY_IP_1>,<PROXY_IP_2>"`. Save, sign.
4. Check with J (diagnostics) through the proxy: *Client IP (computed)* shows the real address.

`X-Forwarded-For` is read only when the request comes from an address in `TRUSTED_PROXIES`. Domino's `$WS*` connector headers changed in 12.0.1; do not rely on them *(verify for your version)*.

## G. Multi-factor sign-in and SSO

- **TOTP:** set up Domino MFA on the server (HCL documentation). In the login page set `features.enableMFA: true` and `mfa.enable: true`. In `LoginAuditLib` set `AUTH_METHOD_LABEL = "Domino password + TOTP"` (only a label).
- **OIDC / SAML:** these sign-ins do not use the login form, so nothing is recorded by default. Make the address users start from (or the identity provider's return address) `https://<SERVER>/domcfg.nsf/LoginLanding?OpenAgent&next=/verse` (A.2) *(verify with your setup)*.

## H. Forms to open records in Notes

Reviewers can read everything in the views. To open a record (for example to set `ReviewStatus` to `CLOSED`) create two forms:

1. Designer > `domcfg.nsf` > **Forms > New Form**, save as **`LoginEvent`**. Add fields (**Create > Field**), all *Editable*:

| Field type | Field names |
|---|---|
| Text | `UserCanonical`, `UserCommon`, `LoginTimeUTC`, `IP`, `RemoteAddr`, `ForwardedFor`, `UserAgent`, `Browser`, `OS`, `DeviceType`, `DeviceKey`, `AccessSource`, `AuthMethod`, `FirstLogin`, `NewIP`, `NewDevice`, `EndReason`, `LogoutTimeUTC`, `NotMeFlag`, `ReviewStatus` |
| Date/Time | `LoginTime`, `LastSeen`, `EndTime`, `NotMeTime` |
| Number | `Heartbeats`, `DurationSec` |
| Readers | `Readers` |
| Text, *Computed when composed*, formula `"LoginEvent"` | `Form` |

2. Form **`AuditError`**: Date/Time `ErrWhen`; Text `Agent`, `ErrMsg`; Number `ErrNum`, `ErrLine`; Readers `Readers`; Text computed when composed `Form` = `"AuditError"`.
3. Sign both with the signing ID (Step 8).

## I. Separate database instead of `domcfg.nsf`

Use only if sign-in data must not replicate with `domcfg.nsf`.

1. Domino Administrator > **File > Application > New**: server `<SERVER_NAME>`, title `Login Audit`, file `loginaudit.nsf`, template **-Blank-**.
2. ACL: `-Default-` **Reader**, `Anonymous` **No Access**, `LocalDomainServers` **Manager**, `LocalDomainAdmins` **Editor**, signing ID **Editor** with *Create documents* and *Delete documents*, your ID **Manager**. **File > Application > Properties** > *Advanced*: tick *Don't maintain unread marks*.
3. Do Steps 5 to 11 in `loginaudit.nsf` instead of `domcfg.nsf`. (Installer: `TARGET_FILE = "loginaudit.nsf"`, first run `INSTALL_MODE = "NEW"`.)
4. The login page, `loginaudit-hook.js`, logo and picture **stay in `domcfg.nsf`**.
5. Change these addresses from `/domcfg.nsf/...` to `/loginaudit.nsf/...`:

| Where | Value |
|---|---|
| Login page (Step 12a) | `landingUrl: "/loginaudit.nsf/LoginLanding?OpenAgent",` |
| Script line (A.1) | add `data-landing="/loginaudit.nsf/LoginLanding?OpenAgent" data-logout="/loginaudit.nsf/LogoutLanding?OpenAgent"` |
| Entry link (A.2), formula (A.3), sign-out links (B) | `/loginaudit.nsf/LoginLanding?OpenAgent`, `/loginaudit.nsf/LogoutLanding?OpenAgent` |
| Verse (Step 13) | `"link": "https://<SERVER>/loginaudit.nsf/LoginActivityViewer.html"` |
| Checks (Step 10) | `/loginaudit.nsf/...?OpenAgent&probe=1` |

**Coming from version 3.x with `loginaudit.nsf`:** either keep it (installer `TARGET_FILE = "loginaudit.nsf"`, `UPDATE`, keep the addresses above, import `loginaudit-hook.js` into `domcfg.nsf`), or install into `domcfg.nsf` (Part 1), switch all addresses to `/domcfg.nsf/...`, and keep `loginaudit.nsf` read-only for its history (records are not moved).

## J. Diagnostics

1. Designer > `LoginLanding` > *(Declarations)*: `Const DIAG_MODE = True`. Save, sign (Step 8).
2. Sign in, then open `https://<SERVER>/domcfg.nsf/LoginLanding?OpenAgent`. The page shows what the server sees: *Remote_User* (must be your name), *Caller (canonical)*, *Remote_Addr*, *X-Forwarded-For*, *Client IP (computed)*, *EffectiveUserName* (shows the signing ID; that is correct).
3. Set `DIAG_MODE = False` again, save, sign. Never leave it on.

---

# Part 3. Reference

## R1. How it works

```
Browser --POST /names.nsf?Login (login form)--> Domino checks the password [+ TOTP]
        <-- redirect: RedirectTo = /domcfg.nsf/LoginLanding?OpenAgent&next=/verse
Browser --> LoginLanding agent   identity = Remote_User set by the server (not by the browser)
                                 writes a LoginEvent document: server time, IP, browser,
                                 access source, new-IP / new-device flags
        <-- redirect to /verse
Verse > More > Login Activity --> /domcfg.nsf/LoginActivityViewer.html
                                  +- GetLoginHistory  (last 5, exact user match)
                                  +- Heartbeat        (last activity while the window is open)
                                  +- NotMe            ("This wasn't me")
Sign out (Login Activity button, own links, hooked ?Logout links)
        --> LogoutLanding agent  records sign-out time and time spent --> /names.nsf?Logout
Nightly 02:00: PurgeLoginAudit closes idle sessions, deletes records older than RETENTION_DAYS.
```

**Sessions and time spent.** Each sign-in is a session. Time spent = sign-out time − sign-in time.

| Session ends | When | Time spent |
|---|---|---|
| `LOGOUT` | sign-out through `LogoutLanding` | exact |
| `NEW_SIGNIN` | same user signs in again on the same browser | up to the last activity seen, or "Not measured" |
| `EXPIRED` | no activity for `SESSION_IDLE_MIN` minutes | up to the last activity seen, or "Not measured" |

"Last activity" is recorded only while the Login Activity window is open. Domino does not tell applications when a web session times out or when its own `?Logout` is used.

**Safety rules built in.**

| Rule | Why |
|---|---|
| The user's identity comes from the server (`Remote_User`), never from the browser | a browser value can be faked |
| Records are written only after Domino has accepted the password | only real, successful sign-ins are listed |
| Each record has a reader list (the user + `LocalDomainAdmins`) | users see only their own sign-ins, although `Anonymous` can read `domcfg.nsf` |
| Server time; browser details parsed on the server | browser clocks and fields can be changed by the user |
| Agents run as the signing ID, never as the web user | users only need Reader access |
| `next` addresses are checked on the server (same site only) | no redirect to foreign sites |
| The login page and the script line ask the agent `&probe` first | a missing agent never blocks sign-in |

**Why `domcfg.nsf`.** It exists on every server with session authentication, Anonymous can read it (so the login page loads), and the reader lists keep records private. It usually replicates to all servers, so records follow it (if unwanted: Part 2 I). The new elements are not in the `domcfg5.ntf` template; a design refresh normally keeps elements the template does not contain. Confirm on a copy that `load design` leaves them in place *(verify)*; otherwise tick *Prohibit design refresh or replace to modify* on each new element.

**Known limitations.**

- Only successful web sign-ins are recorded. Notes client, mobile sync and API access are not web sign-ins.
- Sign-out through Verse's own menu is not seen (Part 2 B).
- With the entry link (A.2) alone, users who start from another address are not recorded.

## R2. Settings

**`LoginAuditLib`** (*(Declarations)*):

| Setting | Default | Meaning |
|---|---|---|
| `DEFAULT_NEXT` | `/verse` | where users land when no target is known |
| `RETENTION_DAYS` | `365` | records older than this are deleted by `PurgeLoginAudit` |
| `SESSION_IDLE_MIN` | `30` | a session without sign-out ends after this many idle minutes; set to the server's idle session timeout |
| `TRUSTED_PROXIES` | `""` | proxy IPs (Part 2 F) |
| `SECURITY_MAILBOX` | `""` | mail for "This wasn't me" (Part 2 E) |
| `ALERT_ON_NEW_SIGNIN` | `False` | mail the user on a new IP/device (Part 2 E) |
| `AUTH_METHOD_LABEL` | `Domino password` | text stored with each record |
| `READER_ADMIN_GROUP` | `LocalDomainAdmins` | group that may read all records (the signing ID must be a member) |
| `EXTRA_READER` | `""` | one more name or group that may read all records |
| `LOGOUT_URL`, `LOGOUT_NEXT` | `/names.nsf?Logout`, `/` | Domino sign-out command and the page after sign-out |
| `MAX_HISTORY_SHOWN`, `DEDUPE_SECONDS`, `HEARTBEAT_*`, `ACTIVE_WINDOW_MIN` | 5, 15, … | leave unchanged |

**Agents** (*(Declarations)*): `LoginLanding`: `FORCE_LOGIN = True` (used by A.2), `DIAG_MODE = False` (J). `PurgeLoginAudit`: `PURGE_DRY_RUN = True` until Step 15, `FINALIZE_SESSIONS = True`.

**Login page** (`DominoLoginConfig`): Step 12a and Part 2 D. Tracking part:

```javascript
features: { enableLoginAudit: true, /* ... */ },
loginAudit: {
    enable: true,
    landingUrl: "/domcfg.nsf/LoginLanding?OpenAgent",
    defaultNext: "/verse",
    verifyAgent: true      // ask the agent first; while it is missing, sign in without tracking
},
```

## R3. Full test plan

Two test users (A, B), two browsers. Record each result.

| # | Test | Expected |
|---|---|---|
| 1 | Sign in via the login page as A | Lands on `/verse`; 1 new record for A with your IP, correct browser/OS, `FirstLogin=1`, `NewIP=0`, `NewDevice=0`, server time |
| 2 | Reload `/domcfg.nsf/LoginLanding?OpenAgent&next=/verse` within 15 s | No second record |
| 3 | Sign in as A from a second browser | New record, `NewDevice=1` |
| 4 | Sign in as A with a wrong password | **No** record |
| 5 | Login Activity as A | A's records, newest first, *This device* on the current one; nothing of B |
| 6 | Same as B | Only B's records |
| 7 | `GetLoginHistory?OpenAgent` while signed out | `{"ok":false,"reason":"auth","events":[]}` |
| 8 | `LoginLanding?OpenAgent&next=https://evil.example` (signed in); also `next=//evil.example`, `next=/%5Cevil` | Goes to `/verse`, never the foreign site |
| 9 | `…/Heartbeat?OpenAgent` in the address bar | `{"ok":false,"reason":"bad_request"}` |
| 10 | Login Activity open 3+ min, **Refresh** | Current row: "Still signed in / Active now", time spent "≈ N min / So far" |
| 11 | F12 console: `fetch('/domcfg.nsf/Heartbeat?OpenAgent&end=1',{method:'POST',headers:{'X-Requested-With':'LoginAudit'},credentials:'same-origin'}).then(r=>r.text()).then(console.log)` | `"state":"ended"`; after Refresh the row shows a sign-out time |
| 12 | **This wasn't me** on an A record | Flagged; in `(NotMeReports)` with `ReviewStatus=OPEN`; mail if `SECURITY_MAILBOX` set |
| 13 | As B, `POST NotMe` with an A record's UNID | `{"ok":false,"reason":"not_found"}` |
| 14 | `POST NotMe` without the `X-Requested-With` header | `bad_request` |
| 15 | Sign in as A with the name in a different case/format | Stored under the canonical name; history found |
| 16 | As B open `/domcfg.nsf/(LoginsByUser)?OpenView` | No records of A |
| 17 | `PurgeLoginAudit` with `PURGE_DRY_RUN = True` | Log shows counts, nothing deleted |
| 18 | Rename `(LoginsByUser)` temporarily, sign in | User still reaches `/verse`; an `AuditError` record is written. Rename back |
| 19 | 20 quick reloads of the landing address | At most one record per 15 s |
| 20 | A.2: private window, open the entry link | Your login form, then `/verse`; one record |
| 21 | A.1: open a protected address signed out, F12 | `RedirectTo` = `/domcfg.nsf/LoginLanding?OpenAgent&next=...`; one record after sign-in |
| 22 | A.1 with `data-enable="false"` | `RedirectTo` unchanged; no record |
| 23 | Anonymous: `/domcfg.nsf/(LoginsByUser)?OpenView` | No records listed |
| 24 | Installer `CHECK` after install (Part 2 C) | Title, `-Default-`, `Anonymous` unchanged; elements found |
| 25 | Sign in, wait 2 min, **Sign out** in Login Activity, sign in again | Previous row: sign-out time, ~2 min, "Exact"; `EndReason=LOGOUT` |
| 26 | Signed out: `/domcfg.nsf/LogoutLanding?OpenAgent&next=https://evil.example` | Domino sign-out with `RedirectTo=/`; no record changed |
| 27 | Sign in, close the tab, sign in again in the same browser | Previous row "Ended by a new sign-in" |
| 28 | Sign in, wait longer than `SESSION_IDLE_MIN`, run `PurgeLoginAudit` | Log "Sessions: closed N expired session(s)"; row "Session expired" |
| 29 | A.1 page with a link to `/names.nsf?Logout&RedirectTo=/verse`: click | Goes through `LogoutLanding`; sign-out recorded |
| 30 | `…/LoginLanding?OpenAgent&probe=1` and `…/LogoutLanding?OpenAgent&probe=1`, signed in and out | `{"ok":true,...}`; no record created or ended |
| 31 | Test server only: rename `LoginLanding` to `LoginLanding_off`, new private window, sign in | Sign-in works (no 404), no "sign-ins are recorded" line. Rename back |

After test 1 check the server console and `log.nsf` > *Miscellaneous Events*: no agent errors, no "not allowed to run" for the signing ID.

## R4. Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `Error 404 ... Couldn't find design note - LoginLanding` | agent not in `domcfg.nsf` or name differs; a login form without the agent check sends users there (A.2, A.3, or a page older than 4.2.2) | Step 6 and Step 10. Until fixed: login page `loginAudit.enable: false`, or script line `data-enable="false"` |
| Step 10 shows `Error 500` / "Document is not signed" | not signed by the signing ID, or the signing ID may not run agents | Step 8, Step 4, Step 9 |
| Old login page still shown | mapping not saved, or another mapping for the same site wins, or HTTP not restarted | Step 12c point 5; `tell http restart`; new private window |
| Login page shows no "sign-ins are recorded" line | the page's check of `LoginLanding` failed | Step 10 addresses; the result is kept per browser tab: test in a new private window |
| Page text all on one line / shows HTML code | not marked as Pass-Thru HTML | Step 12b point 5 |
| Redirect works, nothing recorded | `Remote_User` empty, or signing ID cannot read/write | Part 2 J; `(AuditErrors)`; signing ID Editor (Step 3) and member of `LocalDomainAdmins` |
| `AuditError`: "View (LoginsByUser) not found" | view name wrong | Step 7: name with brackets |
| Newest sign-in not first | view column 2 not sorted descending | Step 7, view 1 |
| History empty although records exist | stored under a different name | compare `UserCanonical` with *Caller (canonical)* in Part 2 J |
| Everyone shows the same IP | proxy | Part 2 F |
| No sign-out time recorded | sign-out not through `LogoutLanding`, or IP/browser changed | Part 2 B |
| Sessions "expired" too early | `SESSION_IDLE_MIN` shorter than the server's idle timeout | Step 5 |
| Sign-out link returns to the login page without signing out | `LOGOUT_URL` changed or `next` is a login address | keep `LOGOUT_URL = "/names.nsf?Logout"` |
| No **Login Activity** in Verse **More** | `applications.json` not loaded or invalid | Step 13: `show config VOP_Extensibility_Applications_Json_FilePath`, path correct, JSON valid (`python3 tools/validate_verse.py`), `tell http restart`, Ctrl+F5 |
| **Login Activity** on the top bar instead of in **More** | `path` changed | keep `com.ibm.navbar.order.96500` |
| Login Activity window asks to sign in | link uses a different host name than Verse | Step 13 point 2: same `<SERVER>` as Verse |
| Login Activity window blank / 404 | file resource missing or misnamed | Step 11 |
| Login Activity "history is temporarily unavailable" | agent error | view `(AuditErrors)` |
| Pop-up blocked | browser setting | allow pop-ups for `<SERVER>` |
| Viewer **Sign out** leaves Verse on screen | window not opened from Verse | expected: the session is ended; Verse asks to sign in on its next action |
| `?OpenAgent` returns HTTP 500 after signing | trigger not *Action menu selection* | Step 6 point 3; if it persists set *Trigger* **On schedule > Never**, save, sign |
| Script line: `RedirectTo` not changed | file not found, or form has no password field and does not post to `?Login` | `https://<SERVER>/domcfg.nsf/loginaudit-hook.js`; F12: `LoginAuditHook.status()` |
| Users always land on `/verse` | form gives no target | expected (`DEFAULT_NEXT`) |
| Installer: version mismatch | installer and files from different releases | use files from the same package |
| Installer: "contains non-ASCII characters" | a `.lss` file was edited with special characters | keep `.lss` files plain ASCII |
| Installer: `imported WITH WARNINGS` | compile error | log `installer_*.log`, fix the first error, run `UPDATE` again |
| Installer: `582 You are not authorized` | your ID is below Designer in the ACL | your ID **Manager** in `domcfg.nsf` |
| Installer: "domcfg.nsf is never created by this installer" | `INSTALL_MODE = "NEW"` | use `UPDATE` (Step 0.2 creates `domcfg.nsf`) |
| After an upgrade, settings back to defaults | `LoginAuditLib` replaced | R5 point 3 |

## R5. Upgrade to a new release

1. Back up `domcfg.nsf` (Step 2).
2. Write down your changed settings in `LoginAuditLib` and in the agents (R2): an upgrade replaces them.
3. Replace the code: open each element in Designer, select all, paste the new `.lss` file (Steps 5 and 6). Create any new element the `CHANGELOG.md` lists. (With the installer: Part 2 C with `INSTALL_MODE = "UPDATE"`.)
4. Put your settings back, save, sign everything (Step 8), `tell http restart`.
5. If `CHANGELOG.md` lists changes to `LoginActivityViewer.html` or the login page: Step 11 (Designer: select the file resource > **Refresh**) and Step 12 (paste again with your settings).

Sign-in records are not touched by an upgrade.

## R6. Turn off or uninstall

**Turn tracking off, keep everything** (sign-in keeps working):

| You use | Do |
|---|---|
| Branded page (Step 12) | `features.enableLoginAudit: false`, paste again, `tell http restart`; or change the mapping back to your previous form |
| Script line (A.1) | `data-enable="false"` on the line, or delete the line |
| Entry link (A.2) | point links back to `/verse` |
| Field formula (A.3) | paste your saved formula back |

**Uninstall:**

1. Turn tracking off as above.
2. Remove the Login Activity entry from `applications.json` (Step 13), `tell http restart`.
3. Designer > `domcfg.nsf`: delete the 6 agents, `LoginAuditLib`, the 4 views, the forms `LoginEvent` / `AuditError` (if created), `LoginFormBranded`, the file resources `LoginActivityViewer.html`, `loginaudit-hook.js`, logo and picture. Delete the Sign In Form Mapping you created or set it back.
4. The recorded sign-ins stay in `domcfg.nsf` until deleted. Deleting them is permanent: copy the database first if they must be kept (privacy owner decides).
5. Remove the signing ID from the `domcfg.nsf` ACL and from the server document (Step 4) if it is not used elsewhere.

## R7. Pasting a `.lss` file by parts

Use this only if Step 5 or Step 6 point 4/5 did not split the file by itself.

| Part of the `.lss` file | Paste into (Designer *Objects* list) |
|---|---|
| lines from the top down to `Option Declare` / `Use "LoginAuditLib"` | **(Options)** |
| `Const ...` and `Dim ...` lines up to the first `Sub` / `Function` | **(Declarations)** |
| `Sub Initialize ... End Sub` | **Initialize** |
| every other `Sub ... End Sub` / `Function ... End Function` | paste below the last `End Sub`; Designer creates an entry for it *(verify; otherwise create each one by hand)* |

Comment lines (starting with `'`) may go anywhere.

## R8. Files in this package

```
nsf/                        the design that goes INTO domcfg.nsf
  ScriptLibraries/          LoginAuditLib.lss                        Step 5
  Agents/                   6 agents (*.lss)                          Step 6
  Views/  Forms/            DXL definitions (used by the installer; by hand: Step 7, Part 2 H)
  WebContent/               LoginActivityViewer.html                  Step 11
  MANIFEST.txt              list the installer imports
installer/                  Agent0_Installer_DXL.lss                  Part 2 C
domcfg/                     DominoEmbeddedForm.html                   Step 12 (readable source)
                            DominoEmbeddedForm.min.html               same page, smaller (Part 2 D)
                            loginaudit-hook.js                        Part 2 A.1
verse/                      applications.json, merge-snippet.json     Step 13
tools/                      checks and build scripts (Python): lint_lss.py, validate_dxl.py,
                            validate_verse.py, build_login_page.py, build_docs.py, bump-version.sh
docs/screenshots/           pictures of the login page and Login Activity
README.md  Deployment.md  Deployment.html  CHANGELOG.md  VERSION
```

**For developers.** Code lives only in the `.lss` files; the installer builds the agent and library DXL from them at install time. `nsf/MANIFEST.txt` lists what is imported (`F` form, `V` view, `L` library, `A` agent). Rules checked by `tools/validate_dxl.py`: `<run>` holds plain text only; no whitespace between tags inside `par`, `field`, `code`, `column`; field types `text`, `number`, `datetime`, `names`, `keyword`, `richtext`, `readers`. `.lss` files must be ASCII and `Sub` / `Function` / `End` lines start in column 1 (`tools/lint_lss.py`). Before a release: `python3 tools/lint_lss.py .`, `python3 tools/validate_dxl.py nsf`, `python3 tools/validate_verse.py`, then `bash tools/bump-version.sh X.Y.Z`, a `CHANGELOG.md` entry, and `bash tools/github-sync.sh -m "release: vX.Y.Z"`.

**Verse extension details** (`verse/applications.json`, per HCL's [Extension Points](https://opensource.hcltechsw.com/Verse-Extension-Documentation/docs/extension-points/) and [Domino Server Deployment](https://opensource.hcltechsw.com/Verse-Extension-Documentation/docs/domino-server-deployment/)): `type` `com.ibm.action.link`, `id` `domino-login-activity`, `path` `com.ibm.navbar.order.96500` (96000–96999 = *More* menu), `title` `Login Activity`, `payload.link` absolute address of `LoginActivityViewer.html`, `payload.window_features` `width=1040,height=720,resizable=yes,scrollbars=yes`. Verse re-reads `applications.json` periodically, so later edits to the file need no restart; changes to the `notes.ini` lines do. HTTP provider instead of a local file: `VOP_Extensibility_Data_Provider_Name=httpDataProvider` and `VOP_Extensibility_Applications_Json_URL=https://<SERVER>/<path>/applications.json`.
