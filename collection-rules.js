(() => {
  const categories = ["可燃", "不燃", "プラ", "ペット", "白色トレイ", "紙パック", "古紙", "ビン", "缶"];
  const areas = [
    { name: "鷹巣", rules: ["水・土", "第2木", "第1・第3・第5月", "第2・第4火", "第2・第4火", "第2・第4金", "第2・第4金", "第1・第3木", "第1・第3火"] },
    { name: "栄", rules: ["水・土", "第2金", "第1・第3・第5木", "第1・第3火", "第1・第3火", "第2・第4月", "第2・第4月", "第1・第3金", "第2・第4火"] },
    { name: "南鷹巣", rules: ["月・木", "第1金", "第1・第3・第5火", "第2・第4火", "第2・第4火", "第2・第4水", "第2・第4水", "第2・第4金", "第1・第3水"] },
    { name: "七座", rules: ["火・金", "第3木", "第2・第4月", "第1・第3水", "第1・第3水", "第1・第3月", "第1・第3月", "第2・第4木", "第2・第4水"] },
    { name: "西南", rules: ["月・木", "第3金", "第1・第3火", "第2・第4火", "第2・第4火", "第2・第4火", "第1・第3水", "第2・第4金", "第2・第4水"] },
    { name: "東北", rules: ["火・金", "第3木", "第1・第3月", "第2・第4月", "第2・第4月", "第2・第4月", "第2・第4水", "第2・第4木", "第1・第3水"] },
    { name: "米内沢", rules: ["月・木", "第3金", "第2・第4火", "第1・第3火", "第1・第3火", "第1・第3火", "第1・第3水", "第2・第4金", "第2・第4水"] },
    { name: "前田", rules: ["火・金", "第3木", "第2・第4月", "第1・第3月", "第1・第3月", "第1・第3月", "第2・第4水", "第2・第4木", "第1・第3水"] },
    { name: "阿仁", rules: ["月・金", "第1木", "第1・第3火", "第2・第4水", "第2・第4水", "第2・第4火", "第2・第4火", "第2・第4木", "第1・第3水"] }
  ];

  const ruleStorageKey = "gomi-calendar.north-akita.rules.v1";
  const defaultRules = Object.fromEntries(areas.map((area) => [area.name, [...area.rules]]));
  const weekdays = ["月", "火", "水", "木", "金", "土"];
  const weeklyRules = ["月・木", "火・金", "水・土", "月・金", "火・土", "月・水", "火・木", "水・金", "木・土"];
  const nthRules = Array.from({ length: 5 }, (_, index) =>
    weekdays.map((weekday) => `第${index + 1}${weekday}`)
  ).flat();
  const resourceRuleWeeks = [[1, 3], [2, 4], [1, 3, 5]];
  const resourceRules = resourceRuleWeeks.flatMap((weeks) =>
    weekdays.map((weekday) => `${weeks.map((week) => `第${week}`).join("・")}${weekday}`)
  );
  const rulesByCategory = [weeklyRules, nthRules, ...Array(categories.length - 2).fill(resourceRules)];
  const weekdayNames = ["日", "月", "火", "水", "木", "金", "土"];
  const noCollectionDates = new Set(["12-31", "01-01", "01-02", "01-03"]);
  const japaneseHolidayCache = new Map();

  function isValidRule(rule, categoryIndex) {
    return typeof rule === "string" &&
      Number.isInteger(categoryIndex) &&
      categoryIndex >= 0 &&
      categoryIndex < rulesByCategory.length &&
      (rule === "" || rulesByCategory[categoryIndex].includes(rule));
  }

  function allowedRulesForCategory(categoryIndex) {
    if (!Number.isInteger(categoryIndex) || categoryIndex < 0 || categoryIndex >= rulesByCategory.length) {
      throw new RangeError("収集種別が見つかりません。");
    }
    return [...rulesByCategory[categoryIndex]];
  }

  function validateRuleSet(ruleSet) {
    if (ruleSet === null || typeof ruleSet !== "object" || Array.isArray(ruleSet)) {
      throw new Error("収集ルールの保存データの形式が正しくありません。");
    }
    for (const area of areas) {
      const rules = ruleSet[area.name];
      if (!Array.isArray(rules) || rules.length !== categories.length ||
          !rules.every((rule, index) => isValidRule(rule, index))) {
        throw new Error(`${area.name}の収集ルールが正しくありません。`);
      }
    }
    if (Object.keys(ruleSet).length !== areas.length) {
      throw new Error("収集ルールに未対応の地区が含まれています。");
    }
  }

  function applyRuleSet(ruleSet) {
    validateRuleSet(ruleSet);
    for (const area of areas) {
      area.rules = [...ruleSet[area.name]];
    }
  }

  function loadSavedRules() {
    const saved = localStorage.getItem(ruleStorageKey);
    if (saved === null) {
      return false;
    }
    applyRuleSet(JSON.parse(saved));
    return true;
  }

  function saveRules(ruleSet) {
    validateRuleSet(ruleSet);
    localStorage.setItem(ruleStorageKey, JSON.stringify(ruleSet));
    applyRuleSet(ruleSet);
  }

  function resetRules() {
    localStorage.removeItem(ruleStorageKey);
    applyRuleSet(defaultRules);
  }

  function getRuleSet() {
    return Object.fromEntries(areas.map((area) => [area.name, [...area.rules]]));
  }

  function isClosedForCollection(date) {
    return date.getDay() === 0 || noCollectionDates.has(
      `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
    );
  }

  function isJapaneseHoliday(date) {
    const year = date.getFullYear();
    if (!japaneseHolidayCache.has(year)) {
      japaneseHolidayCache.set(year, japaneseHolidaysForYear(year));
    }
    return japaneseHolidayCache.get(year).has(pad(date.getMonth() + 1) + "-" + pad(date.getDate()));
  }

  function japaneseHolidaysForYear(year) {
    const holidays = new Set();
    const add = (month, day) => holidays.add(`${pad(month)}-${pad(day)}`);
    const nthMonday = (month, nth) => {
      const first = new Date(year, month - 1, 1).getDay();
      return 1 + ((1 - first + 7) % 7) + (nth - 1) * 7;
    };

    add(1, 1);
    add(2, 11);
    if (year >= 2020) {
      add(2, 23);
    }
    add(3, year <= 2099
      ? Math.floor(20.8431 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4))
      : 20);
    add(4, 29);
    [3, 4, 5].forEach((day) => add(5, day));

    if (year === 2020) {
      add(7, 23);
      add(7, 24);
      add(8, 10);
    } else if (year === 2021) {
      add(7, 22);
      add(7, 23);
      add(8, 8);
    } else {
      add(7, nthMonday(7, 3));
      add(8, 11);
    }

    add(9, nthMonday(9, 3));
    add(9, year <= 2099
      ? Math.floor(23.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4))
      : 23);
    if (year !== 2020 && year !== 2021) {
      add(10, nthMonday(10, 2));
    }
    add(11, 3);
    add(11, 23);

    for (let day = 2; day <= 364; day++) {
      const current = new Date(year, 0, day);
      const key = `${pad(current.getMonth() + 1)}-${pad(current.getDate())}`;
      const previous = new Date(year, 0, day - 1);
      const next = new Date(year, 0, day + 1);
      const previousKey = `${pad(previous.getMonth() + 1)}-${pad(previous.getDate())}`;
      const nextKey = `${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
      if (current.getDay() !== 0 && !holidays.has(key) &&
          holidays.has(previousKey) && holidays.has(nextKey)) {
        holidays.add(key);
      }
    }

    for (const key of [...holidays]) {
      const [month, day] = key.split("-").map(Number);
      if (new Date(year, month - 1, day).getDay() !== 0) {
        continue;
      }
      let substitute = new Date(year, month - 1, day + 1);
      while (holidays.has(`${pad(substitute.getMonth() + 1)}-${pad(substitute.getDate())}`)) {
        substitute = new Date(year, substitute.getMonth(), substitute.getDate() + 1);
      }
      if (substitute.getFullYear() === year) {
        add(substitute.getMonth() + 1, substitute.getDate());
      }
    }
    return holidays;
  }

  function ruleMatches(rule, date) {
    const weekday = weekdayNames[date.getDay()];
    if (!rule.startsWith("第")) {
      return rule.split("・").includes(weekday);
    }

    const weekNumbers = [...rule.matchAll(/第([1-5])/g)].map((match) => Number(match[1]));
    return rule.endsWith(weekday) && weekNumbers.includes(Math.floor((date.getDate() - 1) / 7) + 1);
  }

  function categoriesForArea(date, area) {
    if (isClosedForCollection(date)) {
      return [];
    }

    const areaData = areas.find((entry) => entry.name === area);
    if (!areaData) {
      return [];
    }

    return categories.filter((category, index) => {
      const rule = areaData.rules[index];
      const matches = ruleMatches(rule, date);
      if (category !== "不燃" || date.getMonth() !== 0) {
        return matches;
      }

      const firstThursday = nthWeekdayOfMonth(date.getFullYear(), 0, 4, 1);
      const firstFriday = nthWeekdayOfMonth(date.getFullYear(), 0, 5, 1);
      if (area === "阿仁" && rule === "第1木" && firstThursday <= 3) {
        return date.getDay() === 4 && Math.floor((date.getDate() - 1) / 7) + 1 === 3;
      }
      if (area === "南鷹巣" && rule === "第1金" && firstFriday <= 3) {
        return date.getDay() === 5 && Math.floor((date.getDate() - 1) / 7) + 1 === 3;
      }
      return matches;
    });
  }

  function nthWeekdayOfMonth(year, monthIndex, weekday, nth) {
    const first = new Date(year, monthIndex, 1);
    return 1 + ((weekday - first.getDay() + 7) % 7) + (nth - 1) * 7;
  }

  function allAreaEvents(date) {
    const byCategory = new Map(categories.map((category) => [category, []]));
    for (const area of areas) {
      for (const category of categoriesForArea(date, area.name)) {
        byCategory.get(category).push(area.name);
      }
    }
    return byCategory;
  }

  function fiscalMonths(startYear) {
    return Array.from({ length: 12 }, (_, index) => {
      const month = (index + 3) % 12;
      const year = startYear + (index < 9 ? 0 : 1);
      return { year, month };
    });
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  window.CollectionRules = {
    areas,
    categories,
    allAreaEvents,
    categoriesForArea,
    fiscalMonths,
    allowedRulesForCategory,
    getRuleSet,
    isValidRule,
    isJapaneseHoliday,
    isClosedForCollection,
    loadSavedRules,
    pad,
    resetRules,
    saveRules
  };
})();
