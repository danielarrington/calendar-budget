const STORAGE_KEY = "ledger-lane-state";
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TIMELINE_DAYS = 45;
const CATEGORY_OPTIONS = ["Housing", "Utilities", "Insurance", "Debt", "Food", "Transport", "Health", "Income", "Savings", "Other"];

const defaultState = {
  startingBalance: 2400,
  entries: [
    createSeedEntry("income", "Primary paycheck", 1850, "2026-04-10", "Income", "Biweekly deposit", "biweekly"),
    createSeedEntry("bill", "Rent", 1325, "2026-04-12", "Housing", "Apartment lease", "monthly"),
    createSeedEntry("bill", "Electric", 92, "2026-04-15", "Utilities", "Utility estimate", "monthly"),
    createSeedEntry("income", "Freelance payout", 420, "2026-04-18", "Income", "Design retainer", "monthly"),
    createSeedEntry("bill", "Car insurance", 146, "2026-04-20", "Insurance", "Monthly premium", "monthly"),
    createSeedEntry("bill", "Internet", 78, "2026-04-24", "Utilities", "Home service", "monthly")
  ]
};

let state = structuredClone(defaultState);
let currentMonth = new Date();
currentMonth.setDate(1);
let selectedDate = isoDate(new Date());
let editingEntryId = null;

const refs = {
  weekdayRow: document.getElementById("weekdayRow"),
  calendarGrid: document.getElementById("calendarGrid"),
  monthLabel: document.getElementById("monthLabel"),
  selectedMonthLabel: document.getElementById("selectedMonthLabel"),
  agendaHeading: document.getElementById("agendaHeading"),
  agendaMeta: document.getElementById("agendaMeta"),
  agendaList: document.getElementById("agendaList"),
  timelineList: document.getElementById("timelineList"),
  timelineTypeFilter: document.getElementById("timelineTypeFilter"),
  incomeValue: document.getElementById("incomeValue"),
  billsValue: document.getElementById("billsValue"),
  outlookValue: document.getElementById("outlookValue"),
  monthPickerButton: document.getElementById("monthPickerButton"),
  monthPickerFlyout: document.getElementById("monthPickerFlyout"),
  monthSelect: document.getElementById("monthSelect"),
  yearSelect: document.getElementById("yearSelect"),
  applyMonthButton: document.getElementById("applyMonthButton"),
  startingBalanceValue: document.getElementById("startingBalanceValue"),
  startingBalanceInput: document.getElementById("startingBalanceInput"),
  saveBalanceButton: document.getElementById("saveBalanceButton"),
  settingsToggleButton: document.getElementById("settingsToggleButton"),
  settingsFlyout: document.getElementById("settingsFlyout"),
  entryToggleButton: document.getElementById("entryToggleButton"),
  entryFlyout: document.getElementById("entryFlyout"),
  entryForm: document.getElementById("entryForm"),
  submitEntryButton: document.getElementById("submitEntryButton"),
  cancelEditButton: document.getElementById("cancelEditButton"),
  prevMonthButton: document.getElementById("prevMonthButton"),
  nextMonthButton: document.getElementById("nextMonthButton"),
  agendaItemTemplate: document.getElementById("agendaItemTemplate")
};

initialize();

async function initialize() {
  state = await loadState();

  DAY_NAMES.forEach((day) => {
    const label = document.createElement("span");
    label.textContent = day;
    refs.weekdayRow.appendChild(label);
  });

  refs.startingBalanceInput.value = state.startingBalance.toFixed(2);
  populateYearOptions();
  setFormDefaults();

  refs.prevMonthButton.addEventListener("click", () => shiftMonth(-1));
  refs.nextMonthButton.addEventListener("click", () => shiftMonth(1));
  refs.monthPickerButton.addEventListener("click", () => toggleFlyout("month"));
  refs.applyMonthButton.addEventListener("click", applyMonthSelection);
  refs.saveBalanceButton.addEventListener("click", updateStartingBalance);
  refs.settingsToggleButton.addEventListener("click", () => toggleFlyout("settings"));
  refs.entryToggleButton.addEventListener("click", toggleEntryFlyout);
  refs.entryForm.addEventListener("submit", handleEntrySubmit);
  refs.cancelEditButton.addEventListener("click", resetEntryForm);
  refs.entryForm.elements.type.addEventListener("change", syncCategoryForType);
  refs.timelineTypeFilter.addEventListener("change", renderTimeline);
  document.addEventListener("click", handleDocumentClick);

  render();
}

