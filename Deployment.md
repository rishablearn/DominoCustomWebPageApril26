# HCL Domino Login Tracking + Login Activity: Deployment Guide

> **Version:** 4.3.0 | **Last Updated:** 2026-12-18 | **Targets:** HCL Domino 12.0.1+ / 14.x, HCL Verse on-premises 3.2.x (developed against 3.2.7)
> Written to documented HCL behaviour; **not yet executed on a server**. Items marked *(verify)* are menu labels or behaviour to confirm on your version. Do everything on a test server first.

## What you get

- Every successful web sign-in is recorded on the server: time, IP address, browser, device, sign-out time and time spent.
- Users open **More > Login Activity** in HCL Verse and see their last 5 sign-ins. They can press **This wasn't me** to report one.
- A branded login page (your logo, works without internet access).
- Tracking lives in **its own database, `loginaudit.nsf`**. The system database `domcfg.nsf` only gets the login form and the setting that tells Domino to use it, so a design refresh or server upgrade of `domcfg.nsf` cannot remove the tracking.

## How this guide is organised

| Part | What it is | Do you need it? |
|---|---|---|
| **Part 1. Install** | Steps 1 to 15, in order. One path, no choices. | **Yes. Do every step.** |
| **Part 2. Additional capabilities** | Optional extras and alternatives (your own login form, the automatic installer, SSO buttons, proxy, ...) | Only if you want that extra |
| **Part 3. Reference** | How it works, all settings, full test plan, troubleshooting, upgrade, uninstall | When you need to look something up |

## What goes where

| Database | What you put in it | Step |
|---|---|---|
| **`loginaudit.nsf`** (new, you create it) | script library `LoginAuditLib`, 6 agents, 4 views, the Login Activity page, your logo and picture; the sign-in records are stored here | Steps 2 to 11 |
| **`domcfg.nsf`** (exists already, system database) | only the login form `LoginFormBranded` and one Sign In Form Mapping that points to it | Step 12 |
| **Verse server** (`notes.ini`, `applications.json`) | the **Login Activity** menu entry | Step 13 |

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
| ☐ | Your own ID may **create databases** on the server | Domino Administrator > *Configuration* > *Server Documents* > `<SERVER_NAME>` > **Security** tab > *Create databases & templates*: empty (everyone may) or lists you / a group you are in |
| ☐ | Your own ID has **Designer** or **Manager** access to `domcfg.nsf` | Notes client > open `domcfg.nsf` > **File > Application > Access Control**: find your name or a group you are in |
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
| `domcfg\loginaudit-hook.js` | Part 2 A only (the installer, Part 2 C, imports it as well) |
| `domcfg\DominoEmbeddedForm.html` | Step 12 |
| `verse\applications.json` | Step 13 |

Open `.lss`, `.html` and `.json` files with a plain text editor (Notepad, Notepad++, VS Code, TextEdit in plain-text mode). Do not use Word.

---

## Step 2. Create the database `loginaudit.nsf`

1. Notes client > **File > Application > New** (Ctrl+N).
2. Fill in:
   - *Server*: `<SERVER_NAME>` (not *Local*)
   - *Title*: `Login Audit`
   - *File name*: `loginaudit.nsf`
   - *Template*: **-Blank-**
3. **OK**. The empty database opens. You are its Manager.
4. **File > Application > Properties** > tab **Advanced** (the propeller-hat icon): tick **Don't maintain unread marks**. Close the box. *(verify the tab name on your version)*

If you see *"You are not authorized to create new databases on this server"*: ask your Domino administrator to add you to *Create databases & templates* (Step 0 checklist), or to create the database for you with the values above and make you Manager.

---

## Step 3. Set who may use `loginaudit.nsf` (access control)

1. Notes client > `loginaudit.nsf` open > **File > Application > Access Control**.
2. Make the list look like this. For a missing name click **Add**, type the name, **OK**, then set *User type* and *Access*:

| Name | User type | Access | Extra ticks |
|---|---|---|---|
| your own name | Person | **Manager** | (already there) |
| `LocalDomainServers` | Server group | **Manager** | |
| `LocalDomainAdmins` | Person group | **Editor** | Create documents, Delete documents |
| the signing ID's full name | Person | **Editor** | Create documents, Delete documents |
| `-Default-` | (already there) | **Reader** | |
| `Anonymous` | Unspecified | **Reader** | |

3. **OK**.

Why these levels:
- **`-Default-` Reader**: signed-in users open Login Activity, which runs the agents.
- **`Anonymous` Reader**: the login page checks that the `LoginLanding` agent is there **before** anyone has signed in, and switches tracking on only when it answers. With *No Access* the check fails and nothing is recorded.
- Nobody can read other people's sign-ins: every record carries its own reader list (the user and `LocalDomainAdmins`), and every agent refuses anonymous callers.

---

## Step 4. Allow the signing ID to run agents on the server

1. Domino Administrator > **Configuration** tab > **Server > All Server Documents** > double-click `<SERVER_NAME>` > **Edit Server**.
2. **Security** tab > section *Programmability Restrictions*.
3. Field **Sign or run restricted LotusScript/Java agents**: add the signing ID's full name (keep what is already there, separate with a comma).
4. **Save & Close**.

The server reads this change within a few minutes. You restart HTTP in Step 9.

---

## Step 5. Create the script library `LoginAuditLib`

