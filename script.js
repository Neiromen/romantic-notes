const starterPlans = [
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
const planDialog = element("plan-dialog");
const planName = element("plan-name");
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
const pages = starterPlans.map((plan, index) => ({
  title: plan.title,
  note: plan.note,
  tasks: plan.tasks.map((title, taskIndex) => ({
    title,
    done: index === 0 && taskIndex === 3,
  })),
  ...stored?.pages?.[index],
}));
pages.push(...(stored?.pages?.slice(starterPlans.length) ?? []));
let current = Number.isInteger(stored?.current) && pages[stored.current] ? stored.current : 0;
let turning = false;

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ pages, current }));
  } catch {
    // Keep the notebook interactive when browser storage is unavailable.
  }
}

function renderProgress() {
  const { tasks } = pages[current];
  const done = tasks.filter((task) => task.done).length;
  const progress = element("progress");
  progress.max = tasks.length || 1;
  progress.value = done;
  element("progress-count").textContent = `${done} из ${tasks.length}`;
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
      renderProgress();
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
  renderProgress();
}

const tabs = [];
function appendTab(plan, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tab";
  button.title = plan.title;
  const icon = document.createElement("span");
  icon.className = "tab-number";
  icon.textContent = formatNumber(index + 1);
  icon.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "tab-label";
  label.textContent = plan.title;
  button.append(icon, label);
  button.addEventListener("click", () => turnTo(index));
  tabList.append(button);
  tabs.push(button);
}
pages.forEach(appendTab);

function renderPage() {
  const plan = pages[current];
  element("section-title").textContent = plan.title;
  note.value = plan.note;
  element("position").textContent = `${formatNumber(current + 1)} / ${formatNumber(pages.length)}`;
  previous.disabled = current === 0;
  next.disabled = current === pages.length - 1;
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
element("add-plan").addEventListener("click", () => {
  if (turning) return;
  planName.value = "";
  planDialog.showModal();
});
element("cancel-plan").addEventListener("click", () => planDialog.close());
element("plan-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = planName.value.trim();
  if (!title) return;
  const plan = { title, tasks: [], note: "" };
  const index = pages.length;
  pages.push(plan);
  appendTab(plan, index);
  save();
  planDialog.close();
  turnTo(index);
});
renderPage();
