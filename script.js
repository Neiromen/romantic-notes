const legacyTitles = ["Вечер вдвоём", "Свидание", "Поездка", "Наш альбом"];

const storageKey = "romanitk-notebook-v1";
const positionKey = "romanitk-shared-position-v1";
const element = (id) => document.getElementById(id);
const book = element("book");
const taskList = element("tasks");
const taskInput = element("task-input");
const note = element("note");
const tabList = element("tabs");
const ideaTitle = element("idea-title");
const deleteDialog = element("delete-dialog");
const deleteIdea = element("delete-idea");
const previous = element("prev");
const next = element("next");
const notebook = element("notebook");
const accessDialog = element("access-dialog");
const accessInput = element("access-key");
const accessMessage = element("access-message");
const importLocal = element("import-local");
const syncStatus = element("sync-status");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const formatNumber = (number) => String(number).padStart(2, "0");

let stored;
let current = 0;
try {
  stored = JSON.parse(localStorage.getItem(storageKey));
  const savedPosition = Number(localStorage.getItem(positionKey));
  if (Number.isSafeInteger(savedPosition) && savedPosition >= 0) current = savedPosition;
} catch {
  stored = null;
}
const localPages = Array.isArray(stored?.pages)
  ? stored.pages.map((page, index) => page && ({
    title: legacyTitles[index] ?? "Наша идея",
    ...page,
    id: crypto.randomUUID(),
    tasks: page.tasks.map((task) => ({ ...task, id: crypto.randomUUID() })),
  }))
  : [];
let pages = [];
let turning = false;
let deletingId;

function savePosition() {
  try {
    localStorage.setItem(positionKey, String(current));
  } catch {
    // Keep the notebook interactive when browser storage is unavailable.
  }
}