1. Start **Designer**. **File > Open > HCL Notes Application** > *Look in* `<SERVER_NAME>` > `loginaudit.nsf` > **Open**. The database appears in the *Applications* list on the left.
2. Expand `loginaudit.nsf` > **Code** > **Script Libraries**. Click **New LotusScript Library**.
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

1. Designer > `loginaudit.nsf` > **Code** > **Agents** > click **New Agent**.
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

1. Designer > `loginaudit.nsf` > **Views** > click **New View**.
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
2. Designer > `loginaudit.nsf` > **Code** > **Agents** > double-click **`PurgeLoginAudit`** > **File > Properties**, **Basics** tab:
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
| `https://<SERVER>/loginaudit.nsf/LoginLanding?OpenAgent&probe=1` | `{"ok":true,"agent":"LoginLanding"}` |
| `https://<SERVER>/loginaudit.nsf/LogoutLanding?OpenAgent&probe=1` | `{"ok":true,"agent":"LogoutLanding"}` |
| `https://<SERVER>/loginaudit.nsf/GetLoginHistory?OpenAgent` | `{"ok":false,"reason":"auth","events":[]}` (correct: you are not signed in) |

If you see something else:

| You see | Cause | Fix |
|---|---|---|
| `Error 404 ... Couldn't find design note - LoginLanding` | the agent is not in `loginaudit.nsf`, or its name is spelled differently | Step 6: check the agent name and that you opened `loginaudit.nsf` on `<SERVER_NAME>` (not a local copy) |
| `Error 404` for the database itself | the file name is not `loginaudit.nsf`, or it was created *Local* | Step 2 |
| `Error 500` or "Document is not signed" | not signed by the signing ID, or the signing ID may not run agents | repeat Step 8 and Step 4, then Step 9 |
| "not authorized" / a login page | `Anonymous` below Reader in `loginaudit.nsf` | Step 3 |

**Do not continue until all three answers are correct.**

---

## Step 11. Add the Login Activity page

Used the installer (Part 2 C)? It has imported this file already: do only point 4.

1. Designer > `loginaudit.nsf` > **Resources** > **Files** > click **Import File...** (or **New File Resource** > *Import*) *(verify the button name)*.
2. Select `<REPO_FOLDER>\nsf\WebContent\LoginActivityViewer.html` > **Open**.
3. Open the new file resource's properties: *Name* exactly **`LoginActivityViewer.html`**, *MIME type* **`text/html`**. Save.
4. Check in the private browser window: `https://<SERVER>/loginaudit.nsf/LoginActivityViewer.html` shows a page that says you are not signed in. That is correct.

---

## Step 12. Set up the branded login page

This is the **only** step that changes `domcfg.nsf`: one new form and one mapping. Nothing else of this package goes into it.

### 12a. Back up `domcfg.nsf`

1. Notes client > open `domcfg.nsf` on `<SERVER_NAME>` (Step 0.2).
2. **File > Application > New Copy**.
3. *Server*: **Local**. *File name*: `domcfg_backup.nsf`. Select **Application design and documents**, tick **Access Control List** > **OK**.
4. Keep this copy until the system is live.

### 12b. Enter your company details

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

### 12c. Create the login form in `domcfg.nsf`

1. Designer > **File > Open > HCL Notes Application** > *Look in* `<SERVER_NAME>` > `domcfg.nsf` > **Open**. Expand `domcfg.nsf` > **Forms** > click **New Form**.
2. **File > Save**. *Name*: **`LoginFormBranded`** > **OK**. (A new name: the `domcfg5.ntf` template has no form of that name.)
3. In your text editor, in the edited copy of `DominoEmbeddedForm.html`: **Ctrl+A**, **Ctrl+C**.
4. In Designer click into the empty form area, **Ctrl+V**.
5. **Edit > Select All** (Ctrl+A), then **Text > Pass-Thru HTML**. The text turns **green** (or grey on a green background).
6. Protect the form from a design refresh: **File > Properties** (form properties) > tab **Design** (the T-square icon) > tick **Prohibit design refresh or replace to modify**. *(verify the tab name on your version)*
7. **File > Save**. Close the form.

### 12d. Tell Domino to use this form for sign-in

1. **Notes client** (not Designer) > open `domcfg.nsf` on `<SERVER_NAME>`.
2. On the left select **Sign In Form Mappings**. Click **Add Mapping** (or **Create > Sign In Form Mapping**). *(verify the button name)*
3. Fill in:
   - *Site information*: **All Web Sites / Entire Server** (or only the web site of `<SERVER>`).
   - *Target database*: `domcfg.nsf` (the form is here; the page finds the tracking agents in `loginaudit.nsf` by their addresses)
   - *Target form*: `LoginFormBranded`
   *(verify the field labels on your version)*
4. **Save & Close**.
5. If a mapping for the same site already exists, open it and change its *Target form* instead of adding a second one.

### 12e. Restart and check

1. Server console: `tell http restart`
2. New private browser window > open `https://<SERVER>/verse`.
3. Expected: your branded login page appears. Below the **Log In** button it says *"For your security, each successful sign-in is recorded ..."*. (This line appears only when the page has found the `LoginLanding` agent in `loginaudit.nsf`, Step 10.)
4. Sign in with a test user. Expected: HCL Verse opens.

