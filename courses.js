// Course selection and safe lesson list rendering (XSS-safe DOM building)

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getLessons(level) {
    const d = (typeof LESSON_DATA !== "undefined") ? LESSON_DATA[currentLang + "/" + level] : null;
    if (!d) return [];
    const src = (uiLang === "en" ? d.en : d.hi) || [];
    const toTasks = c => Array.isArray(c) ? c : (c && c.tasks) ? c.tasks : (c ? [c] : []);
    return src
        .map((l, i) => {
            const tasks = toTasks(d.ch && d.ch[i]).map(t => ({ ...t }));
            const r = d.relax && d.relax[i + 1];
            if (r && tasks.length) tasks[0] = { ...tasks[0], ...r };
            return { ...l, module: d.module, ext: d.ext || "main.py", tasks };
        })
        .filter(l => l.tasks.length);
}

function openLevel(levelName) {
    currentLevelName = levelName;
    document.getElementById('lesson-screen-title').innerText = currentLang + " - " + levelName;
    const lessons = getLessons(levelName);
    const done = getDone(levelName);
    totalLessonsInLevel = lessons.length;
    const box = document.getElementById('lesson-list-container');
    box.innerHTML = '';

    if (!lessons.length) {
        const card = document.createElement('div');
        card.className = 'theory-box';
        card.style.margin = '0';

        const h3 = document.createElement('h3');
        h3.textContent = '🚧 ' + T("Jaldi aa raha hai", "Coming soon");
        card.appendChild(h3);

        const p1 = document.createElement('p');
        p1.textContent = T("Is level ke lessons abhi ban rahe hain.", "Lessons for this level are being prepared.");
        card.appendChild(p1);

        const mods = ((typeof roadmap !== "undefined" && roadmap[currentLang]) || [])
            .slice(...((typeof levelModules !== "undefined" && levelModules[levelName]) || [0, 0]));
        if (mods.length) {
            const p2 = document.createElement('p');
            mods.forEach((m, idx) => {
                if (idx > 0) p2.appendChild(document.createElement('br'));
                p2.appendChild(document.createTextNode("• " + m[0] + " (" + m[1] + ")"));
            });
            card.appendChild(p2);
        }
        box.appendChild(card);
    } else {
        lessons.forEach((l, i) => {
            const n = i + 1;
            const unlocked = isUnlocked(n, done);
            const isCompleted = done.includes(n);

            const item = document.createElement('div');
            item.className = 'lesson-item' + (unlocked ? '' : ' locked');
            item.addEventListener('click', () => openTheory(n));

            const numEl = document.createElement('div');
            numEl.className = 'lesson-num';
            numEl.textContent = String(n);

            const info = document.createElement('div');
            info.className = 'lesson-info';
            info.style.flex = '1';

            const h4 = document.createElement('h4');
            h4.textContent = l.t;

            const p = document.createElement('p');
            if (isCompleted) {
                p.textContent = T('Poora ho gaya', 'Completed');
            } else if (!unlocked) {
                p.textContent = T('🔒 Pehle pichhle lesson ke saare tasks poore karein', '🔒 Finish all tasks of the previous lesson first');
            } else {
                const td = tasksDone(levelName, n);
                p.textContent = td
                    ? T('Tasks: ', 'Tasks: ') + td + ' / ' + l.tasks.length
                    : T('Padhne ke liye dabayein', 'Tap to read');
            }

            info.appendChild(h4);
            info.appendChild(p);
            item.appendChild(numEl);
            item.appendChild(info);

            if (isCompleted) {
                const badge = document.createElement('span');
                badge.textContent = '✅';
                item.appendChild(badge);
            }
            box.appendChild(item);
        });
    }

    switchTab('lesson-screen');
    window.scrollTo(0, 0);
}

function selectCourse(lang) {
    currentLang = lang;
    const appTitle = document.getElementById('app-title');
    const currLang = document.getElementById('current-language');
    if (appTitle) appTitle.innerText = lang === 'Python' ? 'Yusufcode Academy' : lang + " Course";
    if (currLang) currLang.innerText = T("Chalo " + lang + " seekhte hain!", "Let's learn " + lang + "!");

    const links = document.querySelectorAll('.sidebar a');
    links.forEach(link => link.classList.remove('active'));
    const selectedLink = document.getElementById('link-' + lang);
    if (selectedLink) selectedLink.classList.add('active');

    currentLevelName = "Basic";
    document.getElementById('lesson-list-container').innerHTML = '';
    switchTab('home-screen');
    updateHomeProgress();
    toggleMenu();
}
