"use strict";

const STORAGE_KEY = "taskpilot-ai-tasks";
const SETTINGS_KEY = "taskpilot-ai-settings";

const escapeHtml = (value) => String(value ?? "")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const loadTasks = () => {
  try {
    const tasks = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(tasks) ? tasks.filter(task => task && typeof task.id === "string") : [];
  } catch (error) {
    console.warn("Could not load saved tasks.", error);
    return [];
  }
};

const loadSettings = () => {
  try {
    return { dailyGoal: 5, darkTheme: true, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}")) };
  } catch (error) {
    console.warn("Could not load saved settings.", error);
    return { dailyGoal: 5, darkTheme: true };
  }
};

let tasks = loadTasks();
let settings = loadSettings();
let statusFilter = "all";
let priorityFilter = "all";
let searchQuery = "";

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function formatDate(dateString, options = {}) {
  if (!dateString) return "No due date";
  const date = new Date(`${dateString}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "No due date";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", ...options }).format(date);
}

function createId() {
  return globalThis.crypto?.randomUUID ? crypto.randomUUID() : `task-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function showToast(message) {
  const region = $("#toastRegion");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  region.append(toast);
  window.setTimeout(() => toast.remove(), 2600);
}

function switchView(viewName) {
  $$(".view").forEach(view => view.classList.toggle("active", view.dataset.viewSection === viewName));
  $$(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.view === viewName));
  $("#sidebar").classList.remove("open");
  $("#sidebarBackdrop").classList.remove("open");
  $("#menuButton").setAttribute("aria-expanded", "false");
  window.history.replaceState(null, "", `#${viewName}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function isOverdue(task) {
  return Boolean(task.dueDate && task.dueDate < todayKey() && !task.completed);
}

function getFilteredTasks() {
  return tasks.filter(task => {
    const matchesStatus = statusFilter === "all"
      || (statusFilter === "active" && !task.completed)
      || (statusFilter === "completed" && task.completed);
    const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;
    const haystack = `${task.title} ${task.notes || ""}`.toLowerCase();
    return matchesStatus && matchesPriority && haystack.includes(searchQuery);
  }).sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return (b.createdAt || "").localeCompare(a.createdAt || "");
  });
}

function renderStats() {
  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;
  const pending = total - completed;
  const rate = total ? Math.round((completed / total) * 100) : 0;
  $("#totalTasks").textContent = total;
  $("#completedTasks").textContent = completed;
  $("#pendingTasks").textContent = pending;
  $("#productivityRate").textContent = `${rate}%`;
  $("#ringPercent").textContent = `${rate}%`;
  $("#progressRing").style.setProperty("--progress", rate);
  $("#progressBar").style.width = `${rate}%`;
  $("#progressDetail").textContent = `${completed} of ${total} tasks completed`;
  $("#taskCountBadge").textContent = total;
  $("#progressMessage").textContent = rate === 100 && total ? "Excellent work — everything is complete!" : rate >= 60 ? "You’re building great momentum." : total ? "A little progress goes a long way." : "Ready for a productive day?";

  const todayCompleted = tasks.filter(task => task.completed && task.completedDate === todayKey()).length;
  $("#goalCompleted").textContent = todayCompleted;
  $("#goalTarget").textContent = settings.dailyGoal;
  $("#goalBar").style.width = `${Math.min(100, (todayCompleted / settings.dailyGoal) * 100)}%`;
  $("#legendCompleted").textContent = completed;
  $("#legendActive").textContent = pending;
  $("#donutPercent").textContent = `${rate}%`;
  $("#statusDonut").style.setProperty("--percent", rate);
}

function renderTodayTasks() {
  const container = $("#todayTaskList");
  const todayTasks = [...tasks].filter(task => !task.completed).sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 };
    return rank[a.priority || "low"] - rank[b.priority || "low"];
  }).slice(0, 4);

  if (!todayTasks.length) {
    container.innerHTML = `<div class="empty-state"><div><div class="empty-icon">✓</div><h3>${tasks.length ? "You’re all caught up" : "No tasks yet"}</h3><p>${tasks.length ? "Your active task list is clear." : "Create a task to start planning your day."}</p></div></div>`;
    return;
  }

  container.innerHTML = todayTasks.map(task => `
    <div class="today-task">
      <button class="check-button" type="button" data-complete-id="${escapeHtml(task.id)}" aria-label="Mark ${escapeHtml(task.title)} complete">✓</button>
      <div><strong>${escapeHtml(task.title)}</strong><br><small>${task.dueDate ? `Due ${formatDate(task.dueDate)}` : `${escapeHtml(task.priority || "medium")} priority`}</small></div>
      <span class="priority-badge ${escapeHtml(task.priority || "medium")}">${escapeHtml(task.priority || "medium")}</span>
    </div>
  `).join("");
}

function renderTaskList() {
  const filtered = getFilteredTasks();
  const container = $("#taskList");
  if (!filtered.length) {
    const hasTasks = tasks.length > 0;
    container.innerHTML = `<div class="empty-state"><div><div class="empty-icon">${hasTasks ? "⌕" : "＋"}</div><h3>${hasTasks ? "No matching tasks" : "Create your first task"}</h3><p>${hasTasks ? "Try changing your search or filters." : "Turn an idea into an actionable next step."}</p></div></div>`;
    return;
  }

  container.innerHTML = filtered.map(task => `
    <div class="task-row ${task.completed ? "completed" : ""}" data-task-id="${escapeHtml(task.id)}">
      <div class="task-main">
        <button class="check-button ${task.completed ? "checked" : ""}" type="button" data-complete-id="${escapeHtml(task.id)}" aria-label="${task.completed ? "Mark active" : "Mark complete"}: ${escapeHtml(task.title)}">${task.completed ? "✓" : ""}</button>
        <div class="task-text"><strong>${escapeHtml(task.title)}</strong>${task.notes ? `<small>${escapeHtml(task.notes)}</small>` : ""}</div>
      </div>
      <span class="priority-badge ${escapeHtml(task.priority || "medium")}">${escapeHtml(task.priority || "medium")}</span>
      <span class="due-date ${isOverdue(task) ? "overdue" : ""}">${task.dueDate ? `${isOverdue(task) ? "Overdue · " : ""}${formatDate(task.dueDate)}` : "No due date"}</span>
      <div class="row-actions">
        <button class="row-action" type="button" data-edit-id="${escapeHtml(task.id)}" aria-label="Edit ${escapeHtml(task.title)}">✎</button>
        <button class="row-action delete" type="button" data-delete-id="${escapeHtml(task.id)}" aria-label="Delete ${escapeHtml(task.title)}">⌫</button>
      </div>
    </div>
  `).join("");
}

function renderAnalytics() {
  const chart = $("#barChart");
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const now = new Date();
  const values = labels.map((_, index) => {
    const date = new Date(now);
    date.setDate(now.getDate() - ((6 - index)));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return tasks.filter(task => task.completed && task.completedDate === key).length;
  });
  const max = Math.max(settings.dailyGoal, ...values, 1);
  chart.innerHTML = labels.map((label, index) => `
    <div class="bar-column"><div class="bar" style="height:${Math.max(4, (values[index] / max) * 190)}px" title="${values[index]} completed"></div><span>${label}</span></div>
  `).join("");
}

function renderAll() {
  renderStats();
  renderTodayTasks();
  renderTaskList();
  renderAnalytics();
}

function openTaskDialog(task = null) {
  $("#taskForm").reset();
  $("#taskFormError").textContent = "";
  $("#taskId").value = task?.id || "";
  $("#taskDialogTitle").textContent = task ? "Edit task" : "Create a task";
  $("#taskTitle").value = task?.title || "";
  $("#taskNotes").value = task?.notes || "";
  $("#taskPriority").value = task?.priority || "medium";
  $("#taskDueDate").value = task?.dueDate || "";
  $("#taskDialog").showModal();
  window.setTimeout(() => $("#taskTitle").focus(), 50);
}

function closeTaskDialog() {
  $("#taskDialog").close();
}

function openGoalDialog() {
  $("#goalInputNumber").value = settings.dailyGoal;
  $("#goalDialog").showModal();
  window.setTimeout(() => $("#goalInputNumber").select(), 50);
}

function closeGoalDialog() {
  $("#goalDialog").close();
}

function toggleTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task) return;
  task.completed = !task.completed;
  task.completedDate = task.completed ? todayKey() : null;
  saveTasks();
  renderAll();
  showToast(task.completed ? "Task completed" : "Task moved back to active");
}

function editTask(id) {
  const task = tasks.find(item => item.id === id);
  if (task) openTaskDialog(task);
}

function deleteTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task) return;
  if (!window.confirm(`Delete "${task.title}"?`)) return;
  tasks = tasks.filter(item => item.id !== id);
  saveTasks();
  renderAll();
  showToast("Task deleted");
}

// Task form validation and escaping happen at render time; no user content is injected as HTML.
$("#taskForm").addEventListener("submit", event => {
  event.preventDefault();
  const title = $("#taskTitle").value.trim();
  if (!title) {
    $("#taskFormError").textContent = "Please enter a task name.";
    $("#taskTitle").focus();
    return;
  }
  if (title.length > 120) {
    $("#taskFormError").textContent = "Task names must be 120 characters or fewer.";
    return;
  }

  const id = $("#taskId").value;
  if (id) {
    const task = tasks.find(item => item.id === id);
    if (task) Object.assign(task, {
      title,
      notes: $("#taskNotes").value.trim(),
      priority: $("#taskPriority").value,
      dueDate: $("#taskDueDate").value
    });
  } else {
    tasks.push({
      id: createId(),
      title,
      notes: $("#taskNotes").value.trim(),
      priority: $("#taskPriority").value,
      dueDate: $("#taskDueDate").value,
      completed: false,
      completedDate: null,
      createdAt: new Date().toISOString()
    });
  }
  saveTasks();
  closeTaskDialog();
  renderAll();
  showToast(id ? "Task updated" : "Task created");
});

$("#goalForm").addEventListener("submit", event => {
  event.preventDefault();
  const value = Number($("#goalInputNumber").value);
  if (!Number.isInteger(value) || value < 1 || value > 30) return;
  settings.dailyGoal = value;
  saveSettings();
  closeGoalDialog();
  renderAll();
  showToast("Daily goal updated");
});

$$("[data-view]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.view)));
$$("[data-view-link]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.viewLink)));
$("#quickAddButton").addEventListener("click", () => openTaskDialog());
$("#tasksAddButton").addEventListener("click", () => openTaskDialog());
$("#closeTaskDialog").addEventListener("click", closeTaskDialog);
$("#cancelTaskDialog").addEventListener("click", closeTaskDialog);
$("#editGoalButton").addEventListener("click", openGoalDialog);
$("#settingsGoalButton").addEventListener("click", openGoalDialog);
$("#closeGoalDialog").addEventListener("click", closeGoalDialog);
$("#cancelGoalDialog").addEventListener("click", closeGoalDialog);

$("#taskSearch").addEventListener("input", event => {
  searchQuery = event.target.value.trim().toLowerCase();
  renderTaskList();
});
$("#statusFilters").addEventListener("click", event => {
  const button = event.target.closest("[data-status]");
  if (!button) return;
  statusFilter = button.dataset.status;
  $$(".filter-button").forEach(item => item.classList.toggle("active", item === button));
  renderTaskList();
});
$("#priorityFilter").addEventListener("change", event => {
  priorityFilter = event.target.value;
  renderTaskList();
});

$("#taskList").addEventListener("click", event => {
  const complete = event.target.closest("[data-complete-id]");
  const edit = event.target.closest("[data-edit-id]");
  const remove = event.target.closest("[data-delete-id]");
  if (complete) toggleTask(complete.dataset.completeId);
  else if (edit) editTask(edit.dataset.editId);
  else if (remove) deleteTask(remove.dataset.deleteId);
});
$("#todayTaskList").addEventListener("click", event => {
  const complete = event.target.closest("[data-complete-id]");
  if (complete) toggleTask(complete.dataset.completeId);
});

$("#darkThemeToggle").addEventListener("change", event => {
  settings.darkTheme = event.target.checked;
  saveSettings();
  document.documentElement.style.filter = event.target.checked ? "" : "invert(.08)";
  showToast(event.target.checked ? "Dark theme enabled" : "Dark theme preference updated");
});

$("#clearTasksButton").addEventListener("click", () => {
  if (!tasks.length) {
    showToast("There are no saved tasks to clear");
    return;
  }
  if (!window.confirm("Clear all saved tasks? This cannot be undone.")) return;
  tasks = [];
  saveTasks();
  renderAll();
  showToast("All tasks cleared");
});

$("#goalInput").addEventListener("input", event => {
  $("#goalCharacterCount").textContent = `${event.target.value.length} / 500`;
});

// Local template engine. This is intentionally not presented as AI output from an external model.
const planningTemplates = [
  { keyword: /launch|website|app|portfolio|product|release|publish/, title: "Plan and launch", steps: [
    ["Define success", "Write down the audience, launch goal, and three measurable outcomes."],
    ["Create an inventory", "List required pages, features, assets, and tools, then mark each as must-have or optional."],
    ["Build in milestones", "Divide the work into setup, creation, review, and launch phases."],
    ["Test before launch", "Use a short checklist to test core flows, links, content, and mobile layouts."],
    ["Release and review", "Set a launch date, publish, then schedule a 48-hour review."]
  ]},
  { keyword: /learn|study|course|exam|language|skill/, title: "Build a learning plan", steps: [
    ["Set the learning target", "Define the exact skill level or result you want to reach."],
    ["Break it into modules", "Divide the subject into three to five core topics."],
    ["Schedule practice", "Reserve focused practice blocks across at least four days this week."],
    ["Test understanding", "Create or complete a short exercise after every topic."],
    ["Review and improve", "Identify weak areas and turn them into a final practice list."]
  ]},
  { keyword: /fitness|exercise|health|run|gym|workout|diet/, title: "Create a healthy routine", steps: [
    ["Choose a realistic goal", "Select one measurable, achievable outcome for the next two weeks."],
    ["Plan your baseline", "Choose the minimum session or routine you can complete consistently."],
    ["Schedule the week", "Add specific activity and recovery blocks to your calendar."],
    ["Track each session", "Record completion, effort, and how you feel afterward."],
    ["Adjust safely", "Review results after one week and increase gradually."]
  ]},
  { keyword: /.*/, title: "Turn the goal into action", steps: [
    ["Clarify the outcome", "Define what success looks like and what should be true when it is complete."],
    ["Identify prerequisites", "List information, materials, decisions, and help you need before starting."],
    ["Choose small milestones", "Break the goal into five manageable checkpoints."],
    ["Assign time blocks", "Put the first two checkpoints on your calendar."],
    ["Set a review point", "Schedule a check-in to measure progress and adjust the plan."]
  ]}
];

$("#generatePlanButton").addEventListener("click", () => {
  const goal = $("#goalInput").value.trim();
  if (!goal) {
    showToast("Enter a goal to generate a plan");
    $("#goalInput").focus();
    return;
  }
  const template = planningTemplates.find(item => item.keyword.test(goal)) || planningTemplates.at(-1);
  const result = $("#planResult");
  result.innerHTML = `
    <div class="plan-header"><div><p class="eyebrow">GENERATED LOCALLY</p><h2>${escapeHtml(template.title)}</h2></div><span class="template-tag">Local template</span></div>
    <div class="plan-steps">${template.steps.map((step, index) => `
      <div class="plan-step"><span class="step-number">${index + 1}</span><div><strong>${escapeHtml(step[0])}</strong><p>${escapeHtml(step[1])}</p></div></div>
    `).join("")}</div>
    <div class="plan-buttons"><button class="secondary-button" id="copyPlanButton" type="button">Copy plan</button><button class="primary-button" id="addPlanTasksButton" type="button">Add to tasks</button></div>
  `;
  $("#addPlanTasksButton").addEventListener("click", () => {
    template.steps.forEach((step, index) => {
      tasks.push({
        id: createId(),
        title: `${step[0]} — ${goal.slice(0, 40)}${goal.length > 40 ? "..." : ""}`,
        notes: step[1],
        priority: index < 2 ? "high" : "medium",
        dueDate: "",
        completed: false,
        completedDate: null,
        createdAt: new Date().toISOString()
      });
    });
    saveTasks();
    renderAll();
    showToast("Plan steps added to your tasks");
  });
  $("#copyPlanButton").addEventListener("click", async () => {
    const text = `${goal}\n\n${template.steps.map((step, index) => `${index + 1}. ${step[0]} — ${step[1]}`).join("\n")}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Plan copied");
    } catch (error) {
      showToast("Clipboard access is unavailable");
    }
  });
});