function render() {
  renderSummary();
  renderCalendar();
  renderAgenda();
  renderTimeline();
}

function renderSummary() {
  const monthStartIso = isoDate(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1));
  const monthEndIso = isoDate(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0));
  const monthEntries = getOccurrencesBetween(monthStartIso, monthEndIso);
  const income = sumByType(monthEntries, "income");
  const bills = sumByType(monthEntries, "bill");
  const rolledBalance = getBalanceBefore(monthStartIso);

  refs.selectedMonthLabel.textContent = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric"
  });
  refs.startingBalanceValue.textContent = formatCurrency(rolledBalance);
  refs.incomeValue.textContent = formatCurrency(income);
  refs.billsValue.textContent = formatCurrency(bills);
  refs.outlookValue.textContent = formatCurrency(rolledBalance + income - bills);
}

function renderCalendar() {
  refs.calendarGrid.innerHTML = "";
  refs.monthLabel.textContent = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric"
  });
  refs.monthSelect.value = `${currentMonth.getMonth()}`;
  refs.yearSelect.value = `${currentMonth.getFullYear()}`;

  const firstVisibleDay = startOfCalendar(currentMonth);
  const lastVisibleDay = addDays(firstVisibleDay, 41);
  const entriesByDate = groupEntriesByDate(getOccurrencesBetween(isoDate(firstVisibleDay), isoDate(lastVisibleDay)));

  for (let offset = 0; offset < 42; offset += 1) {
    const day = addDays(firstVisibleDay, offset);
    const dayIso = isoDate(day);
    const entries = (entriesByDate.get(dayIso) || []).sort(compareOccurrences);

    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calendar-day";
    cell.setAttribute("aria-label", calendarDayLabel(day, entries));
    if (day.getMonth() !== currentMonth.getMonth()) {
      cell.classList.add("is-other-month");
    }
    if (dayIso === selectedDate) {
      cell.classList.add("is-selected");
    }
    if (dayIso === isoDate(new Date())) {
      cell.classList.add("is-today");
    }
    cell.addEventListener("click", () => {
      selectedDate = dayIso;
      renderCalendar();
      renderAgenda();
    });

    const number = document.createElement("span");
    number.className = "day-number";
    number.textContent = `${day.getDate()}`;
    cell.appendChild(number);

    if (entries.length) {
      const indicators = document.createElement("span");
      indicators.className = "day-indicators";

      const hasIncome = entries.some((entry) => entry.type === "income");
      const hasBills = entries.some((entry) => entry.type === "bill");
      if (hasIncome) {
        indicators.appendChild(createDayIndicator("income", "Has payday"));
      }
      if (hasBills) {
        indicators.appendChild(createDayIndicator("bill", "Has bill"));
      }
      cell.appendChild(indicators);
    }

    refs.calendarGrid.appendChild(cell);
  }
}

