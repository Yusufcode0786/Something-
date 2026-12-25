// Learning progress, task count aur lesson lock (per-account isolated)

function _userPrefix() {
    return (typeof getUserStoragePrefix === 'function') ? getUserStoragePrefix() : '';
}

function passedKey(level) { return _userPrefix() + 'passed_' + currentLang + '_' + level; }
function taskKey(level) { return _userPrefix() + 'tasks_' + currentLang + '_' + level; }

function getDone(level) {
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(passedKey(level))) || []; } catch (e) {}
    return saved.filter(n => n <= getLessons(level).length);
}

function getTaskCounts(level) {
    try { return JSON.parse(localStorage.getItem(taskKey(level))) || {}; } catch (e) { return {}; }
}

// Lesson n ke kitne tasks poore hue
function tasksDone(level, n) {
    const l = getLessons(level)[n - 1];
    if (!l) return 0;
    if (getDone(level).includes(n)) return l.tasks.length;
    return Math.min(getTaskCounts(level)[n] || 0, l.tasks.length);
}

const isUnlocked = (n, done) => n === 1 || done.includes(n - 1) || done.includes(n);

function updateHomeProgress() {
    let total = 0, done = 0;
    const levels = (typeof levelModules !== "undefined") ? Object.keys(levelModules) : ["Basic", "Intermediate", "Advanced", "Projects"];
    levels.forEach(level => {
        const n = getLessons(level).length;
        total += n;
        done += getDone(level).length;
        const el = document.getElementById('count-' + level.toLowerCase());
        if (el) el.innerText = n ? n + " Lessons" : T("Jaldi aa raha hai", "Coming soon");
    });
    const percent = total ? Math.round((done / total) * 100) : 0;
    document.getElementById('home-progress-circle').innerText = total ? percent + "%" : "—";
    document.getElementById('home-progress-text').innerText = total ? done + " / " + total + T(" Lessons Complete", " Lessons Completed") : T("Is course ke lessons jaldi aayenge", "Lessons for this course are coming soon");
    document.getElementById('home-progress-bar').style.width = percent + "%";
}

// Task number idx (0 se shuru) sahi hua. Aakhri task ho to poora lesson pass.
function markTaskDone(n, idx) {
    const level = currentLevelName;
    const l = getLessons(level)[n - 1];
    if (!l) return;
    const counts = getTaskCounts(level);
    const isNewTask = (counts[n] || 0) < idx + 1;
    if (isNewTask) {
        counts[n] = idx + 1;
        localStorage.setItem(taskKey(level), JSON.stringify(counts));
        if (typeof recordUserActivity === 'function') recordUserActivity(10);
    }
    if (idx + 1 >= l.tasks.length) {
        markPassed(n);
    } else {
        try { updateHomeProgress(); } catch (e) { console.error(e); }
        try { refreshNextBtn(); } catch (e) { console.error(e); }
    if (typeof syncProgressToFirestore === 'function') syncProgressToFirestore();
    }
}

function markPassed(n) {
    const done = getDone(currentLevelName);
    if (!done.includes(n)) {
        done.push(n);
        localStorage.setItem(passedKey(currentLevelName), JSON.stringify(done));
        if (typeof recordUserActivity === 'function') recordUserActivity(50);
    }
    try { updateHomeProgress(); } catch (e) { console.error(e); }
    try { refreshNextBtn(); } catch (e) { console.error(e); }
    if (typeof syncProgressToFirestore === 'function') syncProgressToFirestore();
}
