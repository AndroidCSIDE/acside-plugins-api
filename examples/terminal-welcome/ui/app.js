(() => {
  "use strict";

  const api = window.acs;
  const installButton = document.getElementById("install-button");
  const buttonLabel = installButton.querySelector(".button-label");
  const actionStatus = document.getElementById("action-status");
  const terminalState = document.getElementById("terminal-state");
  const progressTrack = document.querySelector(".progress-track");
  const progressBar = document.getElementById("progress-bar");
  const commandLabel = document.getElementById("command-label");
  const elapsedLabel = document.getElementById("elapsed");
  const output = document.getElementById("terminal-output");
  const exitLabel = document.getElementById("exit-label");
  const copyButton = document.getElementById("copy-button");
  const clearButton = document.getElementById("clear-button");

  const STATE_CLASSES = [
    "state-idle",
    "state-running",
    "state-success",
    "state-error",
  ];
  const READY_TEXT = "Ready. Select Install wget to begin.";

  let running = false;
  let startedAt = 0;
  let timer = null;
  let rawOutput = "";

  function setState(state, label) {
    terminalState.classList.remove(...STATE_CLASSES);
    terminalState.classList.add(`state-${state}`);
    terminalState.textContent = label;

    progressTrack.classList.toggle("is-running", state === "running");
    progressTrack.classList.toggle("is-success", state === "success");
    progressTrack.classList.toggle("is-error", state === "error");

    if (state === "idle") {
      progressBar.style.width = "0%";
    } else if (state === "running") {
      progressBar.style.width = "";
    } else {
      progressBar.style.width = "100%";
    }
  }

  function formatElapsed(ms) {
    const seconds = Math.max(0, ms) / 1000;
    if (seconds < 60) {
      return `${seconds.toFixed(1)}s`;
    }
    const minutes = Math.floor(seconds / 60);
    const rest = Math.floor(seconds % 60);
    return `${minutes}m ${String(rest).padStart(2, "0")}s`;
  }

  function stopTimer() {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  function startTimer() {
    stopTimer();
    startedAt = window.performance.now();
    elapsedLabel.textContent = "0.0s";
    timer = window.setInterval(() => {
      elapsedLabel.textContent = formatElapsed(window.performance.now() - startedAt);
    }, 100);
  }

  function stripAnsi(value) {
    return String(value)
      .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")
      .replace(/\u001b\][^\u0007]*(?:\u0007|\u001b\\)/g, "");
  }

  function normalizeTerminalText(value) {
    return stripAnsi(value)
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => {
        const parts = line.split("\r");
        return parts[parts.length - 1];
      })
      .join("\n")
      .replace(/\n{4,}/g, "\n\n\n")
      .trimEnd();
  }

  function setOutput(text) {
    rawOutput = text;
    output.textContent = text;
    output.scrollTop = output.scrollHeight;
  }

  function appendOutput(text) {
    if (!text) {
      return;
    }
    const next = rawOutput ? `${rawOutput}\n${text}` : text;
    setOutput(next);
  }

  function resetTerminal() {
    setOutput(READY_TEXT);
    commandLabel.textContent = "$ pkg install -y wget";
    elapsedLabel.textContent = "0.0s";
    exitLabel.textContent = "Waiting for a command.";
    actionStatus.textContent = "";
    setState("idle", "Idle");
  }

  function showAlreadyInstalled(path) {
    stopTimer();
    setRunningUi(false);
    setState("success", "Installed");
    commandLabel.textContent = "$ command -v wget";
    elapsedLabel.textContent = "0.0s";
    exitLabel.textContent = "wget is available.";
    actionStatus.textContent =
      "wget is already installed. The install approval dialog will not be shown.";
    setOutput(
      `wget is already installed${path ? ` at ${path}` : ""}.\nNo install approval dialog was shown.`
    );
    buttonLabel.textContent = "wget is installed";
    installButton.disabled = true;
  }

  async function checkWget() {
    if (running) {
      return;
    }
    if (!api || !api.terminal || typeof api.terminal.resolve !== "function") {
      return;
    }
    try {
      const resolution = await api.terminal.resolve("wget");
      if (resolution && resolution.available) {
        showAlreadyInstalled(resolution.path);
      } else {
        actionStatus.textContent = "wget is not installed. Select Install wget to begin.";
      }
    } catch (_) {
      // Leave the ready state. The install flow reports any bridge error.
    }
  }

  function setRunningUi(value) {
    running = value;
    installButton.disabled = value;
    installButton.setAttribute("aria-busy", String(value));
    clearButton.disabled = value;
    buttonLabel.textContent = value ? "Installing wget" : "Install wget";
    if (value) {
      actionStatus.textContent =
        "Review the approval dialog. The command starts only after you choose Run once.";
    }
  }

  function scrollTerminalIntoView() {
    const terminal = document.querySelector(".terminal");
    if (!terminal) {
      return;
    }
    const reduceMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    terminal.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  async function resolveProjectPath() {
    try {
      const project = await api.project.getInfo();
      return project && project.path ? project.path : null;
    } catch (_) {
      return null;
    }
  }

  async function installWget() {
    if (running) {
      return;
    }

    if (!api || !api.terminal || typeof api.terminal.run !== "function") {
      setState("error", "Unavailable");
      setOutput("The ACS terminal bridge is not available in this view.");
      exitLabel.textContent = "Bridge unavailable.";
      return;
    }

    if (typeof api.terminal.resolve === "function") {
      try {
        const resolution = await api.terminal.resolve("wget");
        if (resolution && resolution.available) {
          showAlreadyInstalled(resolution.path);
          return;
        }
      } catch (_) {
        // Continue to the approval-required install.
      }
    }

    setRunningUi(true);
    setState("running", "In progress");
    scrollTerminalIntoView();
    setOutput("");
    appendOutput("$ pkg install -y wget");
    exitLabel.textContent = "Waiting for approval, then running.";
    startTimer();

    const projectPath = await resolveProjectPath();
    appendOutput(projectPath ? `cwd: ${projectPath}` : "cwd: ACS home directory");
    appendOutput("");

    try {
      const result = await api.terminal.run({
        executable: "pkg",
        args: ["install", "-y", "wget"],
        cwd: projectPath || undefined,
      });

      const stdout = normalizeTerminalText(result.stdout || "");
      const stderr = normalizeTerminalText(result.stderr || "");

      if (stdout) {
        appendOutput(stdout);
      }
      if (stderr) {
        if (stdout) {
          appendOutput("");
        }
        appendOutput(`[stderr]\n${stderr}`);
      }
      if (!stdout && !stderr) {
        appendOutput("[no output]");
      }

      const succeeded = result.exitCode === 0 && !result.timedOut;
      const details = [
        result.exitCode === null ? "exit: timed out" : `exit: ${result.exitCode}`,
        `duration: ${formatElapsed(result.durationMs)}`,
      ];
      if (result.truncated) {
        details.push("output truncated");
      }
      if (result.timedOut) {
        details.push("timed out");
      }
      appendOutput("");
      appendOutput(details.join(" | "));

      if (succeeded) {
        setState("success", "Complete");
        exitLabel.textContent = "wget installed. The command finished successfully.";
        actionStatus.textContent = "wget is ready. You can run the command again or open a terminal.";
      } else if (result.timedOut) {
        setState("error", "Timed out");
        exitLabel.textContent = "The command exceeded the timeout and was stopped.";
        actionStatus.textContent = "The command timed out. Review the terminal output.";
      } else {
        setState("error", "Failed");
        exitLabel.textContent = `pkg exited with code ${result.exitCode}.`;
        actionStatus.textContent =
          "The command finished with an error. Review the terminal output.";
      }
    } catch (error) {
      const message = error && error.message ? error.message : String(error);
      appendOutput(`[not run] ${message}`);
      setState("error", "Not run");
      exitLabel.textContent = "The command was not run.";
      actionStatus.textContent = message;
    } finally {
      stopTimer();
      setRunningUi(false);
    }
  }

  async function copyOutput() {
    const text = rawOutput || output.textContent || "";

    try {
      await navigator.clipboard.writeText(text);
      showCopyState();
    } catch (_) {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
      } catch (_) {
        // The fallback is best effort when the Clipboard API is unavailable.
      }
      document.body.removeChild(area);
      showCopyState();
    }
  }

  function showCopyState() {
    copyButton.textContent = "Copied";
    window.setTimeout(() => {
      copyButton.textContent = "Copy output";
    }, 1600);
  }

  installButton.addEventListener("click", installWget);
  copyButton.addEventListener("click", copyOutput);
  clearButton.addEventListener("click", () => {
    if (!running) {
      resetTerminal();
    }
  });

  resetTerminal();
  checkWget();
})();