$("#menuButton").addEventListener("click", () => {
  const open = $("#sidebar").classList.toggle("open");
  $("#sidebarBackdrop").classList.toggle("open", open);
  $("#menuButton").setAttribute("aria-expanded", String(open));
});
$("#sidebarBackdrop").addEventListener("click", () => {
  $("#sidebar").classList.remove("open");
  $("#sidebarBackdrop").classList.remove("open");
  $("#menuButton").setAttribute("aria-expanded", "false");
});

[$("#taskDialog"), $("#goalDialog")].forEach(dialog => {
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
});

function initialize() {
  const now = new Date();
  $("#topDate").textContent = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(now);
  $("#currentDate").textContent = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now);
  const hour = now.getHours();
  $("#welcomeHeading").textContent = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  $("#darkThemeToggle").checked = settings.darkTheme;

  const motivations = [
    "Small steps every day lead to big results.",
    "Focus on progress, not perfection.",
    "You don’t need to rush; you only need to continue.",
    "Make the next action obvious.",
    "Consistency turns effort into momentum."
  ];
  $("#motivationMessage").textContent = motivations[now.getDate() % motivations.length];

  const initialView = location.hash.slice(1);
  switchView(["dashboard", "tasks", "assistant", "analytics", "settings", "about"].includes(initialView) ? initialView : "dashboard");
  renderAll();
}

initialize();
