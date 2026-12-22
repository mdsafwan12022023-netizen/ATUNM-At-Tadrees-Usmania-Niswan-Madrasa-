import { ERP_BUILD_TAG } from '../buildInfo';
import { buildZipArchive, triggerBlobDownload } from './zipBuilder';

async function fetchBinaryAsset(path: string): Promise<Uint8Array> {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`Failed to load icon asset: ${path}`);
  }
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

function toCrlf(text: string): string {
  return text.replace(/\r?\n/g, '\r\n');
}

function sanitizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return typeof window !== 'undefined' ? window.location.origin : 'https://localhost:3000';
}

export class ApkPackagingError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

export async function downloadDirectAndroidApk(
  targetUrlRaw: string,
  appName = 'At-Tadrees Usmania Niswan Madrasa ERP',
  shortName = 'Madrasa ERP'
): Promise<void> {
  const targetUrl = sanitizeUrl(targetUrlRaw);
  const res = await fetch('/api/package/android-apk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetUrl, appName, shortName }),
  });

  if (!res.ok) {
    let errBody: { code?: string; error?: string } = {};
    try {
      errBody = (await res.json()) as { code?: string; error?: string };
    } catch {
      // ignore parse failure
    }
    throw new ApkPackagingError(
      errBody.error || 'Could not generate Android APK package.',
      errBody.code
    );
  }

  const contentType = res.headers.get('content-type') || '';
  const buf = new Uint8Array(await res.arrayBuffer());
  const isApk = contentType.includes('android.package-archive');
  triggerBlobDownload(
    buf,
    isApk ? 'Madrasa-ERP.apk' : 'Madrasa-ERP-Android-APK.zip',
    isApk ? 'application/vnd.android.package-archive' : 'application/zip'
  );
}