function renderAgenda() {
  const entries = getOccurrencesForDate(selectedDate).sort(compareOccurrences);
  const headingDate = new Date(`${selectedDate}T00:00:00`);

  refs.agendaHeading.textContent = headingDate.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
  refs.agendaMeta.textContent = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;
  refs.agendaList.innerHTML = "";

  if (!entries.length) {
    refs.agendaList.appendChild(createEmptyState("Nothing scheduled for this day yet."));
    return;
  }

  entries.forEach((occurrence) => {
    const node = refs.agendaItemTemplate.content.cloneNode(true);
    node.querySelector(".entry-title").textContent = occurrence.title;
    node.querySelector(".entry-notes").textContent = occurrence.notes || "No notes";

    const category = node.querySelector(".entry-category");
    category.textContent = occurrence.category;
    category.classList.add("tag-chip");

    const repeat = node.querySelector(".entry-repeat");
    if (occurrence.recurrence === "none") {
      repeat.remove();
    } else {
      repeat.textContent = recurrenceLabel(occurrence.recurrence);
      repeat.classList.add("tag-chip", "tag-chip-accent");
    }

    const typeLabel = node.querySelector(".entry-type");
    typeLabel.textContent = occurrence.type === "income" ? "Payday" : "Bill";
    typeLabel.classList.add(occurrence.type === "income" ? "income-text" : "bill-text");

    const amount = node.querySelector(".entry-amount");
    amount.textContent = `${occurrence.type === "income" ? "+" : "-"}${formatCurrency(occurrence.amount)}`;
    amount.classList.add(occurrence.type === "income" ? "income-text" : "bill-text");

    node.querySelector(".edit-entry-button").addEventListener("click", (event) => {
      event.stopPropagation();
      beginEditing(occurrence);
    });

    const deleteButton = node.querySelector(".delete-entry-button");
    deleteButton.textContent = occurrence.recurrence === "none" ? "Delete" : "Delete this";
    deleteButton.addEventListener("click", () => removeOccurrence(occurrence));

    if (occurrence.recurrence !== "none") {
      const deleteSeriesButton = document.createElement("button");
      deleteSeriesButton.className = "delete-series-button";
      deleteSeriesButton.type = "button";
      deleteSeriesButton.textContent = "Delete series";
      deleteSeriesButton.addEventListener("click", () => removeSeries(occurrence));
      node.querySelector(".entry-actions").appendChild(deleteSeriesButton);
    }
    refs.agendaList.appendChild(node);
  });
}

function renderTimeline() {
  refs.timelineList.innerHTML = "";
  const today = stripTime(new Date());
  const todayIso = isoDate(today);
  const rangeEndIso = isoDate(addDays(today, TIMELINE_DAYS));
  const upcoming = getOccurrencesBetween(todayIso, rangeEndIso).sort(compareOccurrences);
  const typeFilter = refs.timelineTypeFilter.value;
  const visibleUpcoming = typeFilter === "all"
    ? upcoming
    : upcoming.filter((entry) => entry.type === typeFilter);

  if (!upcoming.length) {
    refs.timelineList.appendChild(createEmptyState("Add bills and paydays to build your upcoming cash timeline."));
    return;
  }

  if (!visibleUpcoming.length) {
    refs.timelineList.appendChild(createEmptyState(`No ${typeFilter === "income" ? "paydays" : "bills"} in the next ${TIMELINE_DAYS} days.`));
    return;
  }

  let runningBalance = getBalanceBefore(todayIso);
  upcoming.forEach((entry) => {
    runningBalance += entry.type === "income" ? entry.amount : -entry.amount;
    if (!visibleUpcoming.includes(entry)) {
      return;
    }
    const card = document.createElement("button");
    card.type = "button";
    card.className = "timeline-card";
    card.addEventListener("click", () => {
      selectedDate = entry.date;
      currentMonth = new Date(`${entry.date}T00:00:00`);
      currentMonth.setDate(1);
      render();
    });

    const left = document.createElement("div");
    left.className = "timeline-main";
    const title = document.createElement("p");
    title.className = "timeline-title";
    title.textContent = entry.title;
    const tags = document.createElement("div");
    tags.className = "timeline-tags";
    tags.append(createTag(entry.category));
    if (entry.recurrence !== "none") {
      tags.append(createTag(recurrenceLabel(entry.recurrence), "tag-chip-accent"));
    }
    const date = document.createElement("p");
    date.className = "timeline-date";
    date.textContent = new Date(`${entry.date}T00:00:00`).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
    left.append(title, tags, date);

    const right = document.createElement("div");
    right.className = "timeline-amounts";
    const type = document.createElement("span");
    type.className = `timeline-type ${entry.type === "income" ? "income-text" : "bill-text"}`;
    type.textContent = entry.type === "income" ? "Payday" : "Bill";
    const amount = document.createElement("strong");
    amount.className = entry.type === "income" ? "income-text" : "bill-text";
    amount.textContent = `${entry.type === "income" ? "+" : "-"}${formatCurrency(entry.amount)}`;
    const running = document.createElement("span");
    running.className = "timeline-running";
    running.textContent = `Projected balance ${formatCurrency(runningBalance)}`;
    right.append(type, amount, running);

    card.append(left, right);
    refs.timelineList.appendChild(card);
  });
}

