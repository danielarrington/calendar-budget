const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, ipcMain, shell } = require("electron");

function getStatePath() {
  return path.join(app.getPath("userData"), "calendar-budget-state.json");
}

function createWindow() {
  const iconFileName = process.platform === "win32" ? "icon.ico" : "icon.png";
  const mainWindow = new BrowserWindow({
    width: 1480,
    height: 980,
    minWidth: 1180,
    minHeight: 780,
    backgroundColor: "#101316",
    autoHideMenuBar: true,
    title: "Calendar Budget",
    icon: path.join(__dirname, "assets", iconFileName),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      preload: path.join(__dirname, "preload.js")
    }
  });

  mainWindow.loadFile(path.join(__dirname, "index.html"));

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

ipcMain.handle("budget:load-state", async () => {
  try {
    const raw = await fs.promises.readFile(getStatePath(), "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error && error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
});

ipcMain.handle("budget:save-state", async (_event, state) => {
  const serialized = JSON.stringify(state, null, 2);
  await fs.promises.mkdir(path.dirname(getStatePath()), { recursive: true });
  await fs.promises.writeFile(getStatePath(), serialized, "utf8");
  return true;
});

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
