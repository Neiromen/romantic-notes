function applyNotebookChanges(pages, changes) {
  const result = structuredClone(pages);
  for (const change of changes) {
    if (change.kind === "import") {
      if (!result.some(Boolean)) result.splice(0, result.length, ...change.pages);
      continue;
    }

    const index = result.findIndex((page) => page?.id === change.pageId);
    if (change.kind === "create") {
      if (index === -1) {
        const vacant = !result[change.index];
        result[vacant ? change.index : result.length] = structuredClone(change.page);
      }
      continue;
    }
    if (index === -1) continue;

    const page = result[index];
    if (change.kind === "delete") {
      result.splice(index, 1);
    } else if (change.kind === "edit") {
      Object.assign(page, change.fields);
    } else {
      const taskIndex = page.tasks.findIndex((task) => task.id === change.taskId);
      if (change.kind === "addTask" && taskIndex === -1) page.tasks.push(structuredClone(change.task));
      if (change.kind === "checkTask" && taskIndex !== -1) page.tasks[taskIndex].done = change.done;
      if (change.kind === "removeTask" && taskIndex !== -1) page.tasks.splice(taskIndex, 1);
    }
  }
  return result;
}

class SharedNotebook {
  constructor(endpoint, { onPages, onStatus }) {
    this.endpoint = endpoint;
    this.onPages = onPages;
    this.onStatus = onStatus;
    this.pendingKey = "romanitk-shared-pending-v1";
    this.accessKey = "romanitk-shared-access-v1";
    this.key = "";
    this.pending = [];
    try {
      this.key = localStorage.getItem(this.accessKey) ?? "";
      this.pending = JSON.parse(localStorage.getItem(this.pendingKey)) ?? [];
    } catch {
      // Some browser profiles do not allow local storage.
    }
    window.addEventListener("online", () => this.schedule(0));
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) this.schedule(0);
    });
  }

  connect(key) {
    this.key = key;
    this.onStatus("connecting");
    this.schedule(0);
  }

  enqueue(change) {
    this.pending.push(structuredClone(change));
    this.storePending();
    this.onStatus("saving");
    this.schedule(550);
  }

  storePending() {
    try {
      localStorage.setItem(this.pendingKey, JSON.stringify(this.pending));
    } catch {
      // Keep saving to the server even when local storage is unavailable.
    }
  }

  schedule(delay) {
    clearTimeout(this.timer);
    if (this.key) this.timer = setTimeout(() => this.sync(), delay);
  }

  async sync() {
    if (this.syncing || !this.key) return;
    this.syncing = true;
    let delay = 12000;
    const headers = { Authorization: `Bearer ${this.key}` };
    const request = (options = {}) => fetch(this.endpoint, {
      ...options,
      headers: { ...headers, ...options.headers },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    try {
      const response = await request();
      if (response.status === 401) {
        this.key = "";
        try { localStorage.removeItem(this.accessKey); } catch {}
        this.onStatus("locked");
        return;
      }
      if (!response.ok) throw new Error("Read failed");
      try { localStorage.setItem(this.accessKey, this.key); } catch {}

      const { pages, version } = await response.json();
      const count = this.pending.length;
      let updated = pages;
      if (count) {
        updated = applyNotebookChanges(pages, this.pending.slice(0, count));
        if (JSON.stringify(updated) !== JSON.stringify(pages)) {
          const save = await request({
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pages: updated, version }),
          });
          if (save.status === 409) {
            delay = 300;
            return;
          }
          if (!save.ok) throw new Error("Write failed");
        }
        this.pending.splice(0, count);
        this.storePending();
      }
      this.onPages(applyNotebookChanges(updated, this.pending));
      this.onStatus(this.pending.length ? "saving" : "saved");
      if (this.pending.length) delay = 300;
    } catch {
      this.onStatus("offline");
    } finally {
      this.syncing = false;
      if (this.pending.length || !document.hidden) this.schedule(delay);
    }
  }
}