function handleEntrySubmit(event) {
  event.preventDefault();
  const formData = new FormData(refs.entryForm);
  const editMode = refs.entryForm.dataset.editMode || "";
  const sourceEntryId = refs.entryForm.dataset.sourceEntryId || "";
  const entry = {
    id: `${formData.get("entryId") || crypto.randomUUID()}`,
    type: `${formData.get("type")}`,
    title: `${formData.get("title")}`.trim(),
    amount: Number(formData.get("amount")),
    date: `${formData.get("date")}`,
    category: `${formData.get("category")}`,
    recurrence: `${formData.get("recurrence") || "none"}`,
    notes: `${formData.get("notes")}`.trim()
  };

  if (!entry.title || !entry.date || !CATEGORY_OPTIONS.includes(entry.category) || !Number.isFinite(entry.amount) || entry.amount <= 0) {
    return;
  }

  if (editingEntryId && editMode === "series") {
    state.entries = state.entries.map((current) => current.id === editingEntryId ? entry : current);
  } else if (editingEntryId && editMode === "occurrence") {
    state.entries = state.entries.map((current) => {
      if (current.id !== sourceEntryId) {
        return current;
      }
      return {
        ...current,
        excludedDates: Array.from(new Set([...(current.excludedDates || []), entry.date])).sort()
      };
    });
    state.entries.push({
      ...entry,
      recurrence: "none",
      excludedDates: []
    });
  } else {
    state.entries.push({
      ...entry,
      excludedDates: []
    });
  }

  selectedDate = entry.date;
  currentMonth = new Date(`${entry.date}T00:00:00`);
  currentMonth.setDate(1);
  saveState();
  closeFlyouts();
  resetEntryForm();
  render();
}

function updateStartingBalance() {
  const nextValue = Number(refs.startingBalanceInput.value);
  if (!Number.isFinite(nextValue) || nextValue < 0) {
    return;
  }

  state.startingBalance = nextValue;
  saveState();
  closeFlyouts();
  renderSummary();
  renderTimeline();
}

function removeEntry(entryId) {
  if (editingEntryId === entryId) {
    resetEntryForm();
  }
  state.entries = state.entries.filter((entry) => entry.id !== entryId);
  saveState();
  render();
}

function removeOccurrence(occurrence) {
  const entry = state.entries.find((item) => item.id === occurrence.id);
  if (!entry) {
    return;
  }

  if (entry.recurrence === "none") {
    removeEntry(entry.id);
    return;
  }

  if (editingEntryId === entry.id) {
    resetEntryForm();
  }

  entry.excludedDates = Array.from(new Set([...(entry.excludedDates || []), occurrence.date])).sort();
  saveState();
  render();
}

function removeSeries(occurrence) {
  const entry = state.entries.find((item) => item.id === occurrence.id);
  if (!entry) {
    return;
  }
  const confirmed = window.confirm(`Delete the entire "${entry.title}" series? This will remove every repeating occurrence.`);
  if (!confirmed) {
    return;
  }
  removeEntry(entry.id);
}

