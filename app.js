/* VoiceBridge — جسر الصوت
   Turns messy Arabic / Egyptian voice notes into organized tasks.
   100% client-side. No APIs, no keys, no build step.
   Pure extraction functions are exported for Node testing. */
(function () {
  "use strict";

  /* ---------------- Normalization ---------------- */
  var ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
  var EASTERN = "۰۱۲۳۴۵۶۷۸۹";
  function normalizeDigits(s) {
    return String(s == null ? "" : s).replace(/[٠-٩۰-۹]/g, function (ch) {
      var i = ARABIC_INDIC.indexOf(ch);
      if (i >= 0) return String(i);
      return String(EASTERN.indexOf(ch));
    });
  }
  // Light normalization for matching only (keeps original for display)
  function norm(s) {
    return normalizeDigits(s)
      .replace(/[إأآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/ـ/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  var WEEKDAYS = {
    "الاحد": 0, "الأحد": 0, "الاتنين": 1, "الاثنين": 1, "الإثنين": 1,
    "التلات": 2, "الثلاثاء": 2, "الاربع": 3, "الأربع": 3, "الاربعاء": 3, "الأربعاء": 3,
    "الخميس": 4, "الجمعه": 5, "الجمعة": 5, "السبت": 6
  };
  var MONTHS = {
    "يناير": 0, "فبراير": 1, "مارس": 2, "ابريل": 3, "أبريل": 3, "مايو": 4,
    "يونيو": 5, "يوليو": 6, "اغسطس": 7, "أغسطس": 7, "سبتمبر": 8,
    "اكتوبر": 9, "أكتوبر": 9, "نوفمبر": 10, "ديسمبر": 11
  };
  var WORD_NUMBERS = {
    "واحد": 1, "واحدة": 1, "اتنين": 2, "اثنين": 2, "تلاتة": 3, "ثلاثة": 3, "تلاته": 3,
    "اربعة": 4, "أربعة": 4, "اربعه": 4, "خمسة": 5, "خمسه": 5, "ستة": 6, "سته": 6,
    "سبعة": 7, "سبعه": 7, "تمانية": 8, "ثمانية": 8, "تمانيه": 8, "تسعة": 9, "تسعه": 9,
    "عشرة": 10, "عشره": 10, "حداشر": 11, "اتناشر": 12, "اثناشر": 12
  };

  function startOfDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function fmtDate(d) {
    if (!d) return null;
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  /* ---------------- Date extraction ---------------- */
  function extractDate(text, now) {
    now = now || new Date();
    var t = norm(text);
    var today = startOfDay(now);
    var m;
    // Explicit: 25 ديسمبر / 25 من ديسمبر
    m = t.match(/(\d{1,2})\s+(?:من\s+)?(يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر)/);
    if (m) {
      var d1 = new Date(today.getFullYear(), MONTHS[m[2]], parseInt(m[1], 10));
      if (d1 < today) d1.setFullYear(d1.getFullYear() + 1);
      return { date: d1, label: m[0], kind: "explicit" };
    }
    // Explicit numeric: 25/12 or 25-12-2026
    m = t.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
    if (m && parseInt(m[1], 10) <= 31 && parseInt(m[2], 10) <= 12) {
      var yr = m[3] ? parseInt(m[3], 10) : today.getFullYear();
      if (yr < 100) yr += 2000;
      var d2 = new Date(yr, parseInt(m[2], 10) - 1, parseInt(m[1], 10));
      if (!m[3] && d2 < today) d2.setFullYear(d2.getFullYear() + 1);
      return { date: d2, label: m[0], kind: "explicit" };
    }
    if (/(بعد\s*بكره|بعد\s*غد)/.test(t)) return { date: addDays(today, 2), label: "بعد بكرة", kind: "relative" };
    if (/(بكره|بكرة|غدا|غداً|بكره)/.test(t) || /\bبكره\b/.test(t)) return { date: addDays(today, 1), label: "بكرة", kind: "relative" };
    if (/(النهارده|النهاردة|اليوم|دلوقتي|حالا)/.test(t)) return { date: today, label: "النهارده", kind: "relative" };
    if (/(الاسبوع\s*الجاي|الاسبوع\s*القادم|الأسبوع\s*الجاي)/.test(t)) return { date: addDays(today, 7), label: "الأسبوع الجاي", kind: "relative" };
    if (/(الشهر\s*الجاي|الشهر\s*القادم)/.test(t)) {
      var d3 = new Date(today); d3.setMonth(d3.getMonth() + 1);
      return { date: d3, label: "الشهر الجاي", kind: "relative" };
    }
    // بعد N أيام / كمان N يوم
    m = t.match(/(?:بعد|كمان)\s+(\d+|يومين|تلات\s*ايام|ثلاثه\s*ايام)\s*(?:ايام|يوم)?/);
    if (m && /(يوم|ايام)/.test(t.slice(m.index, m.index + m[0].length + 6))) {
      var n = m[1] === "يومين" ? 2 : (/تلات|ثلاثه/.test(m[1]) ? 3 : parseInt(m[1], 10));
      if (!isNaN(n)) return { date: addDays(today, n), label: m[0], kind: "relative" };
    }
    // Weekday: يوم الخميس / الخميس الجاي
    var wdNames = Object.keys(WEEKDAYS).sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < wdNames.length; i++) {
      var name = norm(wdNames[i]);
      if (t.indexOf(name) >= 0) {
        var target = WEEKDAYS[wdNames[i]];
        var diff = (target - today.getDay() + 7) % 7;
        if (diff === 0) diff = 7; // "يوم الخميس" said on Thursday = next Thursday
        return { date: addDays(today, diff), label: "يوم " + wdNames[i].replace(/^ال/, ""), kind: "weekday" };
      }
    }
    // يوم 5 (day of month)
    m = t.match(/يوم\s+(\d{1,2})\b/);
    if (m) {
      var day = parseInt(m[1], 10);
      var d4 = new Date(today.getFullYear(), today.getMonth(), day);
      if (d4 < today) d4.setMonth(d4.getMonth() + 1);
      return { date: d4, label: m[0], kind: "explicit" };
    }
    return null;
  }

  /* ---------------- Time extraction ---------------- */
  function extractTime(text) {
    var t = norm(text);
    var m;
    // كمان ساعتين / بعد ساعة
    if (/(كمان|بعد)\s+ساعتين/.test(t)) return { label: "كمان ساعتين", hour: null, minute: null, offsetHours: 2 };
    if (/(كمان|بعد)\s+ساعه/.test(t)) return { label: "كمان ساعة", hour: null, minute: null, offsetHours: 1 };
    if (/(كمان|بعد)\s+نص\s*ساعه/.test(t)) return { label: "كمان نص ساعة", hour: null, minute: null, offsetHours: 0.5 };

    var hour = null, minute = 0, label = null;
    function applyFraction(frac) {
      if (!frac) return;
      if (/ونص/.test(frac)) minute = 30;
      else if (/وربع/.test(frac)) minute = 15;
      else if (/وتلت/.test(frac)) minute = 20;
      else if (/الا\s*ربع/.test(frac)) { hour -= 1; minute = 45; }
      else if (/الا\s*تلت/.test(frac)) { hour -= 1; minute = 40; }
    }
    // 1) Anchored: الساعة 7 بالليل / الساعة تلاتة ونص — must win over any
    //    other number in the sentence (dates, amounts).
    m = t.match(/الساعه\s*(\d{1,2})(?:[:.](\d{2}))?\s*(ونص|وربع|الا\s*ربع|الا\s*تلت|وتلت)?/);
    if (m) {
      hour = parseInt(m[1], 10);
      minute = m[2] ? parseInt(m[2], 10) : 0;
      applyFraction(m[3]);
      label = m[0].trim();
    } else {
      var wn = Object.keys(WORD_NUMBERS).map(norm).join("|");
      m = t.match(new RegExp("الساعه\\s+(" + wn + ")\\s*(ونص|وربع|الا\\s*ربع|الا\\s*تلت|وتلت)?"));
      if (m) {
        var key = Object.keys(WORD_NUMBERS).filter(function (k) { return norm(k) === m[1]; })[0];
        hour = WORD_NUMBERS[key]; minute = 0;
        applyFraction(m[2]);
        label = m[0];
      }
    }
    // 2) Unanchored clock time: 3:30 العصر / 5 إلا ربع
    if (hour === null) {
      m = t.match(/\b(\d{1,2})[:.](\d{2})\b/) ||
          t.match(/\b(\d{1,2})\s+(ونص|وربع|الا\s*ربع|الا\s*تلت)\b/);
      var hasPart = /(الصبح|صباحا|الضهر|الظهر|العصر|المغرب|المسا|مساء|بالليل|الليل)/.test(t);
      if (m && (hasPart || /[:.]/.test(m[0]))) {
        hour = parseInt(m[1], 10);
        minute = /^\d{2}$/.test(m[2] || "") ? parseInt(m[2], 10) : 0;
        if (m[2] && !/^\d+$/.test(m[2])) applyFraction(m[2]);
        label = m[0].trim();
      }
    }
    if (hour === null) {
      if (/الصبح|صباحا/.test(t)) return { label: "الصبح", hour: 9, minute: 0 };
      if (/الضهر|الظهر/.test(t)) return { label: "الضهر", hour: 12, minute: 0 };
      if (/العصر/.test(t)) return { label: "العصر", hour: 16, minute: 0 };
      if (/المغرب/.test(t)) return { label: "المغرب", hour: 18, minute: 30 };
      if (/المسا|مساء|بالليل|الليل/.test(t)) return { label: "بالليل", hour: 20, minute: 0 };
      return null;
    }
    // Day-part adjustment
    if (/(العصر|المسا|مساء|بالليل|الليل|المغرب)/.test(t) && hour < 12) hour += 12;
    else if (/(الضهر|الظهر)/.test(t) && hour < 12) hour = hour === 12 ? 12 : hour + 12;
    else if (/(الصبح|صباحا)/.test(t) && hour === 12) hour = 0;
    // Egyptian default: "الساعة 5 إلا ربع اجتماع" means 16:45, not 04:45.
    // Hours 1–7 with no day-part are read as PM, except wake-up phrases.
    else if (!/(الصبح|صباحا|الضهر|الظهر|العصر|المغرب|المسا|مساء|بالليل|الليل)/.test(t) &&
             hour >= 1 && hour <= 7 && !/(اصحي|اصحى|صحيني|منبه|فجر)/.test(t)) hour += 12;
    if (hour < 0) hour += 24;
    var part = /(الصبح|صباحا)/.test(t) ? " الصبح" : /(العصر)/.test(t) ? " العصر" :
      /(المسا|مساء|بالليل|الليل)/.test(t) ? " بالليل" : /(الضهر|الظهر)/.test(t) ? " الضهر" : "";
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return { label: p(hour) + ":" + p(minute) + part, hour: hour, minute: minute };
  }

  /* ---------------- Money extraction ---------------- */
  function extractAmounts(text) {
    var t = norm(text);
    var out = [];
    var re = /(\d[\d,]*\.?\d*)\s*(الف|ألف|مليون|k)?\s*(جنيه|جنيها|ج\.?م|ج\b|دولار|دولارات|\$|يورو|ريال|درهم)?/g;
    var m;
    while ((m = re.exec(t)) !== null) {
      var raw = m[0].trim();
      var hasCurrency = !!(m[2] || m[3]);
      if (!hasCurrency) continue; // bare numbers are not money
      var val = parseFloat(m[1].replace(/,/g, ""));
      if (isNaN(val)) continue;
      if (m[2] && /الف/.test(m[2])) val *= 1000;
      if (m[2] && /مليون/.test(m[2])) val *= 1000000;
      if (m[2] === "k") val *= 1000;
      var currency = "جنيه";
      if (m[3]) {
        if (/دولار|\$/.test(m[3])) currency = "دولار";
        else if (/يورو/.test(m[3])) currency = "يورو";
        else if (/ريال/.test(m[3])) currency = "ريال";
        else if (/درهم/.test(m[3])) currency = "درهم";
      }
      out.push({ value: val, currency: currency, label: val.toLocaleString("en-US") + " " + currency, raw: raw });
    }
    // ألف جنيه / الفين جنيه (no digits)
    if (/(^|\s)(الف|ألف)\s+(جنيه|دولار)/.test(t) && !out.length)
      out.push({ value: 1000, currency: "جنيه", label: "1,000 جنيه", raw: "ألف جنيه" });
    if (/الفين\s+(جنيه|دولار)/.test(t))
      out.push({ value: 2000, currency: "جنيه", label: "2,000 جنيه", raw: "ألفين جنيه" });
    return out;
  }

  /* ---------------- People extraction ---------------- */
  var KNOWN_NAMES = ["أحمد", "محمد", "سارة", "مريم", "علي", "حسن", "خالد", "عمر", "يوسف",
    "فاطمة", "نور", "هبة", "كريم", "طارق", "منى", "دينا", "سامح",
    "رامي", "ليلى", "عمرو", "شريف", "أميرة", "حسام", "وليد", "إيمان",
    "مصطفى", "إبراهيم", "زياد", "فرح", "جنا", "ملك", "سلمى",
    "ماما", "بابا", "أخويا", "أختي", "المدير", "الدكتور", "الدكتورة"];
  function extractPeople(text) {
    var t = " " + norm(text) + " ";
    var found = [];
    KNOWN_NAMES.forEach(function (name) {
      var n = norm(name);
      // matches: " أحمد " · "لأحمد " · "للمدير " (ل + ال… merges to لل) · "مع أحمد"
      var merged = n.indexOf("ال") === 0 ? "لل" + n.slice(2) + " " : null;
      if (t.indexOf(" " + n + " ") >= 0 || t.indexOf("ل" + n + " ") >= 0 ||
          (merged && t.indexOf(merged) >= 0) || t.indexOf(" " + n + "،") >= 0) {
        if (found.indexOf(name) < 0) found.push(name);
      }
    });
    // Pattern: كلم/ابعت لـ/قابل + Capitalized Latin name, or مع + word not a stopword
    var m = String(text).match(/(?:مع|كلم|قابل|ابعت ل|اتصل ب)\s+([A-Z][a-z]{2,})/);
    if (m && found.indexOf(m[1]) < 0) found.push(m[1]);
    return found;
  }

  /* ---------------- Priority & category ---------------- */
  function extractPriority(text, dateInfo, now) {
    var t = norm(text);
    if (/(ضروري|مستعجل|عاجل|لازم|مهم جدا|مهم اوي|دلوقتي|حالا|فورا|متنساش|اوعي تنسي|اوعى تنسى|deadline|urgent)/.test(t)) return "high";
    if (dateInfo && dateInfo.date) {
      var days = Math.round((startOfDay(dateInfo.date) - startOfDay(now || new Date())) / 86400000);
      if (days <= 0) return "high";
      if (days === 1) return "high";
    }
    if (/(لو فضيت|لو فاضي|ممكن|في اي وقت|مش مستعجل|براحتك|بعدين|لما تفضي|لما تفضى)/.test(t)) return "low";
    return "medium";
  }
  function extractCategory(text) {
    var t = norm(text);
    if (/(اشتري|تشتري|شراء|سوبر ماركت|طلبات|خضار)/.test(t)) return "shopping";
    if (/(دكتور|دكتوره|مستشفي|صيدليه|دواء|علاج|تحليل|كشف)/.test(t)) return "health";
    if (/(ادفع|دفع|فلوس|جنيه|فاتوره|ايجار|مرتب|بنك|حساب|قرض|قسط)/.test(t)) return "money";
    if (/(ذاكر|مذاكره|امتحان|محاضره|كورس|درس|جامعه|مدرسه|واجب)/.test(t)) return "study";
    if (/(شغل|اجتماع|ميتينج|مشروع|عميل|مدير|تقرير|ايميل|عرض|برزنتيشن)/.test(t)) return "work";
    if (/(ماما|بابا|العيله|العائله|اخويا|اختي|البيت|عيد ميلاد)/.test(t)) return "family";
    return "general";
  }

  /* ---------------- Splitting into tasks ---------------- */
  // Action verbs in imperative + first/second-person forms (Egyptian).
  var ACTION_VERBS = ["كلم", "أكلم", "تكلم", "اتصل", "ابعت", "أبعت", "تبعت", "اشتري", "أشتري",
    "تشتري", "ادفع", "أدفع", "تدفع", "احجز", "أحجز", "راجع", "أراجع", "خلص", "أخلص", "جهز",
    "أجهز", "قابل", "أقابل", "روح", "أروح", "ذاكر", "أذاكر", "اكتب", "أكتب", "اعمل", "أعمل",
    "جيب", "هات", "ودي", "سلم", "استلم", "صلح", "نضف", "رتب", "اطبع", "صور", "حول", "أحول",
    "اسحب", "جدد", "قدم", "سجل", "احضر", "أحضر", "زور", "عدي", "متنساش", "خد", "افتح",
    "اقفل", "شغل", "وقف", "ادي", "أدي", "لازم"];

  function splitIntoChunks(text) {
    var clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return [];
    var verbs = ACTION_VERBS.join("|");
    // Split on: sentence punctuation · وكمان/كمان (but NOT "كمان ساعتين") ·
    // بعدين · and "، و<verb>" / " و<verb>" with the و attached to the verb,
    // which is how Egyptians actually chain tasks in one breath.
    var splitter = new RegExp(
      "(?:[.\\n؛;!?؟]+|\\s+وكمان\\s+|\\s+كمان\\s+(?!(?:ساعه|ساعة|ساعتين|نص|يوم|يومين|دقيقه|دقيقة))" +
      "|\\s+وبعدين\\s+|\\s+بعدين\\s+" +
      "|\\s*،\\s*و(?=(?:" + verbs + ")(?:[\\s،.]|$))" +
      "|\\s+و(?=(?:" + verbs + ")(?:[\\s،.]|$))" +
      "|\\s+و\\s+(?=(?:" + verbs + ")(?:[\\s،.]|$)))");
    var parts = clean.split(splitter);
    // NB: JS \b is ASCII-only, so Arabic word ends need [\s،.] lookaheads.
    parts = parts.map(function (p) { return p.trim().replace(/^و\s+/, "").replace(/[،,]+$/, "").trim(); })
      .filter(function (p) { return p.length >= 3; });
    if (!parts.length) return [clean];
    // Merge tiny fragments into previous chunk
    var merged = [];
    parts.forEach(function (p) {
      if (p.split(" ").length <= 2 && merged.length) merged[merged.length - 1] += " " + p;
      else merged.push(p);
    });
    return merged;
  }

  function cleanTitle(chunk) {
    var title = chunk
      .replace(/^(يعني|بص|اسمع|اه|ايوه|طيب|خلاص|بقولك|فكرني|ذكرني)\s+/i, "")
      .replace(/\s+/g, " ").trim();
    if (title.length > 90) title = title.slice(0, 87).trim() + "…";
    return title.charAt(0).toUpperCase() + title.slice(1);
  }

  var _id = 0;
  function analyzeNote(text, now) {
    now = now || new Date();
    var chunks = splitIntoChunks(text);
    var tasks = chunks.map(function (chunk) {
      var dateInfo = extractDate(chunk, now) || extractDate(text, now);
      // Only inherit the whole-note date if the chunk has no date of its own
      // AND the note is a single chunk — otherwise keep chunks independent
      // unless the date phrase clearly belongs to this chunk.
      if (chunks.length > 1 && !extractDate(chunk, now)) dateInfo = null;
      var timeInfo = extractTime(chunk);
      var amounts = extractAmounts(chunk);
      var people = extractPeople(chunk);
      var due = null;
      if (dateInfo && dateInfo.date) {
        due = new Date(dateInfo.date);
        if (timeInfo && timeInfo.hour !== null && timeInfo.hour !== undefined) {
          due.setHours(timeInfo.hour, timeInfo.minute || 0, 0, 0);
        } else if (timeInfo && timeInfo.offsetHours) {
          due = new Date(now.getTime() + timeInfo.offsetHours * 3600000);
        } else {
          due.setHours(9, 0, 0, 0);
        }
      } else if (timeInfo && timeInfo.offsetHours) {
        due = new Date(now.getTime() + timeInfo.offsetHours * 3600000);
        dateInfo = { date: startOfDay(due), label: "النهارده", kind: "relative" };
      }
      return {
        id: "t" + (++_id) + "_" + Date.now().toString(36),
        title: cleanTitle(chunk),
        raw: chunk,
        done: false,
        priority: extractPriority(chunk, dateInfo, now),
        category: extractCategory(chunk),
        date: dateInfo ? fmtDate(dateInfo.date) : null,
        dateLabel: dateInfo ? dateInfo.label : null,
        time: timeInfo ? timeInfo.label : null,
        dueISO: due ? due.toISOString() : null,
        amounts: amounts,
        people: people,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    });
    // Sort: high priority first, then earliest due
    var rank = { high: 0, medium: 1, low: 2 };
    tasks.sort(function (a, b) {
      if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
      var da = a.dueISO || "9999", db = b.dueISO || "9999";
      return da < db ? -1 : da > db ? 1 : 0;
    });
    return tasks;
  }

  /* ---------------- WhatsApp summary + ICS ---------------- */
  var PRIORITY_AR = { high: "🔴 عاجل", medium: "🟡 متوسط", low: "🟢 عادي" };
  var CATEGORY_AR = { money: "💰 فلوس", health: "🏥 صحة", shopping: "🛒 تسوق", study: "📚 دراسة", work: "💼 شغل", family: "🏠 عيلة", general: "📌 عام" };

  function buildWhatsAppSummary(tasks, lang) {
    var open = tasks.filter(function (t) { return !t.done; });
    var lines = [];
    if (lang === "en") {
      lines.push("🎙️ *VoiceBridge — my tasks* (" + open.length + " open)");
      open.forEach(function (t, i) {
        var bits = [t.priority === "high" ? "🔴" : t.priority === "low" ? "🟢" : "🟡", (i + 1) + ". " + t.title];
        if (t.dateLabel || t.time) bits.push("🗓️ " + [t.dateLabel, t.time].filter(Boolean).join(" "));
        if (t.amounts && t.amounts.length) bits.push("💰 " + t.amounts.map(function (a) { return a.label; }).join(", "));
        if (t.people && t.people.length) bits.push("👤 " + t.people.join(", "));
        lines.push(bits.join(" — "));
      });
      var total = totalByCurrency(open);
      Object.keys(total).forEach(function (c) { lines.push("💵 Total " + c + ": " + total[c].toLocaleString("en-US")); });
    } else {
      lines.push("🎙️ *VoiceBridge — مهامي* (" + open.length + " مهمة مفتوحة)");
      open.forEach(function (t, i) {
        var bits = [PRIORITY_AR[t.priority].split(" ")[0], (i + 1) + ". " + t.title];
        if (t.dateLabel || t.time) bits.push("🗓️ " + [t.dateLabel, t.time].filter(Boolean).join(" "));
        if (t.amounts && t.amounts.length) bits.push("💰 " + t.amounts.map(function (a) { return a.label; }).join("، "));
        if (t.people && t.people.length) bits.push("👤 " + t.people.join("، "));
        lines.push(bits.join(" — "));
      });
      var tot = totalByCurrency(open);
      Object.keys(tot).forEach(function (c) { lines.push("💵 إجمالي " + c + ": " + tot[c].toLocaleString("en-US")); });
    }
    if (!open.length) lines.push(lang === "en" ? "✅ All done!" : "✅ كله خلص!");
    return lines.join("\n");
  }
  function totalByCurrency(tasks) {
    var tot = {};
    tasks.forEach(function (t) {
      (t.amounts || []).forEach(function (a) { tot[a.currency] = (tot[a.currency] || 0) + a.value; });
    });
    return tot;
  }
  function icsEscape(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
  function icsDate(d) {
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + "T" +
      p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + "Z";
  }
  function buildICS(tasks) {
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VoiceBridge//AR//EN", "CALSCALE:GREGORIAN"];
    var stamp = icsDate(new Date());
    tasks.filter(function (t) { return t.dueISO && !t.done; }).forEach(function (t) {
      var start = new Date(t.dueISO);
      var end = new Date(start.getTime() + 3600000);
      var desc = [t.raw,
        t.amounts && t.amounts.length ? "المبلغ: " + t.amounts.map(function (a) { return a.label; }).join(", ") : "",
        t.people && t.people.length ? "مع: " + t.people.join(", ") : ""].filter(Boolean).join("\n");
      lines.push("BEGIN:VEVENT", "UID:" + t.id + "@voicebridge", "DTSTAMP:" + stamp,
        "DTSTART:" + icsDate(start), "DTEND:" + icsDate(end),
        "SUMMARY:" + icsEscape(t.title), "DESCRIPTION:" + icsEscape(desc),
        "PRIORITY:" + (t.priority === "high" ? 1 : t.priority === "low" ? 9 : 5),
        "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY",
        "DESCRIPTION:" + icsEscape(t.title), "END:VALARM", "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n");
  }

  var EXAMPLES = [
    "بكرة الساعة 3 ونص العصر لازم أكلم أحمد عن المشروع، وادفع 2500 جنيه إيجار الشقة، ومتنساش تشتري لبن وعيش من السوبر ماركت",
    "النهارده ضروري أبعت التقرير للمدير قبل الساعة 12 الضهر، وبعدين أحجز عند الدكتور يوم الخميس الساعة 7 بالليل",
    "يوم السبت الجاي قابل سارة الساعة 10 الصبح واديها 500 جنيه، وكمان راجع دروس الكورس لو فضيت",
    "بعد بكرة الساعة 5 إلا ربع اجتماع مع خالد، ولازم أجهز العرض وادفع 1200 جنيه فاتورة الكهربا"
  ];

  var api = {
    normalizeDigits: normalizeDigits, norm: norm, extractDate: extractDate,
    extractTime: extractTime, extractAmounts: extractAmounts, extractPeople: extractPeople,
    extractPriority: extractPriority, extractCategory: extractCategory,
    splitIntoChunks: splitIntoChunks, analyzeNote: analyzeNote,
    buildWhatsAppSummary: buildWhatsAppSummary, buildICS: buildICS,
    totalByCurrency: totalByCurrency, EXAMPLES: EXAMPLES,
    PRIORITY_AR: PRIORITY_AR, CATEGORY_AR: CATEGORY_AR, fmtDate: fmtDate
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.VoiceBridge = api;

  /* ============================================================
     Browser UI (skipped under Node)
     ============================================================ */
  if (typeof document === "undefined") return;

  var STRINGS = {
    ar: {
      tagline: "اتكلم براحتك… وإحنا نرتّب الفوضى", heroTitle: "ملاحظاتك الصوتية الفوضوية،",
      heroTitle2: "مهام منظمة في ثواني", heroSub: "سجّل أو الصق كلامك بالمصري زي ما هو — VoiceBridge بيطلع المواعيد والمبالغ والأشخاص والأولويات، ويجهزلك ملخص واتساب وتقويم. من غير أي مفاتيح أو APIs مدفوعة.",
      inputTitle: "🎙️ ملاحظتك الصوتية", placeholder: "اكتب أو الصق هنا… مثال: بكرة الساعة 3 ونص لازم أكلم أحمد وادفع 2500 جنيه إيجار",
      record: "سجّل بصوتك", stop: "وقف التسجيل", analyze: "✨ رتّبها مهام", clear: "مسح",
      examples: "جرّب مثال جاهز:", tasksTitle: "✅ مهامك المنظمة", empty: "لسه مفيش مهام. سجّل ملاحظة أو جرّب مثال فوق 👆",
      whatsapp: "📲 ملخص واتساب", copy: "نسخ الملخص", copied: "اتنسخ ✅", sendWa: "ابعت واتساب",
      ics: "📅 نزّل تقويم .ics", clearDone: "امسح اللي خلص", clearAll: "امسح الكل",
      statsTasks: "مهمة", statsUrgent: "عاجلة", statsMoney: "إجمالي المبالغ", statsDone: "خلصت",
      listening: "بسمعك… اتكلم دلوقتي 🎧", noSpeech: "المتصفح ده مش بيدعم التعرف الصوتي — الصق النص أو اكتبه، وكل حاجة تانية شغالة.",
      speechErr: "حصلت مشكلة في الميكروفون. جرّب تاني أو الصق النص.",
      saved: "محفوظة على جهازك تلقائيًا (localStorage) — والمزامنة اختيارية ومقفولة لحد ما تفعّلها بنفسك.",
      footer: "VoiceBridge — اتبنى لمسابقة AWS Amplify Your Ideas · ملفات ثابتة على Amplify · صفر تكلفة تشغيل",
      langBtn: "EN", noDate: "من غير ميعاد", deleteTask: "حذف"
    },
    en: {
      tagline: "Just talk… we organize the chaos", heroTitle: "Your messy voice notes,",
      heroTitle2: "organized tasks in seconds", heroSub: "Record or paste Egyptian Arabic exactly as you speak it — VoiceBridge extracts dates, amounts, people and priorities, then prepares a WhatsApp summary and a calendar file. No keys, no paid APIs.",
      inputTitle: "🎙️ Your voice note", placeholder: "Type or paste here… e.g. tomorrow at 3:30 I must call Ahmed and pay 2500 EGP rent",
      record: "Record", stop: "Stop", analyze: "✨ Organize into tasks", clear: "Clear",
      examples: "Try a ready example:", tasksTitle: "✅ Your organized tasks", empty: "No tasks yet. Record a note or try an example above 👆",
      whatsapp: "📲 WhatsApp summary", copy: "Copy summary", copied: "Copied ✅", sendWa: "Send to WhatsApp",
      ics: "📅 Download .ics calendar", clearDone: "Clear done", clearAll: "Clear all",
      statsTasks: "tasks", statsUrgent: "urgent", statsMoney: "total amounts", statsDone: "done",
      listening: "Listening… speak now 🎧", noSpeech: "This browser doesn't support speech recognition — paste or type the text; everything else still works.",
      speechErr: "Microphone problem. Try again or paste the text.",
      saved: "Saved automatically on your device (localStorage) — sync is optional and off until you turn it on.",
      footer: "VoiceBridge — built for the AWS Amplify Your Ideas hackathon · static files on Amplify · zero running cost",
      langBtn: "عربي", noDate: "No date", deleteTask: "Delete"
    }
  };

  var lang = localStorage.getItem("vb_lang") || "ar";
  var tasks = [];
  try { tasks = JSON.parse(localStorage.getItem("vb_tasks") || "[]"); } catch (e) { tasks = []; }

  var $ = function (id) { return document.getElementById(id); };
  function t() { return STRINGS[lang]; }
  function save() {
    localStorage.setItem("vb_tasks", JSON.stringify(tasks));
    document.dispatchEvent(new CustomEvent("vb:tasks-changed"));
  }
  /* Bridge for the optional-sync module (sync.js). Sync is off by default;
     with it off, nothing here ever leaves the device. */
  window.VoiceBridgeApp = {
    getTasks: function () { return tasks; },
    setTasks: function (next) { tasks = next; save(); render(); }
  };
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function applyLang() {
    var s = t();
    document.documentElement.lang = lang === "ar" ? "ar" : "en";
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var k = el.getAttribute("data-i18n");
      if (s[k]) el.textContent = s[k];
    });
    $("noteInput").placeholder = s.placeholder;
    $("langBtn").textContent = s.langBtn;
    if (!recording) $("recordLabel").textContent = s.record;
    renderExamples();
    render();
  }

  function renderExamples() {
    $("examples").innerHTML = EXAMPLES.map(function (ex, i) {
      return '<button class="chip" data-ex="' + i + '">' + esc(ex.slice(0, 52)) + "…</button>";
    }).join("");
    $("examples").querySelectorAll("[data-ex]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("noteInput").value = EXAMPLES[parseInt(btn.getAttribute("data-ex"), 10)];
        analyze();
      });
    });
  }

  function render() {
    var s = t();
    var open = tasks.filter(function (x) { return !x.done; });
    var urgent = open.filter(function (x) { return x.priority === "high"; }).length;
    var done = tasks.filter(function (x) { return x.done; }).length;
    var totals = totalByCurrency(open);
    var moneyLabel = Object.keys(totals).length
      ? Object.keys(totals).map(function (c) { return totals[c].toLocaleString("en-US") + " " + c; }).join(" + ")
      : "0";
    $("stats").innerHTML =
      stat(tasks.length, s.statsTasks) + stat(urgent, s.statsUrgent) +
      stat(moneyLabel, s.statsMoney) + stat(done, s.statsDone);

    if (!tasks.length) {
      $("taskList").innerHTML = '<div class="empty">' + esc(s.empty) + "</div>";
    } else {
      $("taskList").innerHTML = tasks.map(function (task) {
        var chips = [];
        chips.push('<span class="badge prio-' + task.priority + '">' + esc(PRIORITY_AR[task.priority]) + "</span>");
        chips.push('<span class="badge">' + esc(CATEGORY_AR[task.category] || "") + "</span>");
        if (task.dateLabel || task.time)
          chips.push('<span class="badge date">🗓️ ' + esc([task.dateLabel, task.time, task.date].filter(Boolean).join(" · ")) + "</span>");
        (task.amounts || []).forEach(function (a) { chips.push('<span class="badge money">💰 ' + esc(a.label) + "</span>"); });
        (task.people || []).forEach(function (p) { chips.push('<span class="badge person">👤 ' + esc(p) + "</span>"); });
        return '<article class="task' + (task.done ? " done" : "") + '">' +
          '<label class="check"><input type="checkbox" data-done="' + task.id + '"' + (task.done ? " checked" : "") + '><span></span></label>' +
          '<div class="task-body"><h3>' + esc(task.title) + '</h3><div class="chips">' + chips.join("") + "</div></div>" +
          '<button class="del" data-del="' + task.id + '" aria-label="' + esc(s.deleteTask) + '">✕</button></article>';
      }).join("");
    }
    $("taskList").querySelectorAll("[data-done]").forEach(function (cb) {
      cb.addEventListener("change", function () {
        var task = tasks.find(function (x) { return x.id === cb.getAttribute("data-done"); });
        if (task) { task.done = cb.checked; task.updatedAt = new Date().toISOString(); save(); render(); }
      });
    });
    $("taskList").querySelectorAll("[data-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        tasks = tasks.filter(function (x) { return x.id !== btn.getAttribute("data-del"); });
        save(); render();
      });
    });
    var summary = buildWhatsAppSummary(tasks, lang);
    $("waPreview").textContent = summary;
    $("waLink").href = "https://wa.me/?text=" + encodeURIComponent(summary);
  }
  function stat(value, label) {
    return '<div class="stat"><strong>' + esc(value) + "</strong><span>" + esc(label) + "</span></div>";
  }

  function analyze() {
    var text = $("noteInput").value.trim();
    if (!text) { $("noteInput").focus(); return; }
    var fresh = analyzeNote(text, new Date());
    tasks = fresh.concat(tasks);
    save(); render();
    $("results").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* Speech recognition (progressive enhancement) */
  var recognition = null, recording = false;
  function setupSpeech() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { $("speechNote").textContent = t().noSpeech; $("recordBtn").disabled = true; return; }
    recognition = new SR();
    recognition.lang = "ar-EG";
    recognition.interimResults = true;
    recognition.continuous = true;
    var finalText = "";
    recognition.onresult = function (event) {
      var interim = "";
      for (var i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalText += event.results[i][0].transcript + " ";
        else interim += event.results[i][0].transcript;
      }
      $("noteInput").value = (finalText + interim).trim();
    };
    recognition.onerror = function () { $("speechNote").textContent = t().speechErr; stopRecording(); };
    recognition.onend = function () { if (recording) stopRecording(); };
    recognition._reset = function () { finalText = $("noteInput").value ? $("noteInput").value + " " : ""; };
  }
  function stopRecording() {
    recording = false;
    $("recordBtn").classList.remove("recording");
    $("recordLabel").textContent = t().record;
    $("speechNote").textContent = "";
    if (recognition) { try { recognition.stop(); } catch (e) {} }
  }

  document.addEventListener("DOMContentLoaded", function () {
    setupSpeech();
    applyLang();
    $("analyzeBtn").addEventListener("click", analyze);
    $("clearBtn").addEventListener("click", function () { $("noteInput").value = ""; $("noteInput").focus(); });
    $("langBtn").addEventListener("click", function () {
      lang = lang === "ar" ? "en" : "ar";
      localStorage.setItem("vb_lang", lang);
      applyLang();
      document.dispatchEvent(new CustomEvent("vb:lang-changed"));
    });
    $("recordBtn").addEventListener("click", function () {
      if (!recognition) return;
      if (recording) { stopRecording(); if ($("noteInput").value.trim()) analyze(); return; }
      recognition._reset();
      recording = true;
      $("recordBtn").classList.add("recording");
      $("recordLabel").textContent = t().stop;
      $("speechNote").textContent = t().listening;
      try { recognition.start(); } catch (e) { stopRecording(); }
    });
    $("copyBtn").addEventListener("click", function () {
      var text = $("waPreview").textContent;
      var done = function () {
        $("copyBtn").textContent = t().copied;
        setTimeout(function () { $("copyBtn").textContent = t().copy; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
      else {
        var ta = document.createElement("textarea");
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); } catch (e) {}
        ta.remove(); done();
      }
    });
    $("icsBtn").addEventListener("click", function () {
      var blob = new Blob([buildICS(tasks)], { type: "text/calendar;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "voicebridge-tasks.ics";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    });
    $("clearDoneBtn").addEventListener("click", function () {
      tasks = tasks.filter(function (x) { return !x.done; }); save(); render();
    });
    $("clearAllBtn").addEventListener("click", function () { tasks = []; save(); render(); });
    $("noteInput").addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") analyze();
    });
  });
})();
