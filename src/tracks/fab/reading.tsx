import { assemble, qid, retry, Rng, type Level, type Question } from '../../engine/core';

/*
 * 英文閱讀：仿企業英文測驗（多益式）的兩種題型，內容全部是工廠與辦公室的情境。
 *   單句填空：文法與用字，每個難度各有不同的文法重點。
 *   短文閱讀：通知、信件、規定、報告，依內容回答一題。
 * 題目、人名、數字都由程式組合產生，不取自任何現成題庫。
 */

const PEOPLE = ['The engineer', 'Our technician', 'The shift leader', 'The supervisor', 'Ms. Chen', 'Mr. Lin', 'The new operator', 'Mr. Wang', 'Ms. Huang', 'The vendor engineer'];
const TOOLS = ['the vacuum pump', 'the exhaust fan', 'the robot arm', 'the etching chamber', 'the furnace', 'the cooling water pipe', 'the particle counter', 'the gas cabinet', 'the load port', 'the wafer sorter'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

type Item = { level: Level; tag: string; text: string; ans: string; wrong: string[]; why: string };
type Maker = (rng: Rng) => Item;

// ---------------- 單句填空 ----------------
const VERBS: [string, string, string, string][] = [
  ['check', 'checked', 'checks', 'checking'], ['clean', 'cleaned', 'cleans', 'cleaning'], ['repair', 'repaired', 'repairs', 'repairing'],
  ['replace', 'replaced', 'replaces', 'replacing'], ['inspect', 'inspected', 'inspects', 'inspecting'], ['restart', 'restarted', 'restarts', 'restarting'],
];
const WEAR = ['safety glasses', 'gloves', 'a cleanroom suit', 'ear plugs', 'a face mask', 'safety shoes'];
const AREAS = ['in this area', 'inside the cleanroom', 'near the chemical tanks', 'on the production floor'];
const COUNTABLE: [string, string][] = [['spare filters', 'spare filter'], ['empty cassettes', 'empty cassette'], ['boxes of gloves', 'box of gloves'], ['test wafers', 'test wafer'], ['gas cylinders', 'gas cylinder']];
const RETURN = ['tools', 'badges', 'carts', 'manuals', 'keys'];
const ALARMS = ['the alarm sounds', 'the pressure is too high', 'you smell gas', 'the screen shows an error code', 'the water level drops'];
const NOUNS: { n: string; s: (day: string) => string; forms: string[] }[] = [
  { n: 'delivery', s: (d) => `The ___ of the new parts is scheduled for ${d}.`, forms: ['deliver', 'delivered', 'delivering'] },
  { n: 'inspection', s: (d) => `The ___ of the cooling system will take place on ${d}.`, forms: ['inspect', 'inspected', 'inspecting'] },
  { n: 'replacement', s: (d) => `The ___ of the old filters will be finished by ${d}.`, forms: ['replace', 'replaced', 'replacing'] },
  { n: 'approval', s: (d) => `We need the manager's ___ before ${d}.`, forms: ['approve', 'approved', 'approving'] },
  { n: 'installation', s: (d) => `The ___ of the new tool started last ${d}.`, forms: ['install', 'installed', 'installing'] },
];
const ADJ: [string, string, string, string][] = [
  ['quiet', 'quieter', 'quietest', 'quietly'], ['cheap', 'cheaper', 'cheapest', 'cheaply'], ['safe', 'safer', 'safest', 'safely'],
  ['light', 'lighter', 'lightest', 'lightly'], ['efficient', 'more efficient', 'most efficient', 'efficiently'],
];
const ADJ_THINGS = ['The new pump', 'The new robot arm', 'This model', 'The second printer', 'The new fan'];

const SENT: Maker[] = [
  // ----- 基礎 -----
  (r) => { const [b, past, s, ing] = r.pick(VERBS); const who = r.pick(PEOPLE); const t = r.pick(TOOLS);
    return { level: 1, tag: 'past', text: `${who} ___ ${t} yesterday.`, ans: past, wrong: [s, `will ${b}`, ing], why: `句中有 yesterday（昨天），要用過去式 ${past}。` }; },
  (r) => { const k = r.int(0, 2);
    if (k === 0) { const h = r.int(7, 16); const t = `${h > 12 ? h - 12 : h}:${r.pick(['00', '30'])} ${h >= 12 ? 'p.m.' : 'a.m.'}`;
      return { level: 1, tag: 'prep-at', text: `The safety meeting starts ___ ${t}.`, ans: 'at', wrong: ['in', 'on', 'to'], why: '幾點幾分前面用 at。' }; }
    if (k === 1) { const d = r.pick(DAYS); return { level: 1, tag: 'prep-on', text: `The new schedule begins ___ ${d}.`, ans: 'on', wrong: ['in', 'at', 'to'], why: '星期幾前面用 on。' }; }
    const m = r.pick(MONTHS); return { level: 1, tag: 'prep-in', text: `The yearly audit will take place ___ ${m}.`, ans: 'in', wrong: ['on', 'at', 'to'], why: '月份前面用 in。' }; },
  (r) => { const w = r.pick(WEAR); const a = r.pick(AREAS);
    return { level: 1, tag: 'must', text: `All workers must ___ ${w} ${a}.`, ans: 'wear', wrong: ['wears', 'wearing', 'wore'], why: 'must 後面接原形動詞 wear。' }; },
  (r) => { const plural = r.next() < 0.6; const n = r.int(2, 12); const [many, one] = r.pick(COUNTABLE);
    return plural
      ? { level: 1, tag: 'there-are', text: `There ___ ${n} ${many} in the storage room.`, ans: 'are', wrong: ['is', 'be', 'being'], why: `${n} ${many} 是複數，用 there are。` }
      : { level: 1, tag: 'there-is', text: `There ___ only one ${one} left on the shelf.`, ans: 'is', wrong: ['are', 'be', 'been'], why: '只有一個，是單數，用 there is。' }; },
  (r) => { const t = r.pick(RETURN);
    return { level: 1, tag: 'their', text: `Please ask the operators to return the ${t} to ___ place after use.`, ans: 'their', wrong: ['they', 'them', 'theirs'], why: `名詞 place 前面要用所有格 their（他們的）。` }; },
  (r) => { const what = r.pick(['open the cover', 'clean the inside of the tool', 'change the fuse', 'touch the wires']);
    return { level: 1, tag: 'turn-off', text: `Turn ___ the power before you ${what}.`, ans: 'off', wrong: ['at', 'in', 'to'], why: 'turn off 是「關掉」；作業前要先關電源。' }; },

  // ----- 標準 -----
  (r) => { const [b, past] = r.pick(VERBS); const items = r.pick(['All wafers', 'All samples', 'The spare parts', 'All incoming materials', 'The chemical bottles']);
    const before = r.pick(['they enter the furnace', 'they are shipped', 'the audit begins', 'they are moved to the next step']);
    return { level: 2, tag: 'passive', text: `${items} must be ___ before ${before}.`, ans: past, wrong: [b, `${b}ing`.replace(/eing$/, 'ing'), `to ${b}`], why: `主詞是被${past}的對象，用被動語態：must be 後面接過去分詞 ${past}。` }; },
  (r) => { const who = r.pick(PEOPLE); const since = r.next() < 0.5;
    return since
      ? { level: 2, tag: 'since', text: `${who} has worked on this production line ___ ${r.int(2012, 2023)}.`, ans: 'since', wrong: ['for', 'during', 'ago'], why: '接一個起始的時間點（年份），用 since。' }
      : { level: 2, tag: 'for', text: `${who} has worked on this production line ___ ${r.int(2, 15)} years.`, ans: 'for', wrong: ['since', 'during', 'ago'], why: '接一段時間的長度（幾年），用 for。' }; },
  (r) => { const c = r.pick(ALARMS); const then = r.pick(['stop the machine and call your supervisor', 'leave the area immediately', 'press the emergency stop button', 'report it to the engineer on duty']);
    return { level: 2, tag: 'if', text: `___ ${c}, ${then}.`, ans: 'If', wrong: ['Unless', 'Although', 'Despite'], why: '前半句是條件（如果發生…就…），用 If。' }; },
  (r) => { const x = r.pick(NOUNS); const d = r.pick(DAYS);
    return { level: 2, tag: `noun-${x.n}`, text: x.s(d), ans: x.n, wrong: x.forms, why: `the 和 of（或所有格）之間要放名詞 ${x.n}。` }; },
  (r) => { const [b, cmp, sup, ly] = r.pick(ADJ); const s = r.pick(ADJ_THINGS);
    return { level: 2, tag: 'comparative', text: `${s} is ___ than the old one.`, ans: cmp, wrong: [b, sup, ly], why: `有 than（比…），用比較級 ${cmp}。` }; },
  (r) => { const person = r.next() < 0.5; const t = r.pick(TOOLS);
    return person
      ? { level: 2, tag: 'who', text: `The technician ___ repaired ${t} is on the night shift.`, ans: 'who', wrong: ['which', 'whose', 'whom'], why: '先行詞是人（technician），而且在子句中當主詞，用 who。' }
      : { level: 2, tag: 'which', text: `${t[0].toUpperCase()}${t.slice(1)}, ___ was repaired last week, is working normally now.`, ans: 'which', wrong: ['who', 'whose', 'whom'], why: '先行詞是物品，用 which。' }; },

  // ----- 進階 -----
  (r) => { const what = r.pick(['checked the filter', 'replaced the seal', 'cleaned the nozzle', 'calibrated the sensor']); const bad = r.pick(['the defect', 'the shutdown', 'the delay', 'the leak']);
    return { level: 3, tag: 'had-we', text: `Had we ${what} earlier, ${bad} ___.`, ans: 'could have been avoided', wrong: ['could avoid', 'was avoided', 'will be avoided'], why: `Had we… 是與過去事實相反的假設，主句用 could have + 過去分詞；${bad} 是「被避免」，所以是 could have been avoided。` }; },
  (r) => { const a = r.pick(['reduces costs', 'saves time', 'lowers the defect rate', 'uses less water']); const b = r.pick(['improves yield', 'shortens the cycle time', 'makes maintenance easier', 'increases output']);
    return { level: 3, tag: 'not-only', text: `The new process not only ${a} ___ ${b}.`, ans: 'but also', wrong: ['and also', 'as well', 'or else'], why: 'not only… but also… 是固定用法。' }; },
  (r) => { const a = r.pick(['the operator', 'the shift leader', 'the inspector']); const b = r.pick(['the engineer', 'the supervisor', 'the vendor']); const what = r.pick(['the leak', 'the wrong label', 'the scratch on the wafer', 'the missing part']);
    return { level: 3, tag: 'neither', text: `Neither ${a} ___ ${b} noticed ${what}.`, ans: 'nor', wrong: ['or', 'and', 'but'], why: 'neither… nor… 是固定用法（兩者都沒有）。' }; },
  (r) => { const k = r.int(0, 2);
    if (k === 0) { const x = r.pick(['your report', 'the test results', 'your reply', 'the updated drawings']); return { level: 3, tag: 'look-forward', text: `We look forward to ___ ${x}.`, ans: 'receiving', wrong: ['receive', 'received', 'be received'], why: 'look forward to 的 to 是介系詞，後面接動名詞 receiving。' }; }
    if (k === 1) { const x = r.pick(['a second shift', 'another inspection step', 'two more operators', 'a backup pump']); return { level: 3, tag: 'consider', text: `The manager is considering ___ ${x}.`, ans: 'adding', wrong: ['to add', 'add', 'added'], why: 'consider 後面接動名詞 adding。' }; }
    const x = r.pick(['the chamber door', 'the cover', 'the valve', 'the cabinet']); return { level: 3, tag: 'avoid', text: `Please avoid ___ ${x} while the process is running.`, ans: 'opening', wrong: ['open', 'to open', 'opened'], why: 'avoid 後面接動名詞 opening。' }; },
  (r) => { const k = r.int(0, 2);
    if (k === 0) { const why = r.pick(['the typhoon', 'a power outage', 'a shortage of parts', 'the holiday']); return { level: 3, tag: 'postponed', text: `The shipment was ___ until next week because of ${why}.`, ans: 'postponed', wrong: ['prevented', 'proceeded', 'promoted'], why: 'postpone 是「延期」，和 until next week 搭配。' }; }
    if (k === 1) { const x = r.pick(['the defect', 'the accident', 'the error', 'the abnormal reading']); return { level: 3, tag: 'report-to', text: `Please ___ ${x} to the quality team immediately.`, ans: 'report', wrong: ['reply', 'repeat', 'refund'], why: 'report… to… 是「向…報告」。' }; }
    const x = r.pick(['the parts', 'the new chamber', 'the replacement pump', 'the order']); return { level: 3, tag: 'assured', text: `The supplier ___ us that ${x} would arrive on time.`, ans: 'assured', wrong: ['ensured', 'insured', 'obtained'], why: 'assure + 人 + that… 是「向某人保證」；ensure 後面不直接接人。' }; },
  (r) => { const k = r.int(0, 2); const who = r.pick(['the operators', 'the engineers', 'the new employees', 'the team members']);
    if (k === 0) return { level: 3, tag: 'each-of', text: `Each of ${who} ___ responsible for cleaning the work area.`, ans: 'is', wrong: ['are', 'be', 'being'], why: 'each of… 的主詞是 each（每一個），用單數 is。' };
    if (k === 1) return { level: 3, tag: 'the-number', text: `The number of defects ___ decreased since ${r.pick(MONTHS)}.`, ans: 'has', wrong: ['have', 'are', 'having'], why: 'the number of… 的主詞是 the number（數量），用單數 has。' };
    return { level: 3, tag: 'a-number', text: `A number of ${who.replace('the ', '')} ___ attending the safety training this week.`, ans: 'are', wrong: ['is', 'has', 'was'], why: 'a number of… 是「許多…」，主詞是複數，用 are。' }; },
];

/** 每個出題函式固定屬於一個難度，載入時先算好 */
const SENT_LEVEL = SENT.map((m) => m(new Rng(1)).level);

/** 單句填空 */
export function sentenceQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const it = rng.pick(SENT.filter((_, i) => SENT_LEVEL[i] === level))(rng);
    const { items, answer } = assemble(rng, it.ans, it.wrong, (x) => x);
    return {
      id: qid('sent'), tag: `sent-${it.tag}`, dim: 'reading', type: '單句填空', level, layout: 'row',
      prompt: '選出最適合填入空格的答案。',
      stem: <p className="eng-sentence">{it.text.split('___').flatMap((p, i) => (i ? [<span key={i} className="eng-blank" aria-label="空格" />, p] : [p]))}</p>,
      options: items, optionKeys: items, answer, explain: it.why,
    };
  });
}