function beginEditing(occurrence) {
  const entry = state.entries.find((item) => item.id === occurrence.id);
  if (!entry) {
    return;
  }

  const isSeriesEdit = entry.recurrence === "none" || occurrence.date === entry.date;
  const nextEditId = isSeriesEdit ? entry.id : crypto.randomUUID();

  editingEntryId = nextEditId;
  refs.entryForm.elements.entryId.value = nextEditId;
  refs.entryForm.elements.type.value = entry.type;
  refs.entryForm.elements.title.value = entry.title;
  refs.entryForm.elements.amount.value = entry.amount;
  refs.entryForm.elements.date.value = occurrence.date;
  refs.entryForm.elements.category.value = entry.category;
  refs.entryForm.elements.recurrence.value = isSeriesEdit ? entry.recurrence : "none";
  refs.entryForm.elements.notes.value = entry.notes || "";
  refs.submitEntryButton.textContent = "Save changes";
  refs.cancelEditButton.hidden = false;
  refs.entryForm.dataset.sourceEntryId = entry.id;
  refs.entryForm.dataset.editMode = isSeriesEdit ? "series" : "occurrence";
  closeFlyouts();
  openFlyout("entry");
}

function resetEntryForm() {
  editingEntryId = null;
  refs.entryForm.reset();
  setFormDefaults();
  refs.submitEntryButton.textContent = "Save to calendar";
  refs.cancelEditButton.hidden = true;
  refs.entryForm.dataset.sourceEntryId = "";
  refs.entryForm.dataset.editMode = "";
}

function setFormDefaults() {
  refs.entryForm.elements.entryId.value = "";
  refs.entryForm.elements.type.value = "income";
  refs.entryForm.elements.category.value = "Income";
  refs.entryForm.elements.recurrence.value = "none";
  refs.entryForm.elements.date.value = selectedDate;
}

function syncCategoryForType() {
  const currentCategory = refs.entryForm.elements.category.value;
  if (refs.entryForm.elements.type.value === "income" && currentCategory !== "Income") {
    refs.entryForm.elements.category.value = "Income";
  }
}

function toggleEntryFlyout() {
  if (refs.entryFlyout.hidden && !editingEntryId) {
    refs.entryForm.elements.date.value = selectedDate;
  }
  toggleFlyout("entry");
}

function toggleFlyout(name) {
  const isOpen = name === "entry"
    ? !refs.entryFlyout.hidden
    : name === "settings"
      ? !refs.settingsFlyout.hidden
      : !refs.monthPickerFlyout.hidden;
  closeFlyouts();
  if (!isOpen) {
    openFlyout(name);
  }
}

function openFlyout(name) {
  if (name === "entry") {
    refs.entryFlyout.hidden = false;
  }
  if (name === "settings") {
    refs.settingsFlyout.hidden = false;
  }
  if (name === "month") {
    refs.monthPickerFlyout.hidden = false;
  }
}

function closeFlyouts() {
  refs.entryFlyout.hidden = true;
  refs.settingsFlyout.hidden = true;
  refs.monthPickerFlyout.hidden = true;
}

function handleDocumentClick(event) {
  const target = event.target;
  if (
    refs.entryFlyout.contains(target) ||
    refs.entryToggleButton.contains(target) ||
    refs.settingsFlyout.contains(target) ||
    refs.settingsToggleButton.contains(target) ||
    refs.monthPickerFlyout.contains(target) ||
    refs.monthPickerButton.contains(target)
  ) {
    return;
  }
  closeFlyouts();
}

function applyMonthSelection() {
  currentMonth = new Date(Number(refs.yearSelect.value), Number(refs.monthSelect.value), 1);
  selectedDate = isoDate(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1));
  closeFlyouts();
  render();
}

