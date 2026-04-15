import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const frontendDir = path.join(repoRoot, "frontend");
const screenshotDir = path.join(repoRoot, "docs", "screenshots");
const apiHealthUrl = "http://127.0.0.1:8002/api/v1/health";
const frontendUrl = "http://127.0.0.1:5174";
const chromeVersionUrl = "http://127.0.0.1:9222/json/version";
const captureScreenshots = process.argv.includes("--screenshots");
const externalServices = process.argv.includes("--external-services");
const chromeProfileDir = mkdtempSync(path.join(tmpdir(), "iw-chrome-"));
const children = [];

function spawnProcess(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: options.cwd ?? repoRoot,
    env: { ...process.env, ...(options.env ?? {}) },
    stdio: options.stdio ?? "ignore",
  });
  children.push(child);
  return child;
}

async function waitForHttp(url, timeoutMs = 30000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch {
      // keep polling
    }
    await delay(300);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }
  return response.json();
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (!message.id) {
        return;
      }
      const pending = this.pending.get(message.id);
      if (!pending) {
        return;
      }
      this.pending.delete(message.id);
      if (message.error) {
        pending.reject(new Error(message.error.message));
      } else {
        pending.resolve(message.result);
      }
    });
  }

  async send(method, params = {}, sessionId) {
    await this.ready;
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) {
      payload.sessionId = sessionId;
    }
    const response = new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
    this.ws.send(JSON.stringify(payload));
    return response;
  }

  close() {
    this.ws.close();
  }
}

async function evaluate(client, sessionId, expression) {
  const result = await client.send(
    "Runtime.evaluate",
    { expression, awaitPromise: true, returnByValue: true },
    sessionId,
  );
  return result.result?.value;
}

async function waitForExpression(client, sessionId, expression, timeoutMs = 20000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const value = await evaluate(client, sessionId, expression);
    if (value) {
      return value;
    }
    await delay(200);
  }
  throw new Error(`Timed out waiting for browser condition: ${expression}`);
}

async function connectBrowser() {
  await waitForHttp(chromeVersionUrl);
  const version = await getJson(chromeVersionUrl);
  const client = new CDPClient(version.webSocketDebuggerUrl);
  await client.ready;
  const { targetId } = await client.send("Target.createTarget", { url: frontendUrl });
  const { sessionId } = await client.send("Target.attachToTarget", { targetId, flatten: true });
  await client.send("Page.enable", {}, sessionId);
  await client.send("Runtime.enable", {}, sessionId);
  return { client, sessionId };
}

async function setViewport(client, sessionId, width, height, mobile = false) {
  await client.send(
    "Emulation.setDeviceMetricsOverride",
    {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
      screenWidth: width,
      screenHeight: height,
    },
    sessionId,
  );
}

async function clickByText(client, sessionId, selector, text) {
  const clicked = await evaluate(
    client,
    sessionId,
    `(() => {
      const nodes = [...document.querySelectorAll(${JSON.stringify(selector)})];
      const match = nodes.find((node) => node.textContent.trim() === ${JSON.stringify(text)});
      if (!match) return false;
      match.click();
      return true;
    })()`,
  );
  if (!clicked) {
    throw new Error(`Unable to click ${text}`);
  }
}

async function fillInput(client, sessionId, name, value) {
  const ok = await evaluate(
    client,
    sessionId,
    `(() => {
      const field = document.querySelector(${JSON.stringify(`input[name="${name}"]`)});
      if (!field) return false;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      setter.call(field, ${JSON.stringify(value)});
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`,
  );
  if (!ok) {
    throw new Error(`Unable to fill ${name}`);
  }
}

async function fillTextarea(client, sessionId, id, value) {
  await evaluate(
    client,
    sessionId,
    `(() => {
      const field = document.getElementById(${JSON.stringify(id)});
      if (!field) return false;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
      setter.call(field, ${JSON.stringify(value)});
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`,
  );
}

