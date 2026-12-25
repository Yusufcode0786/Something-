// =============================================================
// editor.js — Practice Editor & Inline Lesson Tasks
// =============================================================
// - Python tasks: Live isolated execution via Pyodide Web Worker
// - Other 9 courses: Honest "Code Practice Check" mode

function openFreePractice() {
    switchTab('practice-screen');
}

function practiceLesson() {
    const box = document.getElementById('task-list');
    if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const normOut = s => s.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x !== '').join('\n').toLowerCase();

// Isolated Python runner wrapper (calls terminal.js Web Worker / fallback)
async function execPython(code, inputs, onStatus) {
    return await execPythonIsolated(code, inputs || [], onStatus);
}

// Non-Python courses ke liye Code Practice Check
function checkNonPythonTask(task, code) {
    const text = (code || '').trim();
    const hint = '\n💡 ' + T(task.hint[0], task.hint[1]);
    if (!text) {
        return { ok: false, message: '❌ ' + T('Pehle apna code ya jawab likhein.', 'Write your code or answer first.') + hint };
    }
    for (const [re, hi, en] of task.need || []) {
        if (!new RegExp(re, 'i').test(text)) {
            return { ok: false, message: '❌ ' + T(hi, en) + hint };
        }
    }
    if (task.answer && !text.toLowerCase().includes(String(task.answer).toLowerCase())) {
        return { ok: false, message: '❌ ' + T('Jawab mein "' + task.answer + '" hona chahiye.', 'Your answer should include "' + task.answer + '".') + hint };
    }
    return { ok: true };
}

async function checkTask(task, code, onStatus) {
    if (task.mode === 'check') {
        return checkNonPythonTask(task, code);
    }

    for (const [re, hi, en] of task.need || []) {
        if (!new RegExp(re, 'i').test(code)) return { ok: false, message: '❌ ' + T(hi, en) };
    }
    const shown = s => s === '' ? T('(kuch nahi)', '(nothing)') : s;
    const hint = '\n💡 ' + T(task.hint[0], task.hint[1]);
    const lineCount = s => s.split('\n').filter(x => x.trim() !== '').length;

    if (task.free) {
        const runs = task.echo ? task.tests : [task.tests[0] || { in: [] }];
        for (const t of runs) {
            const res = await execPython(code, t.in, onStatus);
            if (res.err) return { ok: false, message: '❌ ' + T('Code mein error aaya:', 'Your code has an error:') + '\n' + res.err + hint };
            const out = res.out;
            const need = task.minLines || 1;
            if (lineCount(out) < need) {
                return { ok: false, message: '❌ ' + (need > 1
                    ? T('Kam se kam ' + need + ' line print honi chahiye. Abhi ' + lineCount(out) + ' hui.', 'At least ' + need + ' lines should be printed. Only ' + lineCount(out) + ' so far.')
                    : T('Kuch print nahi hua. print() ka use karein.', 'Nothing was printed. Use print().')) + hint };
            }
            for (const w of task.contains || []) {
                if (!out.toLowerCase().includes(String(w).toLowerCase())) return { ok: false, message: '❌ ' + T('Output mein "' + w + '" aana chahiye.', 'The output should contain "' + w + '".') + hint };
            }
            if (task.echo) {
                for (const v of t.in) {
                    if (!out.toLowerCase().includes(String(v).trim().toLowerCase())) return { ok: false, message: '❌ ' + T('Aapne "' + v + '" input diya, wo output mein dikhna chahiye.', 'You gave "' + v + '" as input; it should appear in the output.') + hint };
                }
            }
        }
        return { ok: true };
    }

    for (const t of task.tests) {
        const res = await execPython(code, t.in, onStatus);
        const anyText = t.out === '*';
        const bad = res.err || (anyText ? lineCount(res.out) === 0 : normOut(res.out) !== normOut(t.out));
        if (bad) {
            return {
                ok: false,
                message: '❌ ' + T('Abhi sahi nahi hai.', 'Not correct yet.') + '\n' +
                    (t.in.length ? 'Input: ' + t.in.join(', ') + '\n' : '') +
                    T('Chahiye:\n', 'Expected:\n') + (anyText ? T('(koi bhi message)', '(any message)') : shown(t.out)) + '\n' +
                    T('Aapka output:\n', 'Your output:\n') + shown(res.out.trim()) +
                    (res.err ? '\nError: ' + res.err : '') + hint
            };
        }
    }
    return { ok: true };
}

const taskDrafts = {};
const draftKey = (n, i) => currentLang + '|' + currentLevelName + '|' + n + '|' + i;
const mk = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
};

