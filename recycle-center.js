(() => {
  const { allAreaEvents, isClosedForCollection, isJapaneseHoliday } = window.CollectionRules;
  const yearInput = document.getElementById("year-input");
  const monthSelect = document.getElementById("month-select");
  const calendar = document.getElementById("monthly-calendar");
  const title = document.getElementById("month-title");
  const status = document.getElementById("storage-status");
  const viewStorageKey = "gomi-calendar.recycle-center.view.v1";
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  const areaLabels = {
    "鷹巣": "鷹",
    "栄": "栄",
    "南鷹巣": "南",
    "七座": "七",
    "西南": "西南",
    "東北": "東北",
    "米内沢": "米",
    "前田": "前",
    "阿仁": "阿"
  };
  const areaColumns = {
    "鷹巣": 0,
    "栄": 0,
    "南鷹巣": 0,
    "七座": 0,
    "西南": 1,
    "東北": 1,
    "米内沢": 2,
    "前田": 2,
    "阿仁": 3
  };
  function arrangeAreas(areas) {
    const arranged = ["", "", "", "", ""];
    const remainingAreas = [...areas];
    if (remainingAreas.includes("鷹巣") && remainingAreas.includes("南鷹巣")) {
      arranged[0] = "鷹南";
      remainingAreas.splice(remainingAreas.indexOf("鷹巣"), 1);
      remainingAreas.splice(remainingAreas.indexOf("南鷹巣"), 1);
    }
    for (const area of remainingAreas) {
      const column = areaColumns[area] ?? 0;
      const label = areaLabels[area] || area;
      if (!arranged[column]) {
        arranged[column] = label;
      } else {
        for (let nextColumn = column + 1; nextColumn < arranged.length; nextColumn++) {
          if (!arranged[nextColumn]) {
            arranged[nextColumn] = label;
            break;
          }
        }
      }
    }
    return arranged;
  }
  const monthlyCategories = [
    { key: "可燃", label: "可燃" },
    { key: "プラ", label: "その他プラ（リサイクル）" },
    { key: "不燃", label: "不燃（金属）" },
    { key: "缶", label: "缶" },
    { key: "ビン", label: "ビン" },
    { key: "ペット", label: "ペットボトル" },
    { key: "白色トレイ", label: "白色トレイ" },
    { key: "紙パック", label: "紙パック" },
    { key: "古紙", label: "古紙" }
  ];

  yearInput.value = "2027";
  for (let month = 1; month <= 12; month++) {
    const option = document.createElement("option");
    option.value = String(month);
    option.textContent = `${month}月`;
    monthSelect.append(option);
  }
  monthSelect.value = "4";

  function showStorageError(message) {
    status.textContent = message;
    status.classList.add("status-error");
  }

  function loadViewSettings() {
    try {
      const raw = localStorage.getItem(viewStorageKey);
      if (raw === null) {
        return;
      }
      const saved = JSON.parse(raw);
      if (saved && typeof saved === "object" && !Array.isArray(saved)) {
        const savedYear = Number(saved.year);
        if (Number.isInteger(savedYear) && savedYear >= 2020 && savedYear <= 2100) {
          yearInput.value = String(savedYear);
        }
        const savedMonth = Number(saved.month);
        if (Number.isInteger(savedMonth) && savedMonth >= 1 && savedMonth <= 12) {
          monthSelect.value = String(savedMonth);
        }
      }
    } catch (error) {
      showStorageError("表示設定を読み込めませんでした。デフォルト設定を表示しています。");
    }
  }

  function saveViewSettings() {
    try {
      const year = Number(yearInput.value);
      const month = Number(monthSelect.value);
      if (!Number.isInteger(year) || year < 2020 || year > 2100 ||
          !Number.isInteger(month) || month < 1 || month > 12) {
        return;
      }
      localStorage.setItem(viewStorageKey, JSON.stringify({
        year,
        month
      }));
      status.classList.remove("status-error");
    } catch (error) {
      showStorageError(`表示設定を保存できませんでした: ${error.message}`);
    }
  }

  function render() {
    const year = Number(yearInput.value);
    const month = Number(monthSelect.value) - 1;
    if (!Number.isInteger(year) || year < 2020 || year > 2100) {
      title.textContent = "年は2020～2100の範囲で入力してください。";
      calendar.replaceChildren();
      return;
    }

    title.textContent = `${year}年${month + 1}月`;
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
    const weeklyTables = [];
    for (let offset = 0; offset < cellCount; offset += 7) {
      const table = document.createElement("table");
      table.className = "calendar-grid monthly-grid";
      const tbody = document.createElement("tbody");
      const weekNumber = offset / 7 + 1;
      const dates = [];
      for (let column = 0; column < 7; column++) {
        const dayNumber = offset + column - firstWeekday + 1;
        dates.push(new Date(year, month, dayNumber));
      }

      const weekLabelRow = document.createElement("tr");
      const weekLabel = document.createElement("th");
      weekLabel.scope = "row";
      weekLabel.textContent = "";
      weekLabelRow.append(weekLabel);
      const weekLabelCell = document.createElement("td");
      weekLabelCell.colSpan = 7;
      weekLabelCell.className = "week-label";
      weekLabelCell.textContent = `第${weekNumber}週`;
      weekLabelRow.append(weekLabelCell);
      tbody.append(weekLabelRow);

      const weekdayRow = document.createElement("tr");
      const weekdayLabel = document.createElement("th");
      weekdayLabel.scope = "row";
      weekdayLabel.textContent = "曜日";
      weekdayRow.append(weekdayLabel);
      for (const date of dates) {
        const weekday = document.createElement("th");
        weekday.scope = "col";
        weekday.textContent = date.getMonth() === month ? weekdays[date.getDay()] : "";
        if (date.getMonth() === month &&
            (isClosedForCollection(date) || date.getDay() === 0 || isJapaneseHoliday(date))) {
          weekday.className = "sunday-cell";
        } else if (date.getMonth() === month && date.getDay() === 6) {
          weekday.className = "saturday-cell";
        }
        weekdayRow.append(weekday);
      }
      tbody.append(weekdayRow);

      const dateRow = document.createElement("tr");
      const dateLabel = document.createElement("th");
      dateLabel.scope = "row";
      dateLabel.textContent = "日付";
      const copyWeekButton = document.createElement("button");
      copyWeekButton.type = "button";
      copyWeekButton.className = "copy-week-button";
      copyWeekButton.textContent = "1週間コピー";
      copyWeekButton.addEventListener("click", () => copyWeek(dates, month, weekNumber));
      dateLabel.append(copyWeekButton);
      dateRow.append(dateLabel);
      for (const date of dates) {
        const dateCell = document.createElement("td");
        if (date.getMonth() === month) {
          if (isClosedForCollection(date) || date.getDay() === 0 || isJapaneseHoliday(date)) {
            dateCell.className = "sunday-cell";
          } else if (date.getMonth() === month && date.getDay() === 6) {
            dateCell.className = "saturday-cell";
          }
          const number = document.createElement("span");
          number.className = "day-number";
          number.textContent = String(date.getDate());
          dateCell.append(number);
          if (isClosedForCollection(date) || date.getDay() === 0) {
            const closedNote = document.createElement("span");
            closedNote.className = "closed-note";
            closedNote.textContent = "搬入休み";
            dateCell.append(closedNote);
          }
        } else {
          dateCell.className = "outside-day";
        }
        dateRow.append(dateCell);
      }
      tbody.append(dateRow);

      const dailyEvents = dates.map((date) =>
        date.getMonth() === month ? allAreaEvents(date) : null
      );
      for (const { key, label } of monthlyCategories) {
        const categoryRow = document.createElement("tr");
        const categoryLabel = document.createElement("th");
        categoryLabel.scope = "row";
        categoryLabel.textContent = label;
        categoryRow.append(categoryLabel);
        for (let dateIndex = 0; dateIndex < dailyEvents.length; dateIndex++) {
          const events = dailyEvents[dateIndex];
          const cell = document.createElement("td");
          if (events) {
            const date = dates[dateIndex];
            if (date && (isClosedForCollection(date) || date.getDay() === 0 || isJapaneseHoliday(date))) {
              cell.className = "area-grid sunday-cell";
            } else if (date && date.getDay() === 6) {
              cell.className = "area-grid saturday-cell";
            } else {
              cell.className = "area-grid";
            }
          }
          if (events) {
            const areas = events.get(key) || [];
            const areaNames = arrangeAreas(areas);
            for (let index = 0; index < 5; index++) {
              const areaLine = document.createElement("span");
              areaLine.className = "area-line";
              areaLine.textContent = areaNames[index];
              const areaNameLength = Array.from(areaNames[index]).length;
              if (areaNameLength === 1) {
                areaLine.classList.add("area-line-single");
              } else if (areaNameLength === 2) {
                areaLine.classList.add("area-line-short");
              }
              cell.append(areaLine);
            }
          }
          categoryRow.append(cell);
        }
        tbody.append(categoryRow);
      }

      table.append(tbody);
      weeklyTables.push(table);
    }
    calendar.replaceChildren(...weeklyTables);
  }

  async function copyWeek(dates, month, weekNumber) {
    const dateRow = dates.flatMap((date) => {
      if (date.getMonth() !== month) {
        return ["", "", "", "", ""];
      }
      return [String(date.getDate()), "", "", "", ""];
    });
    const lines = [
      [`第${weekNumber}週`, ...Array(34).fill("")].join("\t"),
      dateRow.join("\t")
    ];

    for (const { key } of monthlyCategories) {
      const categoryRow = [];
      for (const date of dates) {
        if (date.getMonth() !== month) {
          categoryRow.push("", "", "", "", "");
          continue;
        }
        const events = allAreaEvents(date);
        const areaNames = events.get(key) || [];
        categoryRow.push(...arrangeAreas(areaNames));
      }
      lines.push(categoryRow.join("\t"));
    }

    const text = lines.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "1週間分の搬入予定をコピーしました。";
      status.classList.remove("status-error");
    } catch (error) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      if (copied) {
        status.textContent = "1週間分の搬入予定をコピーしました。";
        status.classList.remove("status-error");
      } else {
        showStorageError("クリップボードへのコピーに失敗しました。");
      }
    }
  }

  async function copyMonth() {
    const year = Number(yearInput.value);
    const month = Number(monthSelect.value) - 1;
    const firstWeekday = new Date(year, month, 1).getDay();
    const sections = [];

    for (let offset = 0; offset < 42; offset += 7) {
      const dates = [];
      for (let column = 0; column < 7; column++) {
        const dayNumber = offset + column - firstWeekday + 1;
        const date = new Date(year, month, dayNumber);
        dates.push(date);
      }

      const weekNumber = offset / 7 + 1;
      const weekLabelRow = [`第${weekNumber}週`, ...Array(34).fill("")];
      const weekdayRow = [];
      const dateRow = [];
      for (const date of dates) {
        if (date.getMonth() !== month) {
          weekdayRow.push(...Array(5).fill(""));
          dateRow.push(...Array(5).fill(""));
          continue;
        }
        weekdayRow.push(weekdays[date.getDay()], "", "", "", "");
        dateRow.push(String(date.getDate()), "", "", "", "");
      }
        const sectionRows = [
        weekLabelRow.join("\t"),
        weekdayRow.join("\t"),
        dateRow.join("\t")
        ];
        for (const { key } of monthlyCategories) {
          const areaRow = [];
          for (const date of dates) {
            if (date.getMonth() !== month) {
              areaRow.push("", "", "", "", "");
              continue;
            }
            const areaNames = allAreaEvents(date).get(key) || [];
            areaRow.push(...arrangeAreas(areaNames));
          }
          sectionRows.push(areaRow.join("\t"));
        }
        sections.push(sectionRows.join("\n"));
    }

    const text = sections.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = `${year}年${month + 1}月全体をコピーしました。`;
      status.classList.remove("status-error");
    } catch (error) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      if (copied) {
        status.textContent = `${year}年${month + 1}月全体をコピーしました。`;
        status.classList.remove("status-error");
      } else {
        showStorageError("クリップボードへのコピーに失敗しました。");
      }
    }
  }

  document.getElementById("previous-month").addEventListener("click", () => changeMonth(-1));
  document.getElementById("next-month").addEventListener("click", () => changeMonth(1));
  document.getElementById("copy-month").addEventListener("click", copyMonth);
  yearInput.addEventListener("input", () => {
    saveViewSettings();
  });
  yearInput.addEventListener("change", () => {
    saveViewSettings();
    render();
  });
  monthSelect.addEventListener("change", () => {
    saveViewSettings();
    render();
  });
  function changeMonth(delta) {
    let year = Number(yearInput.value);
    let month = Number(monthSelect.value) + delta;
    if (month < 1) {
      month = 12;
      year -= 1;
    } else if (month > 12) {
      month = 1;
      year += 1;
    }
    yearInput.value = String(year);
    monthSelect.value = String(month);
    saveViewSettings();
    render();
  }

  function initialize() {
    try {
      if (window.CollectionRules.loadSavedRules()) {
        status.textContent = "このブラウザーに保存された北秋田市の収集ルールを搬入予定に反映しています。";
      }
    } catch (error) {
      showStorageError(`北秋田市の保存済みルールを読み込めませんでした。Excel初期値を使用します: ${error.message}`);
    }
    try {
      loadViewSettings();
      render();
    } catch (error) {
      showStorageError(error instanceof Error ? error.message : "カレンダーの初期化に失敗しました。");
      throw error;
    }
  }

  initialize();
})();
