/* VoiceBridge extraction tests — run: node test.js */
"use strict";
const vb = require("./app.js");
const now = new Date("2026-12-26T10:00:00"); // a Saturday
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra || ""); }
}

let t = vb.analyzeNote(vb.EXAMPLES[0], now);
check("example 1 splits into 3 tasks", t.length === 3, t.length);
check("example 1 rent = 2500 EGP", t.some(x => x.amounts.some(a => a.value === 2500)));
check("example 1 finds Ahmed", t.some(x => x.people.includes("أحمد")));
check("example 1 tomorrow 15:30", t.some(x => x.date === "2026-12-27" && x.time.startsWith("15:30")));

t = vb.analyzeNote(vb.EXAMPLES[1], now);
check("example 2 splits into 2 tasks", t.length === 2, t.length);
check("example 2 finds the manager (للمدير)", t.some(x => x.people.includes("المدير")));
check("example 2 Thursday 19:00", t.some(x => x.date === "2026-12-31" && x.time.startsWith("19:00")));

t = vb.analyzeNote("احجز عند الدكتور يوم 5 يناير الساعة 7 بالليل", now);
check("explicit date + 19:00 (not the day number)", t[0].date === "2027-01-05" && t[0].time.startsWith("19:00"));

t = vb.analyzeNote("اجتماع يوم الخميس الساعة تلاتة ونص العصر مع خالد وادفع 2 ألف جنيه", now);
check("word-number time تلاتة ونص = 15:30", t.some(x => x.time && x.time.startsWith("15:30")));
check("2 ألف = 2000", t.some(x => x.amounts.some(a => a.value === 2000)));

t = vb.analyzeNote("كلم سارة كمان ساعتين ضروري", now);
check("كمان ساعتين stays one task with a due time",
  t.length === 1 && t[0].time === "كمان ساعتين" && !!t[0].dueISO && t[0].priority === "high");

t = vb.analyzeNote("راجع المشروع الساعة 5 إلا ربع بعد بكرة", now);
check("5 إلا ربع = 16:45, after tomorrow", t[0].time.startsWith("16:45") && t[0].date === "2026-12-28");

t = vb.analyzeNote("ادفع ٥٠٠ جنيه بكرة", now);
check("Arabic-Indic digits ٥٠٠ = 500", t[0].amounts[0].value === 500);

t = vb.analyzeNote("اشتري طلبات بـ 750 جنيه لو فضيت", now);
check("shopping + low priority (لو فضيت)", t[0].category === "shopping" && t[0].priority === "low");

t = vb.analyzeNote(vb.EXAMPLES[3], now);
check("example 4 splits into 3 tasks", t.length === 3, t.length);

const wa = vb.buildWhatsAppSummary(vb.analyzeNote(vb.EXAMPLES[0], now), "ar");
check("WhatsApp summary has a money total", wa.includes("إجمالي") && wa.includes("2,500"));

const ics = vb.buildICS(vb.analyzeNote(vb.EXAMPLES[0], now));
check("ICS shell is valid", ics.startsWith("BEGIN:VCALENDAR") &&
  ics.includes("BEGIN:VEVENT") && ics.trimEnd().endsWith("END:VCALENDAR"));

console.log("\nRESULT:", pass, "passed,", fail, "failed");
process.exit(fail ? 1 : 0);
