// =============================================================
// search.js — Course Search & Continue Learning Card
// =============================================================
// Bilkul aasaan aur saaf code:
// 1. Home screen par "Continue Learning" card dikhata hai.
// 2. Saare 10 courses aur 1,850 lessons mein turant search karta hai.

// --- 1. CONTINUE LEARNING CARD ---
function renderContinueCard() {
    const card = document.getElementById('continue-learning-card');
    if (!card) return;
    const last = (typeof getLastLesson === 'function') ? getLastLesson() : null;
    if (!last || !last.lang || !last.level || !last.lessonNum) {
        card.style.display = 'none';
        return;
    }
    card.style.display = 'flex';
    const meta = document.getElementById('continue-lesson-meta');
    const title = document.getElementById('continue-lesson-title');
    if (meta) meta.textContent = `${last.lang} • ${last.level} • Lesson ${last.lessonNum}`;
    if (title) title.textContent = last.title || ('Lesson ' + last.lessonNum);
}

function continueLastLesson() {
    const last = (typeof getLastLesson === 'function') ? getLastLesson() : null;
    if (!last) return;
    currentLang = last.lang;
    currentLevelName = last.level;

    // Sidebar active highlight update karo
    document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
    const link = document.getElementById('link-' + currentLang);
    if (link) link.classList.add('active');

    const appTitle = document.getElementById('app-title');
    if (appTitle) appTitle.innerText = currentLang === 'Python' ? 'Yusufcode Academy' : currentLang + ' Course';

    const lessons = getLessons(currentLevelName);
    totalLessonsInLevel = lessons.length;
    openTheory(last.lessonNum);
}

// --- 2. INSTANT SEARCH ACROSS ALL 1,850 LESSONS ---
function runLessonSearch(query) {
    const resultsBox = document.getElementById('home-search-results');
    if (!resultsBox) return;

    const q = String(query || '').trim().toLowerCase();
    if (q.length < 2) {
        resultsBox.style.display = 'none';
        resultsBox.innerHTML = '';
        return;
    }

    const matches = [];
    const maxResults = 15;

    if (typeof LESSON_DATA !== 'undefined') {
        for (const key of Object.keys(LESSON_DATA)) {
            const [lang, level] = key.split('/');
            const entry = LESSON_DATA[key];
            const list = (uiLang === 'en' ? entry.en : entry.hi) || [];

            for (let i = 0; i < list.length; i++) {
                const lesson = list[i];
                const title = (lesson.t || '').toLowerCase();
                const body = (lesson.e || '').toLowerCase();
                if (title.includes(q) || body.includes(q) || lang.toLowerCase().includes(q)) {
                    matches.push({ lang, level, num: i + 1, title: lesson.t });
                    if (matches.length >= maxResults) break;
                }
            }
            if (matches.length >= maxResults) break;
        }
    }

    resultsBox.innerHTML = '';
    resultsBox.style.display = 'block';

    if (matches.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'search-empty';
        empty.textContent = T('Koi lesson nahi mila. Dusra keyword try karein.', 'No matching lessons found. Try another keyword.');
        resultsBox.appendChild(empty);
        return;
    }

    matches.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-result-item';
        btn.onclick = () => openSearchResult(item.lang, item.level, item.num);

        const titleEl = document.createElement('strong');
        titleEl.textContent = item.title;

        const metaEl = document.createElement('span');
        metaEl.textContent = `${item.lang} • ${item.level} • Lesson ${item.num}`;

        btn.appendChild(titleEl);
        btn.appendChild(metaEl);
        resultsBox.appendChild(btn);
    });
}

function openSearchResult(lang, level, lessonNum) {
    // Search box clear karo
    const input = document.getElementById('home-search-input');
    const resultsBox = document.getElementById('home-search-results');
    if (input) input.value = '';
    if (resultsBox) { resultsBox.style.display = 'none'; resultsBox.innerHTML = ''; }

    currentLang = lang;
    currentLevelName = level;
    const lessons = getLessons(level);
    totalLessonsInLevel = lessons.length;

    // Agar lesson locked hai to level list khol do, warna seedha lesson kholo
    if (isUnlocked(lessonNum, getDone(level))) {
        openTheory(lessonNum);
    } else {
        openLevel(level);
    }
}