function populateYearOptions() {
  const thisYear = new Date().getFullYear();
  const startYear = thisYear - 5;
  const endYear = thisYear + 7;

  refs.yearSelect.innerHTML = "";
  for (let year = startYear; year <= endYear; year += 1) {
    const option = document.createElement("option");
    option.value = `${year}`;
    option.textContent = `${year}`;
    refs.yearSelect.appendChild(option);
  }
}

function shiftMonth(amount) {
  currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + amount, 1);
  selectedDate = isoDate(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1));
  render();
}

function getOccurrencesForDate(dateIso) {
  return getOccurrencesBetween(dateIso, dateIso);
}

function getOccurrencesBetween(startIso, endIso) {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  return state.entries.flatMap((entry) => expandEntryBetween(entry, start, end));
}

function expandEntryBetween(entry, start, end) {
  const occurrences = [];
  let current = new Date(`${entry.date}T00:00:00`);

  if (current > end) {
    return occurrences;
  }

  while (current < start) {
    if (entry.recurrence === "none") {
      return occurrences;
    }
    current = nextOccurrenceDate(current, entry.recurrence, entry.date);
  }

  while (current <= end) {
    const occurrenceDate = isoDate(current);
    if (!(entry.excludedDates || []).includes(occurrenceDate)) {
      occurrences.push({
        ...entry,
        date: occurrenceDate
      });
    }
    if (entry.recurrence === "none") {
      break;
    }
    current = nextOccurrenceDate(current, entry.recurrence, entry.date);
  }

  return occurrences;
}

function nextOccurrenceDate(currentDate, recurrence, anchorDateIso) {
  const current = new Date(currentDate);
  if (recurrence === "weekly") {
    current.setDate(current.getDate() + 7);
    return current;
  }
  if (recurrence === "biweekly") {
    current.setDate(current.getDate() + 14);
    return current;
  }
  if (recurrence === "monthly") {
    return shiftByMonths(current, anchorDateIso, 1);
  }
  if (recurrence === "quarterly") {
    return shiftByMonths(current, anchorDateIso, 3);
  }
  if (recurrence === "yearly") {
    return shiftByMonths(current, anchorDateIso, 12);
  }
  return new Date(current.getTime() + 1);
}

function shiftByMonths(currentDate, anchorDateIso, monthStep) {
  const current = new Date(currentDate);
  const anchor = new Date(`${anchorDateIso}T00:00:00`);
  const targetMonth = current.getMonth() + monthStep;
  const targetYear = current.getFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  return new Date(targetYear, normalizedMonth, Math.min(anchor.getDate(), lastDay));
}

function getBalanceBefore(dateIso) {
  const earliest = getEarliestEntryDate();
  const priorEnd = isoDate(addDays(new Date(`${dateIso}T00:00:00`), -1));
  if (priorEnd < earliest) {
    return state.startingBalance;
  }
  const priorEntries = getOccurrencesBetween(earliest, priorEnd);
  return state.startingBalance + priorEntries.reduce((sum, entry) => sum + (entry.type === "income" ? entry.amount : -entry.amount), 0);
}

function getEarliestEntryDate() {
  if (!state.entries.length) {
    return isoDate(new Date());
  }
  return state.entries.reduce((earliest, entry) => entry.date < earliest ? entry.date : earliest, state.entries[0].date);
}

function groupEntriesByDate(entries) {
  const grouped = new Map();
  entries.forEach((entry) => {
    const list = grouped.get(entry.date) || [];
    list.push(entry);
    grouped.set(entry.date, list);
  });
  return grouped;
}