function renderTasks() {
  const tasks = pages[current]?.tasks ?? [];
  taskList.replaceChildren(...tasks.map((task, index) => {
    const row = document.createElement("li");
    row.className = "task";
    const check = document.createElement("input");
    check.className = "check";
    check.type = "checkbox";
    check.id = `task-${index}`;
    check.checked = task.done;
    check.addEventListener("change", () => {
      task.done = check.checked;
      shared.enqueue({ kind: "checkTask", pageId: pages[current].id, taskId: task.id, done: task.done });
    });

    const label = document.createElement("label");
    label.className = "task-text";
    label.htmlFor = check.id;
    label.textContent = task.title;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Удалить дело «${task.title}»`);
    remove.addEventListener("click", () => {
      tasks.splice(index, 1);
      shared.enqueue({ kind: "removeTask", pageId: pages[current].id, taskId: task.id });
      renderTasks();
      const focusTarget = taskList.children[index]?.querySelector(".remove") ?? taskInput;
      focusTarget.focus();
    });

    row.append(check, label, remove);
    return row;
  }));
}

const tabs = [];
function tabTitle(idea) {
  return idea.title || "Без названия";
}

function appendTab(idea, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tab";
  button.title = tabTitle(idea);
  const icon = document.createElement("span");
  icon.className = "tab-number";
  icon.textContent = formatNumber(index + 1);
  icon.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "tab-label";
  label.textContent = button.title;
  button.append(icon, label);
  button.addEventListener("click", () => turnTo(index));
  tabList.append(button);
  tabs[index] = button;
}
function renderTabs() {
  const scrollTop = tabList.scrollTop;
  tabs.length = 0;
  tabList.replaceChildren();
  pages.forEach((idea, index) => {
    if (idea) appendTab(idea, index);
  });
  tabList.scrollTop = scrollTop;
}

function updateActiveTab() {
  tabs.forEach((tab, index) => {
    if (index === current) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  const activeTab = tabs[current];
  if (!activeTab) return;
  if (activeTab.offsetTop < tabList.scrollTop) {
    tabList.scrollTop = activeTab.offsetTop;
  } else if (activeTab.offsetTop + activeTab.offsetHeight > tabList.scrollTop + tabList.clientHeight) {
    tabList.scrollTop = activeTab.offsetTop + activeTab.offsetHeight - tabList.clientHeight;
  }
}

function renderPage(preserveEditor = false) {
  const idea = pages[current];
  deleteIdea.hidden = !idea;
  if (!preserveEditor || document.activeElement !== ideaTitle || ideaTitle.value.trim() !== (idea?.title ?? "")) {
    ideaTitle.value = idea?.title ?? "";
  }
  if (!preserveEditor || document.activeElement !== note || note.value !== (idea?.note ?? "")) {
    note.value = idea?.note ?? "";
  }
  previous.disabled = current === 0;
  updateActiveTab();
  renderTasks();
}

function savePage(changes) {
  const idea = pages[current];
  if (idea) {
    Object.assign(idea, changes);
    const activeTab = tabs[current];
    activeTab.title = tabTitle(idea);
    activeTab.querySelector(".tab-label").textContent = activeTab.title;
    shared.enqueue({ kind: "edit", pageId: idea.id, fields: changes });
  } else {
    const newIdea = { id: crypto.randomUUID(), title: "", note: "", tasks: [], ...changes };
    pages[current] = newIdea;
    deleteIdea.hidden = false;
    renderTabs();
    updateActiveTab();
    shared.enqueue({ kind: "create", pageId: newIdea.id, index: current, page: newIdea });
  }
}

function turnTo(index) {
  if (index < 0 || index >= 2000 || index === current || turning) return;
  function showPage() {
    current = index;
    taskInput.value = "";
    renderPage();
    savePosition();
  }
  if (reduceMotion.matches) {
    showPage();
    return;
  }
  turning = true;
  book.classList.add("turning");
  setTimeout(showPage, 260);
  setTimeout(() => {
    book.classList.remove("turning");
    turning = false;
  }, 580);
}

element("task-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;
  const idea = pages[current];
  const task = { id: crypto.randomUUID(), title, done: false };
  if (idea) {
    idea.tasks.push(task);
    shared.enqueue({ kind: "addTask", pageId: idea.id, taskId: task.id, task });
  } else {
    savePage({ tasks: [task] });
  }
  taskInput.value = "";
  renderTasks();
  taskInput.focus();
});
note.addEventListener("input", () => {
  if (pages[current] || note.value.trim()) savePage({ note: note.value });
});
ideaTitle.addEventListener("input", () => {
  const title = ideaTitle.value.trim();
  if (pages[current] || title) savePage({ title });
});
previous.addEventListener("click", () => turnTo(current - 1));
next.addEventListener("click", () => turnTo(current + 1));
deleteIdea.addEventListener("click", () => {
  if (turning || !pages[current]) return;
  deletingId = pages[current].id;
  element("delete-description").textContent = `Идея «${tabTitle(pages[current])}» будет удалена вместе с делами и заметкой.`;
  deleteDialog.returnValue = "";
  deleteDialog.showModal();
});
deleteDialog.addEventListener("close", () => {
  if (deleteDialog.returnValue !== "delete") return;
  const index = pages.findIndex((page) => page?.id === deletingId);
  if (index === -1) return;
  pages.splice(index, 1);
  shared.enqueue({ kind: "delete", pageId: deletingId });
  taskInput.value = "";
  renderTabs();
  renderPage();
  (tabs[current] ?? next).focus();
});

function showSharedPages(remotePages) {
  notebook.hidden = false;
  if (accessDialog.open) accessDialog.close();
  importLocal.hidden = remotePages.some(Boolean) || !localPages.some(Boolean);
  if (JSON.stringify(pages) === JSON.stringify(remotePages)) return;
  const activeId = pages[current]?.id;
  pages = remotePages;
  if (activeId) {
    const moved = pages.findIndex((page) => page?.id === activeId);
    if (moved !== -1) current = moved;
  }
  savePosition();
  renderTabs();
  renderPage(pages[current]?.id === activeId);
}

function showSyncStatus(status) {
  const messages = {
    connecting: "Подключаемся…",
    saving: "Сохраняем…",
    saved: "Сохранено в общем блокноте",
    offline: "Нет связи. Изменения будут отправлены при подключении.",
    locked: "Ключ не подошёл. Проверь ссылку-приглашение.",
  };
  if (status === "locked") notebook.hidden = true;
  if (notebook.hidden) {
    if (!accessDialog.open) accessDialog.showModal();
    accessMessage.textContent = messages[status] ?? "";
  } else {
    syncStatus.textContent = messages[status] ?? "";
  }
}

function invitationKey(value) {
  const input = value.trim();
  if (/^[A-Za-z0-9_-]{43}$/.test(input)) return input;
  try {
    return new URLSearchParams(new URL(input).hash.slice(1)).get("key") ?? "";
  } catch {
    return "";
  }
}

const shared = new SharedNotebook(document.documentElement.dataset.notebookApi, {
  onPages: showSharedPages,
  onStatus: showSyncStatus,
});
accessDialog.addEventListener("cancel", (event) => event.preventDefault());
element("access-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const key = invitationKey(accessInput.value);
  if (!/^[A-Za-z0-9_-]{43}$/.test(key)) {
    accessMessage.textContent = "Проверь ссылку или ключ.";
    return;
  }
  shared.connect(key);
});
element("copy-invite").addEventListener("click", async () => {
  const link = new URL(location.pathname, location.origin);
  link.hash = new URLSearchParams({ key: shared.key });
  try {
    await navigator.clipboard.writeText(link.href);
    syncStatus.textContent = "Ссылка скопирована";
  } catch {
    window.prompt("Скопируй ссылку-приглашение", link.href);
  }
});
importLocal.addEventListener("click", () => {
  if (pages.some(Boolean) || !confirm("Перенести записи в общий блокнот? Их увидят все, у кого есть приглашение.")) return;
  const imported = localPages.filter(Boolean);
  shared.enqueue({ kind: "import", pages: imported });
  current = 0;
  showSharedPages(imported);
});

renderPage();
const invite = new URLSearchParams(location.hash.slice(1)).get("key");
if (invite) history.replaceState(null, "", location.pathname + location.search);
const key = /^[A-Za-z0-9_-]{43}$/.test(invite ?? "") ? invite : shared.key;
if (key) shared.connect(key);
else showSyncStatus("");