If the old login page still appears: Part 3, *R4 Troubleshooting*, row "Old login page still shown".

---

## Step 13. Add Login Activity to HCL Verse

1. Copy `<REPO_FOLDER>\verse\applications.json` and open the copy in a text editor.
2. Replace `YOUR_DOMINO_SERVER` with `<SERVER>`. The line must read, for example: `"link": "https://mail.example.com/loginaudit.nsf/LoginActivityViewer.html",`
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
8. Expected: a window with your sign-in from Step 12e, tagged *This device*, *Signed out*: "Still signed in".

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
| 9 | Designer > `loginaudit.nsf` > **Views** > `(AuditErrors)` > **Design > Preview in Notes** | Empty (no errors) |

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
| C. Install with the automatic installer | you prefer a tool to do Steps 2, 3, 5, 6, 7 and 11 |
| D. Login page extras | logo, picture, SSO buttons, system status, links, languages |
| E. E-mail alerts | mail on "This wasn't me" or on a new device |
| F. Reverse proxy / load balancer | users reach Domino through a proxy |
| G. Multi-factor sign-in and SSO | TOTP, OIDC, SAML |
| H. Forms to open records in Notes | reviewers want to open and close reports |
| I. Everything in `domcfg.nsf` (not recommended), and moving from 4.2.x | you cannot create a new database, or you installed 4.0 to 4.2.2 into `domcfg.nsf` |
| J. Diagnostics | the agent records nothing and you need to see why |

## A. Keep your own login form (instead of Step 12)

Domino sends the user to the address in the login form's `RedirectTo` field after a successful sign-in. Tracking works when that address is `/loginaudit.nsf/LoginLanding?OpenAgent&next=<where the user wanted to go>`. Choose **one** way:

| Way | Change to your form | Use when |
|---|---|---|
| **A.1 Script line** (recommended) | add one line | your form is an HTML page or a Designer form you can edit |
| **A.2 Entry link** | none | you cannot change the form; users start from a link you control |
| **A.3 Field formula** | change one formula | a Notes-designed form and no JavaScript allowed |

First find your current form: Notes client > `domcfg.nsf` > **Sign In Form Mappings**: the mapping shows *Target form*. No mapping: Domino's built-in form is used, which you cannot edit (use A.2).

### A.1 Script line

1. Used the installer (Part 2 C)? The file is already in `loginaudit.nsf`: go to point 2. Otherwise: Designer > `loginaudit.nsf` > **Resources > Files** > **Import File...** > `<REPO_FOLDER>\domcfg\loginaudit-hook.js`. Properties: *Name* `loginaudit-hook.js`, *MIME type* `application/javascript`. Save.
2. Check: private window > `https://<SERVER>/loginaudit.nsf/loginaudit-hook.js` shows JavaScript. (The file goes into `loginaudit.nsf` like everything else; only your login form is in `domcfg.nsf`.)
3. Open your login form in Designer. If it is the template's `$$LoginUserForm`, do not edit it: select it, **Edit > Copy**, **Edit > Paste**, rename the copy (for example `LoginFormTracked`) and change the Sign In Form Mapping's *Target form* to the copy (Step 12d).
4. At the very end of the form type this line, select it, **Text > Pass-Thru HTML**:

   ```html
   <script src="/loginaudit.nsf/loginaudit-hook.js" defer></script>
   ```

   (Form that is already all HTML: paste it just before `</body>`.)
5. Save, `tell http restart`.
6. Check: private window > `https://<SERVER>/verse` > F12 > *Console*: type `LoginAuditHook.status()` > Enter. Expected `{landing: true, logout: true}`. Sign in: the sign-in appears in Login Activity.

The script asks the agent first (`&probe`) and changes nothing while it does not answer, so sign-in never breaks. Options on the `<script>` tag:

| Attribute | Default | Meaning |
|---|---|---|
| `data-landing` | `/loginaudit.nsf/LoginLanding?OpenAgent` | sign-in agent address |
| `data-logout` | `/loginaudit.nsf/LogoutLanding?OpenAgent` | sign-out agent address (Part 2 B) |
| `data-default-next` | `""` | target when the form has none (`""` = `DEFAULT_NEXT` of the library) |
| `data-field` | `RedirectTo` | name of the redirect field |
| `data-enable` | `true` | `false` turns all tracking off without removing the line |
| `data-track-logout` | `true` | `false` leaves sign-out links on the page unchanged |
| `data-verify` | `true` | ask the agent first; keep `true` |

The same settings can be given as `window.LoginAuditHookConfig = { landingUrl, logoutUrl, defaultNext, fieldName, enable, trackLogout, verify }` before the line. If you cannot import a file resource, paste the whole file inside a `<script>` block instead.

### A.2 Entry link

1. Give users this address as their link to mail (portal, bookmark, intranet):

   ```
   https://<SERVER>/loginaudit.nsf/LoginLanding?OpenAgent&next=/verse
   ```

2. Not signed in: Domino shows your normal login form, then returns to the agent, which records the sign-in and opens `/verse` *(verify on your Domino version)*. Already signed in: recorded, then `/verse`.
3. Limit: users who start from another address (for example a bookmark to their mail file) are not recorded. Combine with A.1 or A.3 where possible.

### A.3 Field formula

