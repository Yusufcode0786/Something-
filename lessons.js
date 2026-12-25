// =============================================================
// lessons.js — Smart "To-The-Point" Lesson Screen
// =============================================================
// Lamba boring paragraph dikhane ke bajaye, ye file har lesson ko
// teacher-style bite-sized parts mein tod kar dikhati hai:
//   1. Main Idea (1-2 crisp lines)
//   2. Key Points (clean bullet cards)
//   3. Quick Tip / Yaad Rakhein (highlighted box)
//   4. Example Code + 1-tap "Try in Editor" button

let smartModeEnabled = localStorage.getItem('smart_read_mode') !== 'full';

// --- 1. TEXT KO TO-THE-POINT PARTS MEIN TODNA ---
function parseLessonExplanation(rawText, lessonTitle) {
    let text = String(rawText || '').trim();
    let moduleName = '';

    // "[Module 1] Title:" ya "[C++ Fundamentals] Title:" prefix saaf karo
    const modMatch = text.match(/^\[([^\]]+)\]\s*/);
    if (modMatch) {
        moduleName = modMatch[1].trim();
        text = text.slice(modMatch[0].length).trim();
    }

    // Agar shuru mein wahi lesson title repeat ho raha hai to hata do
    if (lessonTitle && text.toLowerCase().startsWith(lessonTitle.toLowerCase() + ':')) {
        text = text.slice(lessonTitle.length + 1).trim();
    }

    // Tip / Yaad rakhein / Note alag nikalo
    let tip = '';
    const tipMatch = text.match(/(?:Tip:|Yaad rakhein:|Note:|Pro Tip:)\s*(.+)$/i);
    if (tipMatch) {
        tip = tipMatch[1].trim();
        text = text.slice(0, tipMatch.index).trim();
    }

    // Bullet points (" - " ya " 1. 2. 3. ") ko alag karo
    let summary = text;
    let points = [];

    if (/\s+-\s+/.test(text)) {
        const parts = text.split(/\s+-\s+/).map(s => s.trim()).filter(Boolean);
        summary = parts[0].replace(/:\s*$/, '');
        points = parts.slice(1);
    } else if (/\s+1\.\s+/.test(text) && /\s+2\.\s+/.test(text)) {
        const idx = text.search(/\s+1\.\s+/);
        summary = text.slice(0, idx).trim().replace(/:\s*$/, '');
        const listPart = text.slice(idx).trim();
        points = listPart.split(/\s+(?=\d+\.\s+)/).map(s => s.replace(/^\d+\.\s+/, '').trim()).filter(Boolean);
    } else {
        // Agar koi bullet nahi hai, to sentences ko clean summary + key points mein baanto
        const sentences = text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
        if (sentences.length > 2) {
            summary = sentences[0];
            points = sentences.slice(1);
        }
    }

    return { moduleName, summary, points, tip, raw: rawText };
}

// --- 2. SMART TEACHER-STYLE EXPLANATION RENDER KARNA ---
function renderSmartTheory(lesson) {
    const box = document.getElementById('theory-text');
    const modBadge = document.getElementById('theory-module-badge');
    const toggleBtn = document.getElementById('smart-mode-btn');
    if (!box) return;

    const parsed = parseLessonExplanation(lesson.e, lesson.t);

    if (modBadge) {
        modBadge.textContent = parsed.moduleName || lesson.module || currentLevelName;
        modBadge.style.display = parsed.moduleName ? 'inline-block' : 'none';
    }

    if (toggleBtn) {
        toggleBtn.textContent = smartModeEnabled
            ? T('⚡ To-The-Point', '⚡ To-The-Point')
            : T('📄 Full Text', '📄 Full Text');
    }

    box.innerHTML = '';

    // Full Text mode (agar user original paragraph dekhna chahe)
    if (!smartModeEnabled) {
        const p = document.createElement('p');
        p.className = 'theory-raw-text';
        p.textContent = parsed.raw;
        box.appendChild(p);
        if (typeof attachGenieParagraph === 'function') attachGenieParagraph(p);
        return;
    }

    // Helper: Complete, clean 1-line sentence (kabhi bracket ya word beech mein nahi katega!)
    const shortLine = (str, maxWords) => {
        const clean = String(str || '').trim();
        const firstSent = clean.split(/(?<=[.!?])\s+/)[0] || clean;
        const words = firstSent.split(/\s+/);
        // Agar poora sentence reasonable length ka hai (up to maxWords + 12), to bilkul mat kaato!
        if (words.length <= maxWords + 12) return firstSent;
        let cut = words.slice(0, maxWords + 6).join(' ');
        // Unclosed parenthesis '(' ko saaf hatao taaki broken text na dikhe
        const openIdx = cut.lastIndexOf('(');
        const closeIdx = cut.lastIndexOf(')');
        if (openIdx > closeIdx) cut = cut.slice(0, openIdx).trim();
        cut = cut.replace(/[,:;\-\s]+$/, '');
        return /[.!?]$/.test(cut) ? cut : cut + '.';
    };

    // 1) Core Idea Card (Sirf 1 crisp seedha matlab — max 18 words!)
    if (parsed.summary) {
        const intro = document.createElement('div');
        intro.className = 'smart-summary';
        intro.textContent = shortLine(parsed.summary, 18);
        box.appendChild(intro);
        if (typeof attachGenieParagraph === 'function') attachGenieParagraph(intro);
    }

    // 2) Key Points (Sirf Top 3 short, easy-to-scan bullet cards!)
    if (parsed.points.length > 0) {
        const ul = document.createElement('ul');
        ul.className = 'smart-points';
        parsed.points.slice(0, 3).forEach(pt => {
            const li = document.createElement('li');
            li.textContent = shortLine(pt, 16);
            ul.appendChild(li);
            if (typeof attachGenieParagraph === 'function') attachGenieParagraph(li);
        });
        box.appendChild(ul);
    }

    // 3) Quick Tip / Yaad Rakhein Box
    if (parsed.tip) {
        const tipBox = document.createElement('div');
        tipBox.className = 'smart-tip';
        const label = document.createElement('strong');
        label.textContent = T('💡 Yaad Rakhein: ', '💡 Quick Tip: ');
        tipBox.appendChild(label);
        tipBox.appendChild(document.createTextNode(parsed.tip));
        box.appendChild(tipBox);
        if (typeof attachGenieParagraph === 'function') attachGenieParagraph(tipBox);
    }
}