export async function downloadWindowsDesktopKit(
  targetUrlRaw: string,
  appTitle = 'At-Tadrees Madrasa ERP'
) {
  const targetUrl = sanitizeUrl(targetUrlRaw);
  const safeTitle = appTitle.replace(/["<>|:*?\\/]/g, '').trim() || 'Madrasa ERP';

  const [icoBytes, png512Bytes] = await Promise.all([
    fetchBinaryAsset('/app-icon.ico'),
    fetchBinaryAsset('/pwa-512x512.png'),
  ]);

  // Native Windows GUI Setup Wizard (.hta) — checks live /api/version, isolates clean profile, preserves IndexedDB offline login
  const guiInstallerHta = toCrlf(`<!DOCTYPE html>
<html>
<head>
<meta http-equiv="X-UA-Compatible" content="IE=10" />
<meta charset="UTF-8" />
<title>${safeTitle} - Windows Setup (v${ERP_BUILD_TAG})</title>
<HTA:APPLICATION
  ID="MadrasaErpSetup"
  APPLICATIONNAME="${safeTitle} Setup"
  ICON="MadrasaERP.ico"
  BORDER="dialog"
  BORDERSTYLE="normal"
  CAPTION="yes"
  MAXIMIZEBUTTON="no"
  MINIMIZEBUTTON="yes"
  SHOWINTASKBAR="yes"
  SINGLEINSTANCE="yes"
  SYSMENU="yes"
  SCROLL="no"
/>
<style>
  * { box-sizing: border-box; font-family: "Segoe UI", Tahoma, sans-serif; }
  html, body { margin: 0; padding: 0; background: #f1f5f9; color: #0f172a; height: 100%; overflow: hidden; }
  .header { background: #0f766e; color: #ffffff; padding: 16px 22px; }
  .header h1 { margin: 0; font-size: 17px; font-weight: 700; }
  .header p { margin: 4px 0 0; font-size: 12px; color: #ccfbf1; }
  .body { padding: 16px 22px; }
  .card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px 14px; margin-bottom: 12px; }
  .label { font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 5px; }
  .url-row { display: flex; gap: 8px; align-items: center; }
  input[type="text"] { flex: 1; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 7px; font-size: 12px; font-family: Consolas, monospace; color: #0f172a; }
  .btn-mini { padding: 7px 11px; border-radius: 7px; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; font-size: 11px; font-weight: 700; cursor: pointer; }
  .btn-mini:hover { background: #e2e8f0; }
  .ver-badge { margin-top: 8px; padding: 7px 10px; border-radius: 7px; font-size: 11px; font-weight: 600; }
  .ver-ok { background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; }
  .ver-warn { background: #fffbeb; border: 1px solid #fcd34d; color: #92400e; }
  .ver-info { background: #eff6ff; border: 1px solid #93c5fd; color: #1e40af; }
  .radio-opt { display: block; font-size: 12px; margin-top: 6px; color: #1e293b; cursor: pointer; }
  .status { border-radius: 8px; padding: 10px 12px; font-size: 12px; margin-bottom: 12px; display: none; line-height: 1.45; }
  .status.ok { display: block; background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; }
  .status.err { display: block; background: #fff1f2; border: 1px solid #fda4af; color: #9f1239; }
  .actions { display: flex; gap: 8px; }
  button.act { cursor: pointer; border-radius: 8px; font-size: 12px; font-weight: 700; padding: 10px 14px; border: none; }
  .btn-primary { flex: 1.5; background: #0f766e; color: #ffffff; }
  .btn-primary:hover { background: #115e59; }
  .btn-secondary { flex: 1; background: #e2e8f0; color: #334155; }
  .btn-secondary:hover { background: #cbd5e1; }
  .foot { padding: 0 22px 12px; font-size: 11px; color: #64748b; }
</style>
<script type="text/javascript">
  var APP_TITLE = ${JSON.stringify(safeTitle)};
  var EXPECTED_TAG = ${JSON.stringify(ERP_BUILD_TAG)};
  var INITIAL_URL = ${JSON.stringify(targetUrl)};

  function initWindow() {
    try {
      window.resizeTo(620, 520);
      window.moveTo((screen.availWidth - 620) / 2, (screen.availHeight - 520) / 2);
    } catch (e) {}
    var urlInput = document.getElementById("urlInput");
    urlInput.value = INITIAL_URL;
    if (INITIAL_URL.indexOf("ais-dev-") !== -1) {
      document.getElementById("modeActive").checked = true;
    } else {
      document.getElementById("modeDedicated").checked = true;
    }
    checkTargetVersion();
  }

  function getCleanUrl() {
    var raw = String(document.getElementById("urlInput").value || INITIAL_URL);
    while (raw.length > 0 && raw.charAt(0) <= " ") raw = raw.slice(1);
    while (raw.length > 0 && (raw.charAt(raw.length - 1) <= " " || raw.charAt(raw.length - 1) === "/")) {
      raw = raw.slice(0, -1);
    }
    return raw;
  }

  function showStatus(isOk, msg) {
    var box = document.getElementById("statusBox");
    box.className = isOk ? "status ok" : "status err";
    box.innerText = msg;
  }

  function checkTargetVersion() {
    var badge = document.getElementById("verBadge");
    var cleanUrl = getCleanUrl();
    badge.className = "ver-badge ver-info";
    badge.innerText = "Checking live app version at " + cleanUrl + "...";
    try {
      var xhr = new ActiveXObject("MSXML2.ServerXMLHTTP.6.0");
      xhr.setTimeouts(3500, 3500, 3500, 3500);
      xhr.open("GET", cleanUrl + "/api/version?t=" + (new Date().getTime()), false);
      xhr.send();
      if (xhr.status === 200) {
        var txt = xhr.responseText || "";
        if (txt.indexOf(EXPECTED_TAG) !== -1) {
          badge.className = "ver-badge ver-ok";
          badge.innerText = "Verified Latest Build (v" + EXPECTED_TAG + "): Full Edit Popup, Audio/Video Calls & Offline Sync Active.";
          return;
        }
        badge.className = "ver-badge ver-warn";
        badge.innerText = "Warning: This URL is serving an OLDER snapshot! Re-publish/Share your app in AI Studio first so Desktop shows Full Edit & Audio/Video Calls.";
        return;
      }
      badge.className = "ver-badge ver-info";
      badge.innerText = "Private preview or login-protected URL (HTTP " + xhr.status + "). Choose Active Browser Profile below so your session loads.";
    } catch (e) {
      badge.className = "ver-badge ver-info";
      badge.innerText = "Could not pre-check URL directly (private preview or firewall). If using a preview URL, choose Active Browser Profile.";
    }
  }

  function findBrowser(fso) {
    var candidates = [
      "%ProgramFiles(x86)%\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe",
      "%ProgramFiles%\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe",
      "%ProgramFiles%\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe",
      "%ProgramFiles(x86)%\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe",
      "%LocalAppData%\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe"
    ];
    var shell = new ActiveXObject("WScript.Shell");
    for (var i = 0; i < candidates.length; i++) {
      var resolved = shell.ExpandEnvironmentStrings(candidates[i]);
      if (fso.FileExists(resolved)) return resolved;
    }
    return null;
  }

  function getScriptDir(fso) {
    var rawPath = decodeURIComponent(window.location.pathname || "");
    if (rawPath.charAt(0) === "/" && rawPath.charAt(2) === ":") {
      rawPath = rawPath.slice(1);
    }
    rawPath = rawPath.split("/").join("\\\\");
    return fso.GetParentFolderName(rawPath);
  }

  function safeDeleteFolder(fso, folderPath) {
    try {
      if (fso.FolderExists(folderPath)) {
        fso.DeleteFolder(folderPath, true);
      }
    } catch (e) {}
  }

  function clearHttpAndSwCacheOnly(fso, profileDir) {
    // Only clear HTTP & Service Worker script caches; NEVER touch IndexedDB so offline Gmail auth & local data remain intact!
    var def = profileDir + "\\\\Default";
    safeDeleteFolder(fso, def + "\\\\Cache");
    safeDeleteFolder(fso, def + "\\\\Code Cache");
    safeDeleteFolder(fso, def + "\\\\GPUCache");
    safeDeleteFolder(fso, def + "\\\\Service Worker\\\\CacheStorage");
    safeDeleteFolder(fso, def + "\\\\Service Worker\\\\ScriptCache");
  }

  function clearCacheOnly() {
    try {
      var fso = new ActiveXObject("Scripting.FileSystemObject");
      var shell = new ActiveXObject("WScript.Shell");
      var appDir = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") + "\\\\MadrasaERP";
      clearHttpAndSwCacheOnly(fso, appDir + "\\\\Profile");
      clearHttpAndSwCacheOnly(fso, appDir + "\\\\DesktopProfile_v2");
      showStatus(true, "Cleared stale HTTP & Service Worker caches while keeping saved offline login intact.");
    } catch (err) {
      showStatus(false, "Cache cleanup error: " + (err && err.message ? err.message : String(err)));
    }
  }

  function installDesktopApp() {
    try {
      var fso = new ActiveXObject("Scripting.FileSystemObject");
      var shell = new ActiveXObject("WScript.Shell");
      var browserExe = findBrowser(fso);
      if (!browserExe) {
        showStatus(false, "Microsoft Edge or Google Chrome was not found on this PC.");
        return;
      }

      var cleanUrl = getCleanUrl();
      var useDedicated = document.getElementById("modeDedicated").checked;
      var localAppData = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%");
      var appDir = localAppData + "\\\\MadrasaERP";
      var profileDir = appDir + "\\\\DesktopProfile_v2";
      if (!fso.FolderExists(appDir)) fso.CreateFolder(appDir);
      if (useDedicated && !fso.FolderExists(profileDir)) fso.CreateFolder(profileDir);

      clearHttpAndSwCacheOnly(fso, appDir + "\\\\Profile");
      clearHttpAndSwCacheOnly(fso, profileDir);

      var srcDir = getScriptDir(fso);
      var srcIco = srcDir + "\\\\MadrasaERP.ico";
      var destIco = appDir + "\\\\MadrasaERP.ico";
      if (fso.FileExists(srcIco)) {
        fso.CopyFile(srcIco, destIco, true);
      }

      var launchArgs = useDedicated
        ? '--app="' + cleanUrl + '" --user-data-dir="' + profileDir + '" --class="MadrasaERP" --enable-features=WebRTC'
        : '--app="' + cleanUrl + '" --class="MadrasaERP" --enable-features=WebRTC';

      var desktopDir = shell.SpecialFolders("Desktop");
      var programsDir = shell.SpecialFolders("Programs");
      var targets = [desktopDir, programsDir];
      for (var i = 0; i < targets.length; i++) {
        var lnkPath = targets[i] + "\\\\" + APP_TITLE + ".lnk";
        var sc = shell.CreateShortcut(lnkPath);
        sc.TargetPath = browserExe;
        sc.Arguments = launchArgs;
        if (fso.FileExists(destIco)) {
          sc.IconLocation = destIco + ",0";
        }
        sc.WorkingDirectory = appDir;
        sc.Description = APP_TITLE + " (v" + EXPECTED_TAG + ")";
        sc.Save();
      }

      showStatus(true, "Installed v" + EXPECTED_TAG + " Desktop & Start Menu shortcuts cleanly! Launching app...");
      shell.Run('"' + browserExe + '" ' + launchArgs, 1, false);
    } catch (err) {
      showStatus(false, "Installation error: " + (err && err.message ? err.message : String(err)));
    }
  }

  function uninstallDesktopApp() {
    try {
      var fso = new ActiveXObject("Scripting.FileSystemObject");
      var shell = new ActiveXObject("WScript.Shell");
      var targets = [shell.SpecialFolders("Desktop"), shell.SpecialFolders("Programs")];
      for (var i = 0; i < targets.length; i++) {
        var lnkPath = targets[i] + "\\\\" + APP_TITLE + ".lnk";
        if (fso.FileExists(lnkPath)) fso.DeleteFile(lnkPath, true);
      }
      showStatus(true, "Desktop and Start Menu shortcuts removed.");
    } catch (err) {
      showStatus(false, "Uninstall error: " + (err && err.message ? err.message : String(err)));
    }
  }
</script>
</head>
<body onload="initWindow()">
  <div class="header">
    <h1>${safeTitle} — Desktop Setup (v${ERP_BUILD_TAG})</h1>
    <p>Verified Windows Graphical Installer (Zero Terminal)</p>
  </div>
  <div class="body">
    <div class="card">
      <div class="label">Application Target URL</div>
      <div class="url-row">
        <input type="text" id="urlInput" />
        <button class="btn-mini" onclick="checkTargetVersion()">Verify URL</button>
      </div>
      <div id="verBadge" class="ver-badge ver-info">Initializing check...</div>
    </div>
    <div class="card">
      <div class="label">Browser Profile Mode</div>
      <label class="radio-opt">
        <input type="radio" name="profMode" id="modeDedicated" value="dedicated" />
        <strong>Dedicated Standalone Profile</strong> (Recommended for public/published URL; isolates cache)
      </label>
      <label class="radio-opt">
        <input type="radio" name="profMode" id="modeActive" value="active" />
        <strong>Active Edge/Chrome Profile</strong> (Use if installing private preview URL)
      </label>
    </div>
    <div id="statusBox" class="status"></div>
    <div class="actions">
      <button class="act btn-primary" onclick="installDesktopApp()">Install &amp; Launch Latest</button>
      <button class="act btn-secondary" onclick="clearCacheOnly()">Clear Cache</button>
      <button class="act btn-secondary" onclick="uninstallDesktopApp()">Uninstall</button>
    </div>
  </div>
  <div class="foot">Runs natively in Windows GUI without opening Command Prompt. Preserves offline login data.</div>
</body>
</html>
`);

  const electronPackageJson = JSON.stringify(
    {
      name: 'madrasa-erp-desktop',
      version: '1.0.0',
      description: 'At-Tadrees Usmania Niswan Madrasa ERP Desktop Setup',
      main: 'main.js',
      scripts: {
        start: 'electron .',
        'build:exe': 'electron-builder --win nsis',
      },
      devDependencies: {
        electron: '^33.2.0',
        'electron-builder': '^25.1.8',
      },
      build: {
        appId: 'com.attadrees.madrasaerp.desktop',
        productName: safeTitle,
        directories: {
          output: 'dist-exe',
        },
        files: ['main.js', 'icon.ico', 'icon.png'],
        win: {
          target: [
            {
              target: 'nsis',
              arch: ['x64'],
            },
          ],
          icon: 'icon.ico',
        },
        nsis: {
          oneClick: false,
          allowToChangeInstallationDirectory: true,
          createDesktopShortcut: true,
          createStartMenuShortcut: true,
          shortcutName: safeTitle,
          artifactName: 'Madrasa-ERP-Setup-${version}.exe',
        },
      },
    },
    null,
    2
  );

  const electronMainJs = `const { app, BrowserWindow, session, shell } = require('electron');
const path = require('path');

const TARGET_URL = ${JSON.stringify(targetUrl)};

app.commandLine.appendSwitch('enable-features', 'WebRTC');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: ${JSON.stringify(safeTitle)},
    icon: path.join(__dirname, 'icon.ico'),
    autoHideMenuBar: true,
    backgroundColor: '#0f172a',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  const allowedPermissions = new Set(['media', 'mediaKeySystem', 'display-capture', 'clipboard-read', 'notifications']);
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return allowedPermissions.has(permission);
  });
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowedPermissions.has(permission));
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const isAuthPopup =
      url.includes('accounts.google.com') ||
      url.includes('firebaseapp.com') ||
      url.includes('googleapis.com') ||
      url.startsWith(TARGET_URL);

    if (isAuthPopup) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
          },
        },
      };
    }

    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-fail-load', (_e, errorCode) => {
    if (errorCode === -3) return;
    const retryHtml = \`
      <!doctype html>
      <html>
      <body style="font-family:sans-serif;background:#0f172a;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;">
        <div style="max-width:420px;padding:24px;border:1px solid #334155;border-radius:16px;background:#1e293b;">
          <h2 style="margin-top:0;">Connection Required</h2>
          <p style="color:#cbd5e1;font-size:14px;">Unable to reach ${targetUrl}. Please check your internet connection and retry.</p>
          <button onclick="location.href='\${TARGET_URL}'" style="margin-top:12px;padding:10px 20px;border:none;border-radius:8px;background:#0f766e;color:#fff;font-weight:bold;cursor:pointer;">Retry</button>
        </div>
      </body>
      </html>
    \`;
    mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(retryHtml));
  });

  session.defaultSession.clearCache().catch(() => {}).finally(() => {
    mainWindow.loadURL(TARGET_URL);
  });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;

  const buildExeBat = toCrlf(`@echo off
chcp 65001 >nul
cd /d "%~dp0"
call npm install
call npx electron-builder --win nsis
start "" "%~dp0dist-exe"
pause
`);

  const readmeTxt = toCrlf(`============================================================
  ${safeTitle} - Windows Desktop Installation Guide
============================================================

Target App URL: ${targetUrl}

GUI INSTALLATION (NO TERMINAL / NO EXTRA SOFTWARE):
1. Extract this ZIP folder anywhere on your Windows PC.
2. Double-click "Madrasa-ERP-Setup.hta".
3. Click "Install on Desktop & Launch" in the setup window.
4. A standalone Desktop & Start Menu icon will be created with zero
   Command Prompt / terminal windows.

OPTIONAL: Build Standalone .EXE Installer (For Developers with Node.js)
- Open the "exe-builder" folder and run "Build-Windows-EXE-Setup.bat"
  to compile "dist-exe\\Madrasa-ERP-Setup-1.0.0.exe".
`);

  const zipBytes = buildZipArchive([
    { name: 'Madrasa-ERP-Setup.hta', content: guiInstallerHta },
    { name: 'MadrasaERP.ico', content: icoBytes },
    { name: 'README-WINDOWS-SETUP.txt', content: readmeTxt },
    { name: 'exe-builder/package.json', content: electronPackageJson },
    { name: 'exe-builder/main.js', content: electronMainJs },
    { name: 'exe-builder/icon.ico', content: icoBytes },
    { name: 'exe-builder/icon.png', content: png512Bytes },
    { name: 'exe-builder/Build-Windows-EXE-Setup.bat', content: buildExeBat },
  ]);

  triggerBlobDownload(zipBytes, 'Madrasa-ERP-Windows-Desktop-Setup.zip');
}

export async function downloadAndroidApkKit(
  targetUrlRaw: string,
  appTitle = 'At-Tadrees Madrasa ERP'
) {
  const targetUrl = sanitizeUrl(targetUrlRaw);
  const parsed = new URL(targetUrl);
  const safeTitle = appTitle.trim() || 'Madrasa ERP';

  const [png512Bytes, maskable512Bytes] = await Promise.all([
    fetchBinaryAsset('/pwa-512x512.png'),
    fetchBinaryAsset('/pwa-maskable-512x512.png'),
  ]);

  const twaManifest = JSON.stringify(
    {
      packageId: 'com.attadrees.madrasaerp',
      host: parsed.host,
      name: safeTitle,
      launcherName: 'Madrasa ERP',
      display: 'standalone',
      themeColor: '#0f766e',
      themeColorDark: '#0f172a',
      navigationColor: '#0f766e',
      navigationColorDark: '#0f172a',
      backgroundColor: '#0f172a',
      enableNotifications: true,
      startUrl: '/',
      iconUrl: `${targetUrl}/pwa-512x512.png`,
      maskableIconUrl: `${targetUrl}/pwa-maskable-512x512.png`,
      monochromeIconUrl: `${targetUrl}/pwa-512x512.png`,
      splashScreenFadeOutDuration: 300,
      signingKey: {
        path: './android.keystore',
        alias: 'madrasaerp',
      },
      appVersionName: '1.0.0',
      appVersionCode: 1,
      shortcuts: [],
      generatorApp: 'bubblewrap-cli',
      webManifestUrl: `${targetUrl}/manifest.webmanifest`,
      fallbackType: 'customtabs',
      features: {},
      alphaDependencies: { enabled: false },
      enableSiteSettingsShortcut: 'true',
      isChromeOSOnly: false,
      isMetaQuest: false,
      fullScopeUrl: `${targetUrl}/`,
      minSdkVersion: 24,
      orientation: 'default',
    },
    null,
    2
  );

  const capacitorConfig = JSON.stringify(
    {
      appId: 'com.attadrees.madrasaerp',
      appName: 'Madrasa ERP',
      webDir: 'www',
      server: {
        url: targetUrl,
        cleartext: targetUrl.startsWith('http://'),
        androidScheme: 'https',
      },
      android: {
        allowMixedContent: false,
        captureInput: true,
        webContentsDebuggingEnabled: false,
      },
    },
    null,
    2
  );

  const readmeAndroid = toCrlf(`============================================================
  ${safeTitle} - Android APK Packaging Guide
============================================================

Target App URL: ${targetUrl}

NO-TERMINAL WAY TO GET AN INSTALLABLE .APK:
1. Ensure your app is published/shared on a public HTTPS URL (e.g. via
   Share / Deploy in AI Studio or your live Cloud Run domain).
2. Click "সরাসরি .APK ডাউনলোড করুন" inside the App Install dialog, OR paste
   your public URL into https://www.pwabuilder.com/ -> Android -> Download.
3. Copy the resulting .apk file to your phone storage and share via
   WhatsApp, Telegram, or Bluetooth!

For Android Studio / Capacitor Developers:
- Open capacitor.config.json or twa-manifest.json included in this archive.
`);

  const zipBytes = buildZipArchive([
    { name: 'twa-manifest.json', content: twaManifest },
    { name: 'capacitor.config.json', content: capacitorConfig },
    { name: 'icon-512.png', content: png512Bytes },
    { name: 'icon-maskable-512.png', content: maskable512Bytes },
    { name: 'README-ANDROID-APK.txt', content: readmeAndroid },
  ]);

  triggerBlobDownload(zipBytes, 'Madrasa-ERP-Android-Project.zip');
}