1. Copy and map the form as in A.1 point 3.
2. Open the copy, find the field `RedirectTo` (often hidden: **View > Show > Hidden Text**), open its formula. Copy the existing formula into a text file as a backup.
3. Replace it with this, pasting the old formula where it says `<the field's existing formula>`:

   ```
   _orig := <the field's existing formula>;
   _landing := "/loginaudit.nsf/LoginLanding?OpenAgent";
   _path := @If(@Contains(_orig; "://"); "/" + @Right(@Right(_orig; "://"); "/"); _orig);
   @If(@Contains(@LowerCase(_orig); "loginlanding"); _orig;
       _path = "" | _path = "/"; _landing;
       _landing + "&next=" + @URLEncode("UTF-8"; _path))
   ```

4. Save, `tell http restart`. Check: private window, page source contains `RedirectTo` with `/loginaudit.nsf/LoginLanding?OpenAgent&next=`.

A.2 and A.3 do not check that the agent exists: set them up only after Step 10 answers correctly.

## B. Exact sign-out time from your own pages

The sign-out time (and so the time spent) is exact only when the user signs out through the `LogoutLanding` agent. Already done for you: the **Sign out** button in Login Activity.

| Where users sign out | What to do |
|---|---|
| Login Activity window | nothing |
| Your portal / intranet pages | point the sign-out link to `https://<SERVER>/loginaudit.nsf/LogoutLanding?OpenAgent&next=/` (`next` = page after sign-out, same site only) |
| Pages that include `loginaudit-hook.js` (A.1) | nothing: clicks on `?Logout` links go through the agent automatically |
| HCL Verse's own sign-out menu | not tracked. Those sessions end after `SESSION_IDLE_MIN` minutes without activity, or at the next sign-in, and their time spent is shown as approximate *(verify whether your Verse version can use another logout address)* |

A sign-out link can be opened from another site; the only effect is that the user is signed out.

## C. Install with the automatic installer (instead of Steps 2, 3, 5, 6, 7, 11)

`installer\Agent0_Installer_DXL.lss` creates `loginaudit.nsf` with the access control of Step 3, and imports the library, agents, views, forms and the two file resources `LoginActivityViewer.html` and `loginaudit-hook.js` in one run. The list comes from `nsf\MANIFEST.txt`. You then continue with Step 4 and Step 8.

1. Notes client > **File > Application > New**: *Server* **Local**, *Title* `Installer scratch`, *File name* `installer_scratch.nsf`, template **-Blank-** > **OK**. (Only a container for the installer.)
2. Designer > `installer_scratch.nsf` > **Code > Agents > New Agent**: *Name* `Installer`, *Type* **LotusScript**. Properties: *Trigger* **On event > Action menu selection**, *Target* **None**.
3. Paste all of `installer\Agent0_Installer_DXL.lss` (as in Step 5 point 4). Save; no errors.
4. In *(Declarations)* set (keep the quotes):

| Line | Set to |
|---|---|
| `TARGET_SERVER` | `<SERVER_NAME>` |
| `TARGET_FILE` | `loginaudit.nsf` (leave) |
| `REPO_FOLDER` | `<REPO_FOLDER>` (the folder that contains `nsf`) |
| `SIGNER_ID` | the signing ID's full name |
| `INSTALL_MODE` | `CHECK` |

   Leave all other lines. Save.
5. Notes client > open `installer_scratch.nsf` > **Actions > Installer**. Expected on a first install: `CHECK ONLY - nothing was changed.` and `NOT FOUND` for `loginaudit.nsf` (correct: it does not exist yet). If it **finds** a `loginaudit.nsf`, someone created it already: use `UPDATE` in point 6 instead of `NEW`.
6. Set `INSTALL_MODE` to `NEW`, save, run **Actions > Installer** again. Read the confirmation, answer **Yes**.
7. Expected final report: `Installer finished and VERIFIED.`, `Forms: 2 of 2`, `Views: 4 of 4`, `Script libraries: 1 of 1`, `Agents: 6 of 6`, `File resources: 2 of 2`, and `ACL: -Default- = Reader, Anonymous = Reader`. If only the file resources fail (*Stage 3 (file resources) failed*), everything else is installed: import the two files by hand (Step 11, A.1 point 1) and send the logs `installer_resource*.log` from `<REPO_FOLDER>` to the package maintainer. (The installer first imports with `mimetype` and `charset` attributes; if Domino rejects that, it retries with the minimal `<fileresource name><filedata>` form and says so in the report.) *(verify: stage 3 has not yet been run on a server)* A message `imported WITH WARNINGS` means a compile error: the log `<REPO_FOLDER>\installer_*.log` names it.
8. Set the three settings of Step 5 point 5 in `LoginAuditLib`, save. Continue with **Step 4**, then **Steps 8, 9, 10**, the check in **Step 11 point 4**, then Steps 12 to 15.
9. Delete `installer_scratch.nsf` afterwards.

The installer never touches `domcfg.nsf` or `names.nsf`, never imports documents and never changes a login form. For later releases run it with `INSTALL_MODE = "UPDATE"` (R5).

## D. Login page extras

All in the `DominoLoginConfig` block of your copy of `DominoEmbeddedForm.html`. After a change: paste the file into `LoginFormBranded` again (Step 12c points 3 to 7) and `tell http restart`.

