(() => {
  const {
    areas,
    categories,
    allowedRulesForCategory,
    categoriesForArea,
    fiscalMonths,
    isValidRule,
    isJapaneseHoliday,
    isClosedForCollection,
    loadSavedRules,
    resetRules,
    saveRules
  } = window.CollectionRules;
  const areaSelect = document.getElementById("area-select");
  const yearInput = document.getElementById("year-input");
  const title = document.getElementById("calendar-title");
  const calendar = document.getElementById("annual-calendar");
  const printCalendarButton = document.getElementById("print-calendar");
  const rulesTable = document.getElementById("rules-table");
  const rulesStatus = document.getElementById("rules-status");
  const editRulesButton = document.getElementById("edit-rules");
  const saveRulesButton = document.getElementById("save-rules");
  const cancelRulesButton = document.getElementById("cancel-rules");
  const resetRulesButton = document.getElementById("reset-rules");
  const viewStorageKey = "gomi-calendar.north-akita.view.v1";
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  const printAreaNames = new Map([
    ["東北", "道城～大野台駅前団地"],
    ["西南", "杉山田～合川"]
  ]);
  const categoryColorClasses = new Map([
    ["可燃", "burnable"],
    ["不燃", "non-burnable"],
    ["プラ", "plastic"],
    ["ペット", "pet"],
    ["白色トレイ", "white-tray"],
    ["紙パック", "paper-carton"],
    ["古紙", "paper"],
    ["ビン", "bottle"],
    ["缶", "can"]
  ]);
  const today = new Date();
  const currentFiscalYear = today.getMonth() < 3 ? today.getFullYear() - 1 : today.getFullYear();
  let editingRules = false;

  for (const area of areas) {
    const option = document.createElement("option");
    option.value = area.name;
    option.textContent = area.name;
    areaSelect.append(option);
  }
  areaSelect.value = areas[0].name;
  yearInput.value = currentFiscalYear;

  function loadViewSettings() {
    try {
      const raw = localStorage.getItem(viewStorageKey);
      if (raw === null) {
        return;
      }
      const saved = JSON.parse(raw);
      if (saved && areas.some((area) => area.name === saved.area)) {
        areaSelect.value = saved.area;
      }
      const savedYear = Number(saved && saved.year);
      if (Number.isInteger(savedYear) && savedYear >= 2020 && savedYear <= 2100) {
        yearInput.value = String(savedYear);
      }
    } catch (error) {
      setRulesStatus("表示設定を読み込めませんでした。デフォルト設定を表示しています。", true);
    }
  }

  function saveViewSettings() {
    try {
      const year = Number(yearInput.value);
      if (!Number.isInteger(year) || year < 2020 || year > 2100) {
        return;
      }
      localStorage.setItem(viewStorageKey, JSON.stringify({
        area: areaSelect.value,
        year
      }));
    } catch (error) {
      setRulesStatus(`表示設定を保存できませんでした: ${error.message}`, true);
    }
  }

  function createCalendarMonth(year, month, area) {
    const section = document.createElement("section");
    section.className = "month-card";
    const heading = document.createElement("h2");
    const screenMonth = document.createElement("span");
    screenMonth.className = "screen-month-title";
    screenMonth.textContent = `${month + 1}月`;
    const printMonth = document.createElement("span");
    printMonth.className = "print-month-title";
    printMonth.textContent = `${month + 1}月`;
    heading.append(screenMonth, printMonth);
    section.append(heading);

    const table = document.createElement("table");
    table.className = "calendar-grid";
    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    for (const day of weekdays) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = day;
      headerRow.append(th);
    }
    thead.append(headerRow);
    table.append(thead);

    const tbody = document.createElement("tbody");
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
    for (let offset = 0; offset < cellCount; offset += 7) {
      const row = document.createElement("tr");
      for (let column = 0; column < 7; column++) {
        const dayNumber = offset + column - firstWeekday + 1;
        const cell = document.createElement("td");
        if (dayNumber < 1 || dayNumber > daysInMonth) {
          cell.className = "outside-day";
        } else {
          const date = new Date(year, month, dayNumber);
          cell.className = "calendar-day";
          const number = document.createElement("span");
          number.className = "day-number";
          if (date.getDay() === 0 || isJapaneseHoliday(date) || isClosedForCollection(date)) {
            number.classList.add("red-date");
          }
          number.textContent = String(dayNumber);
          cell.append(number);
          const dayCategories = categoriesForArea(date, area);
          if (dayCategories.length > 0) {
            const primaryColorClass = categoryColorClasses.get(dayCategories[0]);
            if (primaryColorClass) {
              cell.classList.add(`calendar-day--${primaryColorClass}`);
            }
          }
          for (const category of dayCategories) {
            const tag = document.createElement("span");
            tag.className = "category-tag";
            tag.textContent = category;
            cell.append(tag);
          }
        }
        row.append(cell);
      }
      tbody.append(row);
    }
    table.append(tbody);
    section.append(table);
    return section;
  }

  function renderRules() {
    const table = document.createElement("table");
    table.className = "rules-table";
    const thead = document.createElement("thead");
    const header = document.createElement("tr");
    for (const label of ["種別", ...areas.map((area) => area.name)]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = label;
      header.append(th);
    }
    thead.append(header);
    table.append(thead);
    const tbody = document.createElement("tbody");
    categories.forEach((category, categoryIndex) => {
      const row = document.createElement("tr");
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = category;
      row.append(heading);
      for (const area of areas) {
        const cell = document.createElement("td");
        const select = document.createElement("select");
        select.className = "rule-select";
        select.disabled = !editingRules;
        select.setAttribute("aria-label", `${area.name} ${category}の収集ルール`);
        select.dataset.area = area.name;
        select.dataset.categoryIndex = String(categoryIndex);
        const noCollection = document.createElement("option");
        noCollection.value = "";
        noCollection.textContent = "収集なし";
        select.append(noCollection);
        for (const rule of allowedRulesForCategory(categoryIndex)) {
          const option = document.createElement("option");
          option.value = rule;
          option.textContent = rule;
          select.append(option);
        }
        select.value = area.rules[categoryIndex];
        cell.append(select);
        row.append(cell);
      }
      tbody.append(row);
    });
    table.append(tbody);
    rulesTable.replaceChildren(table);
    editRulesButton.disabled = editingRules;
    saveRulesButton.disabled = !editingRules;
    cancelRulesButton.disabled = !editingRules;
  }

  function setRulesStatus(message, isError = false) {
    rulesStatus.textContent = message;
    rulesStatus.classList.toggle("status-error", isError);
  }

  function finishEditing() {
    editingRules = false;
    renderRules();
  }

  function collectRuleChanges() {
    const updatedRules = Object.fromEntries(areas.map((area) => [area.name, Array(categories.length).fill("")]));
    const selects = [...rulesTable.querySelectorAll(".rule-select")];
    let firstInvalidSelect = null;
    for (const select of selects) {
      const rule = select.value;
      const categoryIndex = Number(select.dataset.categoryIndex);
      const valid = isValidRule(rule, categoryIndex);
      select.setCustomValidity(valid ? "" : "プルダウンから有効なルールを選んでください。");
      select.setAttribute("aria-invalid", String(!valid));
      if (!valid) {
        firstInvalidSelect ??= select;
      }
      updatedRules[select.dataset.area][categoryIndex] = rule;
    }
    if (firstInvalidSelect) {
      firstInvalidSelect.reportValidity();
      setRulesStatus("プルダウンの選択内容を確認してください。変更はまだ保存されていません。", true);
      return null;
    }
    return updatedRules;
  }

  function render() {
    const fiscalYear = Number(yearInput.value);
    const area = areaSelect.value;
    if (!Number.isInteger(fiscalYear) || fiscalYear < 2020 || fiscalYear > 2100) {
      title.textContent = "年度は2020～2100の範囲で入力してください。";
      calendar.replaceChildren();
      return;
    }
    title.textContent = `${fiscalYear}年度 ${area}地区（${fiscalYear}年4月～${fiscalYear + 1}年3月）`;
    const months = fiscalMonths(fiscalYear);
    const semesterGroups = [[0, 6], [6, 12]].map(([start, end]) => {
      const semester = document.createElement("section");
      semester.className = "calendar-semester";
      const heading = document.createElement("h2");
      heading.className = "print-page-heading";
      const eraYear = fiscalYear === 2019 ? "元" : String(fiscalYear - 2018);
      const printAreaName = printAreaNames.get(area) ?? `${area}地区`;
      heading.textContent = `令和${eraYear}年度 ごみ収集カレンダー`;
      const summary = document.createElement("div");
      summary.className = "print-summary";
      const areaBanner = document.createElement("p");
      areaBanner.className = "print-area-name";
      areaBanner.textContent = printAreaName;
      const categoryLegend = document.createElement("div");
      categoryLegend.className = "print-category-legend";
      // Reuse the source SVG's legend artwork while keeping the calendar dates dynamic.
      const legendArtwork = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      legendArtwork.classList.add("category-legend-art");
      legendArtwork.setAttribute("viewBox", "300 120 1035 245");
      legendArtwork.setAttribute("role", "img");
      legendArtwork.setAttribute("aria-label", "収集品目の色と見本イラスト");
      const legendImage = document.createElementNS("http://www.w3.org/2000/svg", "image");
      legendImage.setAttribute("href", "合_道城_他2026.svg");
      legendImage.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "合_道城_他2026.svg");
      legendImage.setAttribute("width", "1375.7467");
      legendImage.setAttribute("height", "1942.6801");
      legendArtwork.append(legendImage);
      categoryLegend.append(legendArtwork);
      summary.append(areaBanner, categoryLegend);

      const notes = document.createElement("div");
      notes.className = "print-notes";
      const redDateNote = document.createElement("p");
      redDateNote.className = "print-legend";
      redDateNote.textContent = "赤字：日曜日・祝日・収集休止日";
      const instructions = document.createElement("div");
      instructions.className = "print-note-instructions";
      const collectionNote = document.createElement("p");
      collectionNote.textContent = "収集日当日の朝8時までに、決められた集積所へ出してください。";
      const yearEndNote = document.createElement("p");
      yearEndNote.textContent = "12月31日～1月3日は収集休止です。";
      instructions.append(collectionNote, yearEndNote);
      if (start === 0) {
        const reversePageNote = document.createElement("p");
        reversePageNote.className = "print-back-page-note";
        reversePageNote.textContent = "★下半期分（10月～3月）は裏面にあります。";
        instructions.append(reversePageNote);
      }
      notes.append(redDateNote, instructions);
      semester.append(heading, summary, notes);
      semester.append(...months.slice(start, end).map(({ year, month }) => createCalendarMonth(year, month, area)));
      return semester;
    });
    calendar.replaceChildren(...semesterGroups);
  }

  areaSelect.addEventListener("change", () => {
    saveViewSettings();
    render();
  });
  yearInput.addEventListener("input", () => {
    saveViewSettings();
  });
  yearInput.addEventListener("change", render);
  printCalendarButton.addEventListener("click", () => window.print());
  editRulesButton.addEventListener("click", () => {
    editingRules = true;
    setRulesStatus("入力後に「変更を保存」を押してください。");
    renderRules();
  });
  saveRulesButton.addEventListener("click", () => {
    const updatedRules = collectRuleChanges();
    if (!updatedRules) {
      return;
    }
    try {
      saveRules(updatedRules);
    } catch (error) {
      setRulesStatus(`ルールを保存できませんでした: ${error.message}`, true);
      return;
    }
    finishEditing();
    render();
    setRulesStatus("収集ルールを保存し、カレンダーに反映しました。このブラウザー内に保存されています。");
  });
  cancelRulesButton.addEventListener("click", () => {
    finishEditing();
    setRulesStatus("編集中の変更を取り消しました。");
  });
  resetRulesButton.addEventListener("click", () => {
    try {
      resetRules();
    } catch (error) {
      setRulesStatus(`初期値に戻せませんでした: ${error.message}`, true);
      return;
    }
    finishEditing();
    render();
    setRulesStatus("Excelの初期ルールに戻しました。");
  });
  try {
    if (loadSavedRules()) {
      setRulesStatus("このブラウザーに保存された収集ルールを読み込みました。");
    }
  } catch (error) {
    setRulesStatus(`保存済みルールを読み込めませんでした。Excel初期値を表示しています: ${error.message}`, true);
  }
  loadViewSettings();
  renderRules();
  render();
})();
