// Theme (night mode) and language (Hinglish / English)

let uiLang = localStorage.getItem('ui_lang') || 'hi';
const T = (hi, en) => uiLang === 'en' ? en : hi;

function setTheme(dark) {
    document.body.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
}

function setLanguage(lang) {
    uiLang = lang;
    localStorage.setItem('ui_lang', lang);
    applyLanguage();
}

function applyLanguage() {
    const q = sel => document.querySelector(sel);
    const text = (sel, hi, en) => { const el = q(sel); if (el) el.innerText = T(hi, en); };
    document.documentElement.lang = T('hi', 'en');
    const langSel = q('#lang-select');
    if (langSel) langSel.value = uiLang;

    text('.header h1', 'Namaste! 👋', 'Hello! 👋');
    text('#current-language', "Chalo " + currentLang + " seekhte hain!", "Let's learn " + currentLang + "!");
    text('#theory-screen .theory-box h3', '💡 Kya hai ye?', '💡 What is this?');
    text('#extra-box h3:last-of-type', '🎯 Tasks (saare sahi karne par hi agla lesson khulega):', '🎯 Tasks (finish all to unlock the next lesson):');
    text('#questions-screen .top-bar h2', '🤖 AI Sawaal Poochho', '🤖 Ask AI');
    text('.api-setup p', 'AI se baat karne ke liye apna free Google Gemini API Key daalein. Key sirf aapke device (localStorage) mein save hoti hai.', 'Enter your free Google Gemini API key to chat with AI. Your key stays only on your device (localStorage).');
    text('#chat-container .message', 'Namaste! Main aapka AI Coding Guru hoon. Bataiye, kya jaanna hai?', 'Hello! I am your AI Coding Guru. What would you like to know?');
    const uq = q('#user-question');
    if (uq) uq.placeholder = T('Apna sawaal likhein...', 'Type your question...');

    const editor = q('#code-editor');
    const samples = ['# Yahan apna Python code likhein\nprint("Namaste Duniya!")', '# Write your Python code here\nprint("Hello World!")'];
    if (editor && (editor.value === editor.defaultValue || samples.includes(editor.value))) {
        editor.value = samples[T(0, 1)];
    }

    document.getElementById('lesson-list-container').innerHTML = '';
    updateHomeProgress();

    if (typeof updateTopBarAccountBadge === 'function') updateTopBarAccountBadge();
    if (typeof renderAccountScreen === 'function') renderAccountScreen();

    const theoryScreen = document.getElementById('theory-screen');
    if (theoryScreen && theoryScreen.style.display === 'block') {
        openTheory(currentLessonNum);
    }
}