| Extra | How |
|---|---|
| **Logo** | Designer > `loginaudit.nsf` > **Resources > Files** > import `logo.png` (PNG, JPG or GIF, no SVG). Set `logoUrl: "/loginaudit.nsf/logo.png",` (Anonymous can read `loginaudit.nsf`, so the picture shows before sign-in) |
| **Picture on the left** | Import a JPG (about 1600×1200, under 300 KB) into `loginaudit.nsf` as file resource, e.g. `login-hero.jpg`. In `showcase` set `heroImageUrl: "/loginaudit.nsf/login-hero.jpg",`. Missing or broken picture → the gradient is shown |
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
- **OIDC / SAML:** these sign-ins do not use the login form, so nothing is recorded by default. Make the address users start from (or the identity provider's return address) `https://<SERVER>/loginaudit.nsf/LoginLanding?OpenAgent&next=/verse` (A.2) *(verify with your setup)*.

## H. Forms to open records in Notes

Reviewers can read everything in the views. To open a record (for example to set `ReviewStatus` to `CLOSED`) create two forms:

1. Designer > `loginaudit.nsf` > **Forms > New Form**, save as **`LoginEvent`**. Add fields (**Create > Field**), all *Editable*:

| Field type | Field names |
|---|---|
| Text | `UserCanonical`, `UserCommon`, `LoginTimeUTC`, `IP`, `RemoteAddr`, `ForwardedFor`, `UserAgent`, `Browser`, `OS`, `DeviceType`, `DeviceKey`, `AccessSource`, `AuthMethod`, `FirstLogin`, `NewIP`, `NewDevice`, `EndReason`, `LogoutTimeUTC`, `NotMeFlag`, `ReviewStatus` |
| Date/Time | `LoginTime`, `LastSeen`, `EndTime`, `NotMeTime` |
| Number | `Heartbeats`, `DurationSec` |
| Readers | `Readers` |
| Text, *Computed when composed*, formula `"LoginEvent"` | `Form` |

2. Form **`AuditError`**: Date/Time `ErrWhen`; Text `Agent`, `ErrMsg`; Number `ErrNum`, `ErrLine`; Readers `Readers`; Text computed when composed `Form` = `"AuditError"`.
3. Sign both with the signing ID (Step 8).

## I. Everything in `domcfg.nsf` (not recommended), and moving from 4.2.x

### I.1 Why not `domcfg.nsf`

Versions 4.0 to 4.2.2 put the tracking into `domcfg.nsf`. That works, but `domcfg.nsf` is a system database that inherits its design from `domcfg5.ntf`: a design refresh or *Replace Design* (for example after a server upgrade) can remove the agents, views and library, and tracking silently stops. Use it only when you cannot create a new database.

### I.2 Install into `domcfg.nsf` anyway

1. Skip Step 2. In Step 3 use `domcfg.nsf`: add the signing ID and `LocalDomainAdmins` as in the table; leave `-Default-` and `Anonymous` at **Reader** or higher (never lower them: the login form must load). Do not change any other entry.
2. Do Steps 5 to 11 in `domcfg.nsf` instead of `loginaudit.nsf`. (Installer: `TARGET_FILE = "domcfg.nsf"`, `INSTALL_MODE = "UPDATE"`; it only adds the two ACL entries.)
3. On **every** element you created (library, 6 agents, 4 views, file resources): properties > tab **Design** > tick **Prohibit design refresh or replace to modify** *(verify)*. Sign again (Step 8).
4. Change these addresses from `/loginaudit.nsf/...` to `/domcfg.nsf/...`:

| Where | Value |
|---|---|
| Login page (Step 12b) | `landingUrl: "/domcfg.nsf/LoginLanding?OpenAgent",` |
| Script line (A.1) | `src="/domcfg.nsf/loginaudit-hook.js"` and `data-landing="/domcfg.nsf/LoginLanding?OpenAgent" data-logout="/domcfg.nsf/LogoutLanding?OpenAgent"` |
| Entry link (A.2), formula (A.3), sign-out links (B) | `/domcfg.nsf/LoginLanding?OpenAgent`, `/domcfg.nsf/LogoutLanding?OpenAgent` |
| Verse (Step 13) | `"link": "https://<SERVER>/domcfg.nsf/LoginActivityViewer.html"` |
| Checks (Step 10) | `/domcfg.nsf/...?OpenAgent&probe=1` |

### I.3 Moving from 4.0 to 4.2.2 (tracking in `domcfg.nsf`) to `loginaudit.nsf`

1. Do Part 1 Steps 2 to 11 (or Part 2 C) to build `loginaudit.nsf`. Step 10 must answer correctly for `/loginaudit.nsf/...`.
2. Switch the addresses users go through:
   - Branded page: paste the 4.3 `DominoEmbeddedForm.html` with your settings (Step 12b, 12c points 3 to 7). Its default is already `/loginaudit.nsf/LoginLanding?OpenAgent`. If your logo or picture is in `domcfg.nsf`, either keep `logoUrl` / `heroImageUrl` as they are or import them into `loginaudit.nsf` and change the addresses.
   - Script line (A.1): import the 4.3 `loginaudit-hook.js` into `loginaudit.nsf` and change the line to `src="/loginaudit.nsf/loginaudit-hook.js"`. Remove any `data-landing` / `data-logout` that still point to `domcfg.nsf`.
   - A.2, A.3, B: change `/domcfg.nsf/` to `/loginaudit.nsf/`.
   - Verse: Step 13 with the `loginaudit.nsf` link.
3. `tell http restart`, then Step 14.
4. Old records: they stay in `domcfg.nsf`. To keep them visible in Login Activity, copy them: Notes client > `domcfg.nsf` > **View > Go To** > `(Sessions)` *(you need to be in `LocalDomainAdmins` to see them)* > **Edit > Select All**, **Edit > Copy** > open `loginaudit.nsf` > same view > **Edit > Paste** *(verify that the reader lists are kept)*.
5. When everything works: Designer > `domcfg.nsf`: delete the 6 agents, `LoginAuditLib`, the 4 views, forms `LoginEvent` / `AuditError`, file resources `LoginActivityViewer.html` and `loginaudit-hook.js`. Keep `LoginFormBranded` and its mapping. The old records in `domcfg.nsf` are deleted only if you delete them (privacy owner decides; deleting is permanent).

**Coming from version 3.x** (already `loginaudit.nsf`): run the installer with `INSTALL_MODE = "UPDATE"` (Part 2 C), import the 4.3 `loginaudit-hook.js` and viewer into `loginaudit.nsf`, check the ACL against Step 3 (`Anonymous` must now be **Reader**), and put the login form into `domcfg.nsf` (Step 12).

## J. Diagnostics

1. Designer > `LoginLanding` > *(Declarations)*: `Const DIAG_MODE = True`. Save, sign (Step 8).
2. Sign in, then open `https://<SERVER>/loginaudit.nsf/LoginLanding?OpenAgent`. The page shows what the server sees: *Remote_User* (must be your name), *Caller (canonical)*, *Remote_Addr*, *X-Forwarded-For*, *Client IP (computed)*, *EffectiveUserName* (shows the signing ID; that is correct).
3. Set `DIAG_MODE = False` again, save, sign. Never leave it on.

---

# Part 3. Reference

## R1. How it works

```
Browser --POST /names.nsf?Login (login form)--> Domino checks the password [+ TOTP]
        <-- redirect: RedirectTo = /loginaudit.nsf/LoginLanding?OpenAgent&next=/verse
Browser --> LoginLanding agent   identity = Remote_User set by the server (not by the browser)
                                 writes a LoginEvent document: server time, IP, browser,
                                 access source, new-IP / new-device flags
        <-- redirect to /verse
Verse > More > Login Activity --> /loginaudit.nsf/LoginActivityViewer.html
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
| Each record has a reader list (the user + `LocalDomainAdmins`) | users see only their own sign-ins, although `Anonymous` can read `loginaudit.nsf` |
| Server time; browser details parsed on the server | browser clocks and fields can be changed by the user |
| Agents run as the signing ID, never as the web user | users only need Reader access |
| `next` addresses are checked on the server (same site only) | no redirect to foreign sites |
| The login page and the script line ask the agent `&probe` first and accept only its own answer `{"ok":true}` | a missing agent, an error page or a closed database never blocks sign-in |
| `PurgeLoginAudit` refuses to run when opened from a browser | it runs on schedule only |

**Why a separate database.** `domcfg.nsf` is a system database: it inherits its design from `domcfg5.ntf`, and a design refresh or replace (for example after a server upgrade) can remove elements added to it. `loginaudit.nsf` has no template, so nothing outside your control changes its design; it can also be backed up, given its own access control, upgraded and removed without touching sign-in. Only the login form must be in `domcfg.nsf` (Step 12), protected by *Prohibit design refresh or replace to modify*.

**Several servers.** Records are written on the server where the user signs in. Create a replica of `loginaudit.nsf` on each server users sign in to (Domino Administrator > *Files* > select `loginaudit.nsf` > **Replication > New Replica**) so Login Activity shows every sign-in wherever it happened, and put the same `LoginFormBranded` and mapping into each server's `domcfg.nsf` (it usually replicates by itself).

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

**Login page** (`DominoLoginConfig`): Step 12b and Part 2 D. Tracking part:

```javascript
features: { enableLoginAudit: true, /* ... */ },
loginAudit: {
    enable: true,
    landingUrl: "/loginaudit.nsf/LoginLanding?OpenAgent",
    defaultNext: "/verse",
    verifyAgent: true      // ask the agent first; while it is missing, sign in without tracking
},
```

## R3. Full test plan

Two test users (A, B), two browsers. Record each result.

| # | Test | Expected |
|---|---|---|
| 1 | Sign in via the login page as A | Lands on `/verse`; 1 new record for A with your IP, correct browser/OS, `FirstLogin=1`, `NewIP=0`, `NewDevice=0`, server time |
| 2 | Reload `/loginaudit.nsf/LoginLanding?OpenAgent&next=/verse` within 15 s | No second record |
| 3 | Sign in as A from a second browser | New record, `NewDevice=1` |
| 4 | Sign in as A with a wrong password | **No** record |
| 5 | Login Activity as A | A's records, newest first, *This device* on the current one; nothing of B |
| 6 | Same as B | Only B's records |
| 7 | `GetLoginHistory?OpenAgent` while signed out | `{"ok":false,"reason":"auth","events":[]}` |
| 8 | `LoginLanding?OpenAgent&next=https://evil.example` (signed in); also `next=//evil.example`, `next=/%5Cevil` | Goes to `/verse`, never the foreign site |
| 9 | `…/Heartbeat?OpenAgent` in the address bar | `{"ok":false,"reason":"bad_request"}` |
| 10 | Login Activity open 3+ min, **Refresh** | Current row: "Still signed in / Active now", time spent "≈ N min / So far" |
| 11 | F12 console: `fetch('/loginaudit.nsf/Heartbeat?OpenAgent&end=1',{method:'POST',headers:{'X-Requested-With':'LoginAudit'},credentials:'same-origin'}).then(r=>r.text()).then(console.log)` | `"state":"ended"`; after Refresh the row shows a sign-out time |
| 12 | **This wasn't me** on an A record | Flagged; in `(NotMeReports)` with `ReviewStatus=OPEN`; mail if `SECURITY_MAILBOX` set |
| 13 | As B, `POST NotMe` with an A record's UNID | `{"ok":false,"reason":"not_found"}` |
| 14 | `POST NotMe` without the `X-Requested-With` header | `bad_request` |
| 15 | Sign in as A with the name in a different case/format | Stored under the canonical name; history found |
| 16 | As B open `/loginaudit.nsf/(LoginsByUser)?OpenView` | No records of A |
| 17 | `PurgeLoginAudit` with `PURGE_DRY_RUN = True` | Log shows counts, nothing deleted |
| 18 | Rename `(LoginsByUser)` temporarily, sign in | User still reaches `/verse`; an `AuditError` record is written. Rename back |
| 19 | 20 quick reloads of the landing address | At most one record per 15 s |
| 20 | A.2: private window, open the entry link | Your login form, then `/verse`; one record |
| 21 | A.1: open a protected address signed out, F12 | `RedirectTo` = `/loginaudit.nsf/LoginLanding?OpenAgent&next=...`; one record after sign-in |
| 22 | A.1 with `data-enable="false"` | `RedirectTo` unchanged; no record |
| 23 | Anonymous: `/loginaudit.nsf/(LoginsByUser)?OpenView` | No records listed |
| 24 | Installer `CHECK` after install (Part 2 C) | `loginaudit.nsf` found, ACL as Step 3, all elements found |
| 25 | Sign in, wait 2 min, **Sign out** in Login Activity, sign in again | Previous row: sign-out time, ~2 min, "Exact"; `EndReason=LOGOUT` |
| 26 | Signed out: `/loginaudit.nsf/LogoutLanding?OpenAgent&next=https://evil.example` | Domino sign-out with `RedirectTo=/`; no record changed |
| 27 | Sign in, close the tab, sign in again in the same browser | Previous row "Ended by a new sign-in" |
| 28 | Sign in, wait longer than `SESSION_IDLE_MIN`, run `PurgeLoginAudit` | Log "Sessions: closed N expired session(s)"; row "Session expired" |
| 29 | A.1 page with a link to `/names.nsf?Logout&RedirectTo=/verse`: click | Goes through `LogoutLanding`; sign-out recorded |
| 30 | `…/LoginLanding?OpenAgent&probe=1` and `…/LogoutLanding?OpenAgent&probe=1`, signed in and out | `{"ok":true,...}`; no record created or ended |
| 31 | Test server only: rename `LoginLanding` to `LoginLanding_off`, new private window, sign in | Sign-in works (no 404), no "sign-ins are recorded" line. Rename back |
| 32 | Browser: `/loginaudit.nsf/PurgeLoginAudit?OpenAgent` | `PurgeLoginAudit runs on schedule only.`; agent log shows no run |
| 33 | Test server only: `Anonymous` **No Access** in `loginaudit.nsf`, new private window, sign in | Sign-in works, no "sign-ins are recorded" line, no record. Set back to Reader |

After test 1 check the server console and `log.nsf` > *Miscellaneous Events*: no agent errors, no "not allowed to run" for the signing ID.

## R4. Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `Error 404 ... Couldn't find design note - LoginLanding` | agent not in `loginaudit.nsf` or name differs; a login form without the agent check sends users there (A.2, A.3, or a page older than 4.2.2) | Step 6 and Step 10. Until fixed: login page `loginAudit.enable: false`, or script line `data-enable="false"` |
| Step 10 shows `Error 500` / "Document is not signed" | not signed by the signing ID, or the signing ID may not run agents | Step 8, Step 4, Step 9 |
| Old login page still shown | mapping not saved, or another mapping for the same site wins, or HTTP not restarted | Step 12d point 5; `tell http restart`; new private window |
| Login page shows no "sign-ins are recorded" line | the page's check of `LoginLanding` failed: agent missing, not signed, or `Anonymous` not Reader in `loginaudit.nsf` | Step 10 addresses in a private window (signed out); Step 3. The result is kept per browser tab: test in a new private window |
| Page text all on one line / shows HTML code | not marked as Pass-Thru HTML | Step 12c point 5 |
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
| Script line: `RedirectTo` not changed | file not found, or form has no password field and does not post to `?Login` | `https://<SERVER>/loginaudit.nsf/loginaudit-hook.js`; F12: `LoginAuditHook.status()` |
| Users always land on `/verse` | form gives no target | expected (`DEFAULT_NEXT`) |
| Installer: version mismatch | installer and files from different releases | use files from the same package |
| Installer: "contains non-ASCII characters" | a `.lss` file was edited with special characters | keep `.lss` files plain ASCII |
| Installer: `imported WITH WARNINGS` | compile error | log `installer_*.log`, fix the first error, run `UPDATE` again |
| Installer: `582 You are not authorized` / cannot create database | your ID may not create databases, or is below Manager in an existing `loginaudit.nsf` | Step 0 checklist; your ID **Manager** in `loginaudit.nsf` |
| Installer: `... already exists. Nothing was changed.` | `INSTALL_MODE = "NEW"` but `loginaudit.nsf` exists | use `UPDATE` |
| Installer: "domcfg.nsf is never created by this installer" | `TARGET_FILE = "domcfg.nsf"` with `NEW` | set `TARGET_FILE = "loginaudit.nsf"` (or Part 2 I.2: `UPDATE`) |
| After an upgrade, settings back to defaults | `LoginAuditLib` replaced | R5 point 3 |

## R5. Upgrade to a new release

1. Back up `loginaudit.nsf`: **File > Application > New Copy** to *Local*, design and documents, with ACL (as Step 12a).
2. Write down your changed settings in `LoginAuditLib` and in the agents (R2): an upgrade replaces them.
3. Replace the code: open each element in Designer, select all, paste the new `.lss` file (Steps 5 and 6). Create any new element the `CHANGELOG.md` lists. (With the installer: Part 2 C with `INSTALL_MODE = "UPDATE"`; it also replaces the two file resources.)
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
3. `domcfg.nsf`: Notes client > **Sign In Form Mappings**: delete the mapping you created (or set its *Target form* back). Designer: delete the form `LoginFormBranded`.
4. `loginaudit.nsf` holds all recorded sign-ins. Deleting it is permanent: make a copy first if they must be kept (privacy owner decides). Then Domino Administrator > *Files* > `loginaudit.nsf` > **Delete** (on every server that has a replica).
5. Remove the signing ID from the server document (Step 4) if it is not used elsewhere.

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
nsf/                        the design that goes INTO loginaudit.nsf
  ScriptLibraries/          LoginAuditLib.lss                        Step 5
  Agents/                   6 agents (*.lss)                          Step 6
  Views/  Forms/            DXL definitions (used by the installer; by hand: Step 7, Part 2 H)
  WebContent/               LoginActivityViewer.html                  Step 11
  MANIFEST.txt              list the installer imports (F form, V view, L library, A agent, R file resource)
installer/                  Agent0_Installer_DXL.lss                  Part 2 C
domcfg/                     login page files (the folder name is historical)
                            DominoEmbeddedForm.html    -> form in domcfg.nsf          Step 12 (readable source)
                            DominoEmbeddedForm.min.html  same page, smaller            Part 2 D
                            loginaudit-hook.js         -> file in loginaudit.nsf      Part 2 A.1
verse/                      applications.json, merge-snippet.json     Step 13
tools/                      checks and build scripts (Python): lint_lss.py, validate_dxl.py,
                            validate_verse.py, build_login_page.py, build_docs.py, bump-version.sh
docs/screenshots/           pictures of the login page and Login Activity
README.md  Deployment.md  Deployment.html  CHANGELOG.md  VERSION
```

**For developers.** Code lives only in the `.lss` files; the installer builds the agent and library DXL from them at install time. `nsf/MANIFEST.txt` lists what is imported (`F` form, `V` view, `L` library, `A` agent, `R` file resource; the extension sets the MIME type). File resources are read as bytes (`NotesStream.Open(path, "binary")`), base64-encoded with `NotesMIMEEntity` and imported as `<fileresource name=... mimetype=... charset=...><filedata>`; if that is rejected, again as the minimal `<fileresource name=...><filedata>`, then looked up again by `$TITLE` among design notes whose `$Flags` contain `g`. Rules checked by `tools/validate_dxl.py`: `<run>` holds plain text only; no whitespace between tags inside `par`, `field`, `code`, `column`; field types `text`, `number`, `datetime`, `names`, `keyword`, `richtext`, `readers`. `.lss` files must be ASCII and `Sub` / `Function` / `End` lines start in column 1 (`tools/lint_lss.py`). Before a release: `python3 tools/lint_lss.py .`, `python3 tools/validate_dxl.py nsf`, `python3 tools/validate_verse.py`, then `bash tools/bump-version.sh X.Y.Z`, a `CHANGELOG.md` entry, and `bash tools/github-sync.sh -m "release: vX.Y.Z"`.

**Verse extension details** (`verse/applications.json`, per HCL's [Extension Points](https://opensource.hcltechsw.com/Verse-Extension-Documentation/docs/extension-points/) and [Domino Server Deployment](https://opensource.hcltechsw.com/Verse-Extension-Documentation/docs/domino-server-deployment/)): `type` `com.ibm.action.link`, `id` `domino-login-activity`, `path` `com.ibm.navbar.order.96500` (96000–96999 = *More* menu), `title` `Login Activity`, `payload.link` absolute address of `LoginActivityViewer.html`, `payload.window_features` `width=1040,height=720,resizable=yes,scrollbars=yes`. Verse re-reads `applications.json` periodically, so later edits to the file need no restart; changes to the `notes.ini` lines do. HTTP provider instead of a local file: `VOP_Extensibility_Data_Provider_Name=httpDataProvider` and `VOP_Extensibility_Applications_Json_URL=https://<SERVER>/<path>/applications.json`.