async function captureScreenshot(client, sessionId, filepath) {
  const { data } = await client.send(
    "Page.captureScreenshot",
    { format: "png", fromSurface: true, captureBeyondViewport: true },
    sessionId,
  );
  writeFileSync(filepath, Buffer.from(data, "base64"));
}

function assertCondition(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function runFlow() {
  const { client, sessionId } = await connectBrowser();
  try {
    await setViewport(client, sessionId, 1440, 1180);
    await waitForExpression(client, sessionId, 'document.body.innerText.includes("Open workspace")');
    await fillInput(client, sessionId, "username", "analyst");
    await fillInput(client, sessionId, "password", "change-me");
    await clickByText(client, sessionId, "button", "Open workspace");

    await waitForExpression(
      client,
      sessionId,
      'document.body.innerText.includes("Signed in as analyst") && document.body.innerText.includes("Watchlist Hit")',
    );

    const retryState = await evaluate(
      client,
      sessionId,
      `(() => {
        const articles = [...document.querySelectorAll("article")];
        const inspect = (jobName) => {
          const card = articles.find((node) => node.textContent.includes(jobName));
          const button = card ? [...card.querySelectorAll("button")].find((node) => node.textContent.includes("Retry failed job")) : null;
          return { found: Boolean(card), disabled: button ? button.disabled : null };
        };
        return {
          failed: inspect("re-screen-solstice-shipping"),
          running: inspect("refresh-meridian-network-profile"),
          succeeded: inspect("nightly-watchlist-sync"),
        };
      })()`,
    );

    assertCondition(retryState.failed.found, "Failed job card was not rendered.");
    assertCondition(retryState.failed.disabled === false, "Retry must stay enabled for failed jobs.");
    assertCondition(retryState.running.disabled === true, "Retry must stay disabled for running jobs.");
    assertCondition(retryState.succeeded.disabled === true, "Retry must stay disabled for succeeded jobs.");

    await fillTextarea(client, sessionId, "case-note", "Analyst confirmed registry mismatch and requested enhanced review.");

    if (captureScreenshots) {
      await captureScreenshot(client, sessionId, path.join(screenshotDir, "dashboard-overview.png"));
      await clickByText(client, sessionId, "button", "Add note");
      await waitForExpression(client, sessionId, 'document.body.innerText.includes("Analyst Note")');
      await captureScreenshot(client, sessionId, path.join(screenshotDir, "jobs-and-diagnostics.png"));
      await setViewport(client, sessionId, 430, 1500, true);
      await delay(500);
      await captureScreenshot(client, sessionId, path.join(screenshotDir, "mobile-view.png"));
    }

    await evaluate(client, sessionId, 'sessionStorage.setItem("investigation-workspace.access-token", "invalid-token")');
    await clickByText(client, sessionId, "button", "Refresh");
    await waitForExpression(client, sessionId, 'document.body.innerText.includes("Your session expired. Sign in again to continue.")');
    console.log("UI flow check passed.");
  } finally {
    client.close();
  }
}

async function cleanup() {
  for (const child of children) {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }
  rmSync(chromeProfileDir, { recursive: true, force: true });
}

async function main() {
  if (!externalServices) {
    spawnProcess("python3", ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8002"]);
    spawnProcess("npm", ["run", "dev", "--", "--host", "127.0.0.1", "--port", "5174", "--strictPort"], { cwd: frontendDir });
    spawnProcess(
      "chromium",
      [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        `--user-data-dir=${chromeProfileDir}`,
        "--remote-debugging-port=9222",
        "about:blank",
      ],
      { stdio: "ignore" },
    );
  }

  try {
    await waitForHttp(apiHealthUrl);
    await waitForHttp(frontendUrl);
    await runFlow();
  } finally {
    await cleanup();
  }
}

main().catch(async (error) => {
  console.error(error);
  await cleanup();
  process.exit(1);
});