function sumByType(entries, type) {
  return entries
    .filter((entry) => entry.type === type)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

function startOfCalendar(monthDate) {
  const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  return addDays(first, -first.getDay());
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function stripTime(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isoDate(date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}

function compareOccurrences(a, b) {
  const byDate = a.date.localeCompare(b.date);
  if (byDate !== 0) {
    return byDate;
  }
  if (a.type === b.type) {
    return a.title.localeCompare(b.title);
  }
  return a.type === "income" ? -1 : 1;
}

function createEmptyState(message) {
  const node = document.createElement("div");
  node.className = "empty-state";
  node.textContent = message;
  return node;
}

function createTag(text, extraClass = "") {
  const tag = document.createElement("span");
  tag.className = `tag-chip ${extraClass}`.trim();
  tag.textContent = text;
  return tag;
}

function createDayIndicator(type, label) {
  const indicator = document.createElement("span");
  indicator.className = `day-indicator ${type}`;
  indicator.setAttribute("aria-hidden", "true");
  indicator.title = label;
  return indicator;
}

function calendarDayLabel(day, entries) {
  const dateLabel = day.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric"
  });
  if (!entries.length) {
    return dateLabel;
  }
  const incomeCount = entries.filter((entry) => entry.type === "income").length;
  const billCount = entries.filter((entry) => entry.type === "bill").length;
  const parts = [];
  if (incomeCount) {
    parts.push(`${incomeCount} ${incomeCount === 1 ? "payday" : "paydays"}`);
  }
  if (billCount) {
    parts.push(`${billCount} ${billCount === 1 ? "bill" : "bills"}`);
  }
  return `${dateLabel}, ${parts.join(" and ")}`;
}

function recurrenceLabel(recurrence) {
  if (recurrence === "weekly") {
    return "Weekly";
  }
  if (recurrence === "biweekly") {
    return "Biweekly";
  }
  if (recurrence === "monthly") {
    return "Monthly";
  }
  if (recurrence === "quarterly") {
    return "Quarterly";
  }
  if (recurrence === "yearly") {
    return "Yearly";
  }
  return "One time";
}

function createSeedEntry(type, title, amount, date, category, notes, recurrence = "none") {
  return {
    id: crypto.randomUUID(),
    type,
    title,
    amount,
    date,
    category,
    notes,
    recurrence,
    excludedDates: []
  };
}

function normalizeEntry(entry) {
  return {
    id: entry.id || crypto.randomUUID(),
    type: entry.type === "bill" ? "bill" : "income",
    title: `${entry.title || "Untitled entry"}`.trim(),
    amount: Number(entry.amount) || 0,
    date: `${entry.date || isoDate(new Date())}`,
    category: normalizeCategory(entry.category, entry.type),
    notes: `${entry.notes || ""}`.trim(),
    recurrence: normalizeRecurrence(entry.recurrence),
    excludedDates: Array.isArray(entry.excludedDates) ? entry.excludedDates.filter((date) => typeof date === "string").sort() : []
  };
}

function normalizeCategory(category, type) {
  if (CATEGORY_OPTIONS.includes(category)) {
    return category;
  }
  return type === "income" ? "Income" : "Other";
}

function normalizeRecurrence(recurrence) {
  return ["none", "weekly", "biweekly", "monthly", "quarterly", "yearly"].includes(recurrence) ? recurrence : "none";
}

async function loadState() {
  const desktopState = await loadDesktopState();
  if (desktopState) {
    return normalizeState(desktopState);
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultState));
    return structuredClone(defaultState);
  }

  try {
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    await saveDesktopState(normalized);
    return normalized;
  } catch {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultState));
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  saveDesktopState(state);
}

function normalizeState(rawState) {
  return {
    startingBalance: Number(rawState.startingBalance) || 0,
    entries: Array.isArray(rawState.entries) ? rawState.entries.map(normalizeEntry).filter((entry) => entry.amount > 0) : []
  };
}

async function loadDesktopState() {
  if (!window.desktopBridge || typeof window.desktopBridge.loadState !== "function") {
    return null;
  }
  try {
    return await window.desktopBridge.loadState();
  } catch {
    return null;
  }
}

function saveDesktopState(nextState) {
  if (!window.desktopBridge || typeof window.desktopBridge.saveState !== "function") {
    return Promise.resolve(false);
  }
  return window.desktopBridge.saveState(nextState).catch(() => false);
}
