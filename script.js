const starterIdeas = [
  {
    title: "Вечер вдвоём",
    note: "Самые обычные дни становятся особенными, когда мы вместе.",
    tasks: ["Устроить вечер без телефонов", "Испечь что-нибудь сладкое", "Сходить на прогулку без маршрута", "Выбрать фильм на пятницу"],
  },
  {
    title: "Свидание",
    note: "Давай иногда встречаться как в первый раз.",
    tasks: ["Встретить рассвет с термосом чая", "Сходить в кино на последний сеанс"],
  },
  {
    title: "Поездка",
    note: "",
    tasks: ["Увидеть море зимой", "Снять маленький домик в лесу"],
  },
  {
    title: "Наш альбом",
    note: "",
    tasks: ["Распечатать любимые фотографии", "Записать историю нашего знакомства"],
  },
];

const storageKey = "romanitk-notebook-v1";
const element = (id) => document.getElementById(id);
const book = element("book");
const taskList = element("tasks");
const taskInput = element("task-input");
const note = element("note");
const tabList = element("tabs");
const ideaDialog = element("idea-dialog");
const ideaName = element("idea-name");
const deleteDialog = element("delete-dialog");
const addIdea = element("add-idea");
const emptyAction = element("empty-action");
const previous = element("prev");
const next = element("next");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const formatNumber = (number) => String(number).padStart(2, "0");

let stored;
try {
  stored = JSON.parse(localStorage.getItem(storageKey));
} catch {
  stored = null;
}
const pages = Array.isArray(stored?.pages)
  ? stored.pages.map((page, index) => ({
    title: starterIdeas[index]?.title ?? "Наша идея",
    ...page,
  }))
  : starterIdeas.map((idea, index) => ({
    title: idea.title,
    note: idea.note,
    tasks: idea.tasks.map((title, taskIndex) => ({
      title,
      done: index === 0 && taskIndex === 3,
    })),
  }));
let current = Number.isInteger(stored?.current) && pages[stored.current] ? stored.current : 0;
let turning = false;

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ pages, current }));
  } catch {
    // Keep the notebook interactive when browser storage is unavailable.
  }
}

function renderTasks() {
  const { tasks } = pages[current];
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
      save();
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
      save();
      renderTasks();
      const focusTarget = taskList.children[index]?.querySelector(".remove") ?? taskInput;
      focusTarget.focus();
    });

    row.append(check, label, remove);
    return row;
  }));
}

const tabs = [];
function appendTab(idea, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tab";
  button.title = idea.title;
  const icon = document.createElement("span");
  icon.className = "tab-number";
  icon.textContent = formatNumber(index + 1);
  icon.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "tab-label";
  label.textContent = idea.title;
  button.append(icon, label);
  button.addEventListener("click", () => turnTo(index));
  tabList.append(button);
  tabs.push(button);
}
function renderTabs() {
  const scrollTop = tabList.scrollTop;
  tabs.length = 0;
  tabList.replaceChildren();
  pages.forEach(appendTab);
  tabList.scrollTop = scrollTop;
}

function renderPage() {
  const idea = pages[current];
  const empty = !idea;
  element("sheet-heading").hidden = empty;
  element("writing").hidden = empty;
  element("note-area").hidden = empty;
  emptyAction.hidden = !empty;
  element("section-title").textContent = idea?.title ?? "Чистый лист";
  note.value = idea?.note ?? "";
  previous.disabled = current === 0;
  next.disabled = current >= pages.length - 1;
  if (empty) {
    taskList.replaceChildren();
    return;
  }
  tabs.forEach((tab, index) => {
    if (index === current) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  const activeTab = tabs[current];
  if (activeTab.offsetTop < tabList.scrollTop) {
    tabList.scrollTop = activeTab.offsetTop;
  } else if (activeTab.offsetTop + activeTab.offsetHeight > tabList.scrollTop + tabList.clientHeight) {
    tabList.scrollTop = activeTab.offsetTop + activeTab.offsetHeight - tabList.clientHeight;
  }
  renderTasks();
}

function turnTo(index) {
  if (!pages[index] || index === current || turning) return;
  function showPage() {
    current = index;
    taskInput.value = "";
    renderPage();
    save();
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
  pages[current].tasks.push({ title, done: false });
  taskInput.value = "";
  save();
  renderTasks();
  taskInput.focus();
});
note.addEventListener("input", () => {
  pages[current].note = note.value;
  save();
});
previous.addEventListener("click", () => turnTo(current - 1));
next.addEventListener("click", () => turnTo(current + 1));
function openIdeaDialog() {
  if (turning) return;
  ideaName.value = "";
  ideaDialog.showModal();
}
addIdea.addEventListener("click", openIdeaDialog);
emptyAction.addEventListener("click", openIdeaDialog);
element("cancel-idea").addEventListener("click", () => ideaDialog.close());
element("idea-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = ideaName.value.trim();
  if (!title) return;
  const idea = { title, tasks: [], note: "" };
  const index = pages.length;
  pages.push(idea);
  appendTab(idea, index);
  save();
  ideaDialog.close();
  if (index === current) {
    renderPage();
    taskInput.focus();
    return;
  }
  turnTo(index);
});
element("delete-idea").addEventListener("click", () => {
  if (turning) return;
  element("delete-description").textContent = `Идея «${pages[current].title}» будет удалена вместе с делами и заметкой.`;
  deleteDialog.returnValue = "";
  deleteDialog.showModal();
});
deleteDialog.addEventListener("close", () => {
  if (deleteDialog.returnValue !== "delete") return;
  pages.splice(current, 1);
  current = Math.max(0, Math.min(current, pages.length - 1));
  taskInput.value = "";
  save();
  renderTabs();
  renderPage();
  (tabs[current] ?? emptyAction).focus();
});
renderTabs();
renderPage();
