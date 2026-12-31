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
const ideaTitle = element("idea-title");
const deleteDialog = element("delete-dialog");
const deleteIdea = element("delete-idea");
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
  ? stored.pages.map((page, index) => page && ({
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
let current = Number.isSafeInteger(stored?.current) && stored.current >= 0 ? stored.current : 0;
let turning = false;

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ pages, current }));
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

function renderPage() {
  const idea = pages[current];
  deleteIdea.hidden = !idea;
  ideaTitle.value = idea?.title ?? "";
  note.value = idea?.note ?? "";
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
  } else {
    pages[current] = { title: "", note: "", tasks: [], ...changes };
    deleteIdea.hidden = false;
    renderTabs();
    updateActiveTab();
  }
  save();
}

function turnTo(index) {
  if (index < 0 || !Number.isSafeInteger(index) || index === current || turning) return;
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
  const tasks = pages[current]?.tasks ?? [];
  tasks.push({ title, done: false });
  savePage({ tasks });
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
  element("delete-description").textContent = `Идея «${tabTitle(pages[current])}» будет удалена вместе с делами и заметкой.`;
  deleteDialog.returnValue = "";
  deleteDialog.showModal();
});
deleteDialog.addEventListener("close", () => {
  if (deleteDialog.returnValue !== "delete") return;
  pages.splice(current, 1);
  taskInput.value = "";
  save();
  renderTabs();
  renderPage();
  (tabs[current] ?? next).focus();
});
renderTabs();
renderPage();