// ---------------- 短文閱讀 ----------------
type Passage = { kind: string; title: string; body: string[]; qs: { level: Level; tag: string; q: string; ans: string; wrong: string[]; why: string }[] };
const NAMES = ['Kevin Chang', 'Amy Lee', 'David Wu', 'Grace Lin', 'Jason Tsai', 'Linda Chou', 'Eric Huang', 'Wendy Liu'];
const hhmm = (h: number) => `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? 'p.m.' : 'a.m.'}`;

const PASSAGES: ((r: Rng) => Passage)[] = [
  // 保養停機通知
  (r) => {
    const tool = r.pick(['Etcher E-12', 'Furnace F-03', 'Scanner S-07', 'CVD Tool C-21', 'Wet Bench W-05']);
    const backup = r.pick(['Etcher E-15', 'Furnace F-06', 'Scanner S-09', 'CVD Tool C-25', 'Wet Bench W-08'].filter((x) => x.split(' ')[0] === tool.split(' ')[0]).concat(['the backup tool']));
    const day = r.pick(DAYS); const h1 = r.int(7, 11); const h2 = h1 + r.int(4, 8); const name = r.pick(NAMES); const ext = r.int(2100, 2999);
    const fab = r.int(2, 8);
    return {
      kind: 'notice', title: 'NOTICE: Preventive Maintenance',
      body: [`${tool} in Fab ${fab} will be shut down for preventive maintenance on ${day} from ${hhmm(h1)} to ${hhmm(h2)}.`,
        `During this time, all lots scheduled for ${tool} should be moved to ${backup}.`,
        `If you have any questions, please contact ${name} at extension ${ext}.`],
      qs: [
        { level: 1, tag: 'n-end', q: 'When will the maintenance end?', ans: hhmm(h2), wrong: [hhmm(h1), hhmm(h2 + 1), hhmm(h1 + 1)], why: `通知寫 from ${hhmm(h1)} to ${hhmm(h2)}，結束時間是 ${hhmm(h2)}。` },
        { level: 1, tag: 'n-ext', q: `How can you reach ${name}?`, ans: `At extension ${ext}`, wrong: [`At extension ${ext + 100}`, `At extension ${ext - 11}`, `In Fab ${fab}`], why: `通知最後寫 contact ${name} at extension ${ext}。` },
        { level: 2, tag: 'n-lots', q: `What should be done with lots scheduled for ${tool}?`, ans: `They should be moved to ${backup}.`, wrong: ['They should wait until the next day.', `They should be sent back to Fab ${fab + 1}.`, 'They should be cancelled.'], why: `通知寫 should be moved to ${backup}（移到 ${backup}）。` },
        { level: 3, tag: 'n-purpose', q: 'What is the main purpose of this notice?', ans: 'To announce a planned shutdown of a tool', wrong: ['To report a tool breakdown', 'To introduce a new employee', 'To change the shift schedule'], why: 'preventive maintenance 是事先安排的預防保養，通知的目的是公告停機時間。' },
      ],
    };
  },
  // 交期延誤信件
  (r) => {
    const part = r.pick(['O-rings', 'quartz tubes', 'pump filters', 'wafer carriers', 'gas valves']); const qty = r.int(2, 12) * 10; const days = r.int(2, 9);
    const reason = r.pick([['a typhoon closed the port', 'bad weather'], ['our factory had a power outage', 'a power problem'], ['a key material was out of stock', 'a material shortage'], ['the customs inspection took longer than expected', 'a customs delay']]);
    const from = r.pick(NAMES); const to = r.pick(NAMES.filter((n) => n !== from)); const m = r.pick(MONTHS); const d0 = r.int(3, 12);
    return {
      kind: 'email', title: `Subject: Delay in delivery of ${part}`,
      body: [`Dear ${to.split(' ')[0]},`,
        `The ${qty} ${part} you ordered on ${m} ${d0} will arrive about ${days} days later than planned, because ${reason[0]}.`,
        `We will ship the order on ${m} ${d0 + 10 + days}. To make up for the delay, we will cover the shipping cost.`,
        `We apologize for the inconvenience.`, `Best regards, ${from}`],
      qs: [
        { level: 1, tag: 'e-qty', q: `How many ${part} were ordered?`, ans: String(qty), wrong: [String(qty + 10), String(qty * 2), String(days)], why: `信中寫 The ${qty} ${part} you ordered。` },
        { level: 1, tag: 'e-ship', q: 'When will the order be shipped?', ans: `${m} ${d0 + 10 + days}`, wrong: [`${m} ${d0}`, `${m} ${d0 + 10}`, `${m} ${d0 + days}`], why: `信中寫 We will ship the order on ${m} ${d0 + 10 + days}。` },
        { level: 2, tag: 'e-why', q: 'Why will the delivery be late?', ans: `Because of ${reason[1]}`, wrong: ['Because the order was wrong', 'Because the price changed', 'Because the customer asked for it'].concat(['Because of a holiday']), why: `信中說明 because ${reason[0]}，也就是 ${reason[1]}。` },
        { level: 3, tag: 'e-offer', q: 'What does the supplier offer to do?', ans: 'Pay for the shipping', wrong: ['Give a full refund', 'Send more parts for free', 'Cancel the order'], why: 'we will cover the shipping cost 是「我們負擔運費」。' },
      ],
    };
  },
  // 無塵室規定
  (r) => {
    const must = r.sample(['put on a cleanroom suit', 'wear a face mask', 'pass through the air shower', 'wash their hands', 'put on shoe covers'], 3);
    const banned = r.pick(['Food and drinks', 'Paper notebooks', 'Mobile phones', 'Cosmetics such as makeup']);
    const escort = r.pick(['a staff member', 'a security guard', 'their host engineer']); const minutes = r.pick([15, 20, 30]);
    return {
      kind: 'rule', title: 'Cleanroom Entry Rules',
      body: [`Before entering the cleanroom, all staff must ${must[0]}, ${must[1]}, and ${must[2]}.`,
        `${banned} are not allowed inside the cleanroom.`,
        `Visitors must be accompanied by ${escort} at all times. New staff must complete a ${minutes}-minute safety video before their first entry.`],
      qs: [
        { level: 1, tag: 'r-banned', q: 'What is NOT allowed inside the cleanroom?', ans: banned, wrong: ['Cleanroom suits', 'Face masks', 'Shoe covers'].filter((x) => !banned.startsWith(x)).slice(0, 3), why: `規定寫 ${banned} are not allowed（不允許帶入）。` },
        { level: 2, tag: 'r-visitor', q: 'What must visitors do?', ans: `Stay with ${escort}`, wrong: ['Watch a safety video', 'Sign a contract', 'Wait outside the building'], why: `Visitors must be accompanied by ${escort}，訪客必須由 ${escort} 陪同。` },
        { level: 3, tag: 'r-new', q: 'According to the rules, what must new staff do before entering for the first time?', ans: `Watch a ${minutes}-minute video`, wrong: [`Work for ${minutes} days`, 'Pass an English test', 'Meet the plant manager'], why: `New staff must complete a ${minutes}-minute safety video before their first entry。` },
      ],
    };
  },
  // 班表調整公告
  (r) => {
    const m = r.pick(MONTHS); const d = r.int(1, 25); const old = r.pick([7, 8]); const now = old + 1; const why = r.pick(['reduce traffic at the main gate', 'give more time for shift handover', 'match the new bus schedule']);
    const contact = r.pick(['your supervisor', 'the HR office', 'the shift leader']);
    return {
      kind: 'memo', title: 'MEMO: Change to the Day Shift',
      body: [`Starting ${m} ${d}, the day shift will begin at ${hhmm(now)} instead of ${hhmm(old)}.`,
        `The change is being made to ${why}.`,
        `The night shift schedule will not change. Employees who cannot follow the new time should talk to ${contact} by the end of this month.`],
      qs: [
        { level: 1, tag: 'm-time', q: `What time will the day shift begin from ${m} ${d}?`, ans: hhmm(now), wrong: [hhmm(old), hhmm(now + 1), hhmm(old - 1)], why: `will begin at ${hhmm(now)} instead of ${hhmm(old)}。` },
        { level: 2, tag: 'm-same', q: 'Which of the following will NOT change?', ans: 'The night shift schedule', wrong: ['The start time of the day shift', 'The time employees arrive in the morning', 'The day shift schedule'], why: 'The night shift schedule will not change（夜班不變）。' },
        { level: 3, tag: 'm-who', q: 'What should employees who cannot follow the new time do?', ans: `Talk to ${contact}`, wrong: ['Switch to the night shift', 'Arrive one hour early', 'Send an email to the plant manager'], why: `should talk to ${contact}（應與 ${contact} 討論）。` },
      ],
    };
  },
  // 良率報告
  (r) => {
    const p = r.pick(['A12', 'B07', 'C33', 'D21', 'N5X']); const before = r.int(92, 98); const after = before - r.int(3, 8); const target = before - r.pick([0, 1]);
    const cause = r.pick([['particles from a worn pump', 'a worn pump'], ['a wrong recipe setting', 'a setting error'], ['contaminated chemicals', 'bad chemicals'], ['a temperature sensor that was out of calibration', 'a sensor problem']]);
    const day = r.pick(DAYS);
    return {
      kind: 'report', title: `Weekly Yield Report: Product ${p}`,
      body: [`Last week, the yield of product ${p} dropped from ${before}% to ${after}%.`,
        `The main cause was ${cause[0]}. The problem has been fixed, and the affected lots are being checked again.`,
        `The team expects the yield to return to ${target}% by ${day}.`],
      qs: [
        { level: 1, tag: 'y-before', q: `What was the yield of product ${p} before it dropped?`, ans: `${before}%`, wrong: [`${after}%`, `${before + 1}%`, `${after - 1}%`].filter((x) => x !== `${target}%`).concat([`${before - 10}%`]).slice(0, 3), why: `dropped from ${before}% to ${after}%，下降前是 ${before}%。` },
        { level: 2, tag: 'y-cause', q: 'What caused the yield to drop?', ans: `${cause[1][0].toUpperCase()}${cause[1].slice(1)}`, wrong: ['A shortage of workers', 'A change in the product design', 'A power outage'], why: `The main cause was ${cause[0]}。` },
        { level: 3, tag: 'y-now', q: 'What is suggested about the affected lots?', ans: 'They are being inspected again.', wrong: ['They have already been shipped.', 'They will be thrown away.', 'They were not affected by the problem.'], why: 'the affected lots are being checked again（受影響的批次正在重新檢查）。' },
      ],
    };
  },
];

/** 短文閱讀：每題一篇短文 */
export function passageQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const p = rng.pick(PASSAGES)(rng);
    const cands = p.qs.filter((x) => x.level === level);
    const it = rng.pick(cands);
    const wrong = [...new Set(it.wrong.filter((w) => w !== it.ans))].slice(0, 3);
    const { items, answer } = assemble(rng, it.ans, wrong, (x) => x);
    return {
      id: qid('pass'), tag: `pass-${it.tag}`, dim: 'reading', type: '短文閱讀', level, layout: 'list',
      prompt: it.q,
      stem: (
        <article className="eng-passage" lang="en">
          <p className="font-bold">{p.title}</p>
          {p.body.map((b, i) => <p key={i}>{b}</p>)}
        </article>
      ),
      options: items, optionKeys: items, answer, explain: it.why,
    };
  });
}