function renderTasks(n, opts) {
    opts = opts || {};
    const box = document.getElementById('task-list');
    if (!box) return;
    box.innerHTML = '';
    const lesson = getLessons(currentLevelName)[n - 1];
    if (!lesson) return;
    const total = lesson.tasks.length;
    const done = tasksDone(currentLevelName, n);
    const cards = lesson.tasks.map((task, i) => {
        const card = buildTaskCard(n, task, i, total, i < done, i > done);
        box.appendChild(card);
        return card;
    });
    let finish = null;
    if (done >= total) {
        finish = mk('div', 'task-finish');
        finish.appendChild(mk('div', 'task-finish-text', T('🎉 Saare tasks poore! Agla lesson khul gaya.', '🎉 All tasks done! The next lesson is unlocked.')));
        const b = mk('button', 'task-next', lessonNextLabel(n));
        b.onclick = goNext;
        finish.appendChild(b);
        box.appendChild(finish);
    }
    if (opts.passed !== undefined && cards[opts.passed]) {
        const taskObj = lesson.tasks[opts.passed];
        const r = cards[opts.passed].querySelector('.task-result');
        if (r) {
            r.style.display = 'block';
            r.className = 'task-result ok';
            r.textContent = (taskObj && taskObj.mode === 'check')
                ? '✅ ' + T('Practice Check Pass! Task ' + (opts.passed + 1) + ' poora.', 'Practice Check Passed! Task ' + (opts.passed + 1) + ' done.')
                : '🎉 ' + T('Code Sahi Chala! Task ' + (opts.passed + 1) + ' poora.', 'Code Executed & Passed! Task ' + (opts.passed + 1) + ' done.');
        }
    }
    const target = opts.passed === undefined ? null : (finish || cards[opts.passed + 1]);
    if (target) setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

function buildTaskCard(n, task, i, total, isDone, isLocked) {
    const isCheckOnly = task.mode === 'check';
    const card = mk('div', 'task-card' + (isDone ? ' done' : '') + (isLocked ? ' locked' : ''));

    // Header row with honest verification mode badge
    const headRow = mk('div', 'task-head-row');
    headRow.appendChild(mk('div', 'task-head', (isDone ? '✅ ' : isLocked ? '🔒 ' : '🎯 ') + 'Task ' + (i + 1) + ' / ' + total));
    const modePill = mk(
        'span',
        'task-mode-badge ' + (isCheckOnly ? 'mode-check' : 'mode-live'),
        isCheckOnly ? T('📝 Code Practice Check', '📝 Code Practice Check') : T('⚡ Live Python Run', '⚡ Live Python Run')
    );
    headRow.appendChild(modePill);
    card.appendChild(headRow);

    if (isLocked) {
        card.appendChild(mk('div', 'task-text', T('Pehle upar wala task poora karein.', 'Finish the task above first.')));
        return card;
    }
    card.appendChild(mk('div', 'task-text', T(task.task[0], task.task[1])));

    const key = draftKey(n, i);
    const ta = mk('textarea', 'task-code');
    ta.spellcheck = false;
    ta.rows = isCheckOnly ? 4 : 6;
    ta.placeholder = isCheckOnly
        ? T('// Yahan apna code ya command likhein...', '// Write your code or command here...')
        : T('# Yahan apna code likhein...', '# Write your code here...');
    ta.value = (key in taskDrafts) ? taskDrafts[key] : '';
    ta.addEventListener('input', () => { taskDrafts[key] = ta.value; });
    card.appendChild(ta);

    let inp = null;
    if (!isCheckOnly && (task.tests || []).some(t => t.in.length)) {
        inp = mk('textarea', 'task-input');
        inp.rows = 2;
        inp.placeholder = T('Input (Run ke liye): har line mein ek value', 'Input (for Run): one value per line');
        card.appendChild(inp);
    }

    const btns = mk('div', 'task-btns');
    if (!isCheckOnly) {
        const run = mk('button', 'task-run', '▶ Run');
        btns.appendChild(run);
        const out = mk('pre', 'task-out');
        out.style.display = 'none';
        run.onclick = async () => {
            out.style.display = 'block';
            run.disabled = true;
            out.textContent = 'Running...';
            const r = await execPython(
                ta.value,
                inp && inp.value !== '' ? inp.value.split('\n') : [],
                (msg) => { out.textContent = msg; }
            );
            run.disabled = false;
            out.textContent = (r.out + (r.err ? (r.out && !r.out.endsWith('\n') ? '\n' : '') + 'Error: ' + r.err : '')) || T('(koi output nahi)', '(no output)');
        };
        card._outEl = out;
    }

    const chk = mk('button', 'task-check', isCheckOnly ? T('📝 Check Practice', '📝 Check Practice') : '✅ Check');
    btns.appendChild(chk);
    card.appendChild(btns);

    if (card._outEl) card.appendChild(card._outEl);
    const res = mk('div', 'task-result');
    res.style.display = 'none';
    card.appendChild(res);

    chk.onclick = async () => {
        res.style.display = 'block';
        res.className = 'task-result';
        chk.disabled = true;
        res.textContent = T('Check ho raha hai...', 'Checking...');
        const r = await checkTask(task, ta.value, (msg) => { res.textContent = msg; });
        chk.disabled = false;
        if (!r.ok) { res.textContent = r.message; res.classList.add('bad'); if (typeof genieHelpOnTaskError === 'function') genieHelpOnTaskError(r.message); return; }
        markTaskDone(n, i);
        renderTasks(n, { passed: i });
    };
    return card;
}
