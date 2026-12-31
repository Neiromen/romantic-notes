const sections = [
  {
    title: "Наши планы", tab: "Планы", icon: "♡", color: "#e9c2c6",
    caption: "Маленькие дела, которые делают нас ближе.",
    note: "Самые обычные дни становятся особенными, когда мы вместе.",
    tasks: ["Устроить вечер без телефонов", "Испечь что-нибудь сладкое", "Сходить на прогулку без маршрута", "Выбрать фильм на пятницу"],
  },
  {
    title: "Свидания", tab: "Свидания", icon: "✿", color: "#eed6b7",
    caption: "Поводы снова позвать друг друга на свидание.",
    note: "Давай иногда встречаться как в первый раз.",
    tasks: ["Встретить рассвет с термосом чая", "Сходить в кино на последний сеанс"],
  },
  {
    title: "Наши мечты", tab: "Мечты", icon: "✧", color: "#e2d4e4",
    caption: "Сюда можно записывать самое смелое.",
    note: "",
    tasks: ["Увидеть море зимой", "Снять маленький домик в лесу"],
  },
  {
    title: "Моменты", tab: "Моменты", icon: "☾", color: "#d8d9c3",
    caption: "То, к чему хочется возвращаться.",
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
const pages = sections.map((section, index) => stored?.pages?.[index] ?? {
  note: section.note,
  tasks: section.tasks.map((title, taskIndex) => ({
    title,
    done: index === 0 && taskIndex === 3,
  })),
});
let current = Number.isInteger(stored?.current) && sections[stored.current] ? stored.current : 0;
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

const tabs = sections.map((section, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tab";
  button.style.setProperty("--tab-color", section.color);
  button.title = section.tab;
  const icon = document.createElement("span");
  icon.textContent = section.icon;
  icon.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "tab-label";
  label.textContent = section.tab;
  button.append(icon, label);
  button.addEventListener("click", () => turnTo(index));
  element("tabs").append(button);
  return button;
});

function renderPage() {
  const section = sections[current];
  element("chapter").textContent = `Раздел ${formatNumber(current + 1)}`;
  element("section-title").textContent = section.title;
  element("section-caption").textContent = section.caption;
  element("left-number").textContent = formatNumber(2 * current + 1);
  element("right-number").textContent = formatNumber(2 * current + 2);
  note.value = pages[current].note;
  element("position").textContent = `${formatNumber(current + 1)} / ${formatNumber(sections.length)}`;
  previous.disabled = current === 0;
  next.disabled = current === sections.length - 1;
  tabs.forEach((tab, index) => {
    if (index === current) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  renderTasks();
}

function turnTo(index) {
  if (!sections[index] || index === current || turning) return;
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
  book.classList.toggle("backward", index < current);
  book.classList.add("turning");
  setTimeout(showPage, 260);
  setTimeout(() => {
    book.classList.remove("turning", "backward");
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
renderPage();