function toggleSmartReadMode() {
    smartModeEnabled = !smartModeEnabled;
    localStorage.setItem('smart_read_mode', smartModeEnabled ? 'smart' : 'full');
    const lesson = getLessons(currentLevelName)[currentLessonNum - 1];
    if (lesson) renderSmartTheory(lesson);
}

// --- 3. LAST OPENED LESSON SAVE KARNA (Continue Learning ke liye) ---
function saveLastLesson(lang, level, lessonNum, title) {
    try {
        const prefix = typeof _userPrefix === 'function' ? _userPrefix() : '';
        localStorage.setItem(prefix + 'last_lesson', JSON.stringify({
            lang, level, lessonNum, title, time: Date.now()
        }));
    } catch (e) {}
}

function getLastLesson() {
    try {
        const prefix = typeof _userPrefix === 'function' ? _userPrefix() : '';
        return JSON.parse(localStorage.getItem(prefix + 'last_lesson'));
    } catch (e) {
        return null;
    }
}

// --- 4. LESSON OPEN KARNA ---
function openTheory(n) {
    if (!isUnlocked(n, getDone(currentLevelName))) {
        alert(T("Pehle pichhle lesson ke saare tasks poore karein.", "Finish all tasks of the previous lesson first."));
        return;
    }
    currentLessonNum = n;
    const l = getLessons(currentLevelName)[n - 1];
    if (!l) return;

    const set = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.innerText = text;
    };

    set('theory-title', "Lesson " + n);
    set('theory-heading', l.t);
    set('theory-level-badge', currentLang + " - " + currentLevelName);
    set('theory-code', l.c);
    set('theory-output', l.o);
    set('file-name', l.ext || "main.py");

    // Smart Teacher-Style explanation dikhao
    renderSmartTheory(l);

    // Python lessons mein "Try in Editor" button dikhao
    const tryBtn = document.getElementById('try-in-editor-btn');
    if (tryBtn) {
        tryBtn.style.display = (currentLang === 'Python') ? 'inline-block' : 'none';
    }

    // Last opened lesson save karo (Home par Continue Learning ke liye)
    saveLastLesson(currentLang, currentLevelName, n, l.t);

    renderTasks(n);
    refreshNextBtn();
    switchTab('theory-screen');
    window.scrollTo(0, 0);
}

// Example code ko seedha Practice Editor mein kholne ke liye
function tryExampleInEditor() {
    const code = document.getElementById('theory-code')?.innerText || '';
    const editor = document.getElementById('code-editor');
    if (editor && code) {
        editor.value = code;
    }
    openFreePractice();
}

function refreshNextBtn() {
    const n = currentLessonNum;
    const passed = getDone(currentLevelName).includes(n);
    const lesson = getLessons(currentLevelName)[n - 1];
    const total = lesson ? lesson.tasks.length : 0;
    const btn = document.querySelector('.btn-next');
    if (!btn) return;
    btn.disabled = !passed;
    btn.innerText = !passed
        ? T("🔒 Pehle saare tasks poore karein (", "🔒 Finish all tasks (") + tasksDone(currentLevelName, n) + " / " + total + ")"
        : lessonNextLabel(n);
}

function lessonNextLabel(n) {
    return n >= totalLessonsInLevel ? "Finish Level 🎉" : T("Agla Lesson →", "Next Lesson →");
}

function goNext() {
    const n = currentLessonNum;
    if (!getDone(currentLevelName).includes(n)) return;
    if (n < totalLessonsInLevel) openTheory(n + 1);
    else openLevel(currentLevelName);
}

function copyCode(btn) {
    const codeText = document.getElementById('theory-code').innerText;
    const done = ok => {
        btn.innerText = ok ? "Copied ✓" : T("Copy nahi hua", "Copy failed");
        setTimeout(() => btn.innerText = "Copy", 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(codeText).then(() => done(true)).catch(() => fallbackCopyCode(codeText, done));
    } else {
        fallbackCopyCode(codeText, done);
    }
}

function fallbackCopyCode(text, done) {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    area.remove();
    done(ok);
}
