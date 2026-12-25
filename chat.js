// =============================================================
// chat.js — To-The-Point AI Coding Guru (Gemini API)
// =============================================================
// Note: User ki personal API key sirf unke browser (localStorage)
// mein rehti hai. Public launch par backend proxy use karein.

function saveApiKey() {
    const key = document.getElementById('gemini-api-key').value.trim();
    if (key.length > 10) {
        localStorage.setItem('gemini_api_key', key);
        const gk = document.getElementById('genie-cfg-gemini-key');
        if (gk) gk.value = key;
        checkApiKey();
    } else {
        alert(T("Kripya sahi API Key daalein.", "Please enter a valid API key."));
    }
}

function checkApiKey() {
    const key = localStorage.getItem('gemini_api_key');
    const setupBox = document.getElementById('api-setup-box');
    const inputArea = document.getElementById('chat-input-area');
    if (!setupBox || !inputArea) return;
    if (key) {
        setupBox.style.display = 'none';
        inputArea.style.display = 'flex';
    } else {
        setupBox.style.display = 'block';
        inputArea.style.display = 'none';
    }
}

function handleKeyPress(e) {
    if (e.key === 'Enter') { askAI(); }
}

let chatTimeoutMs = 30000;
let asking = false;
const CHAT_MODELS = ['gemini-2.5-flash', 'gemini-flash-latest'];

async function callGemini(model, apiKey, prompt) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), chatTimeoutMs);
    try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
            signal: ctrl.signal
        });
        const data = await r.json().catch(() => ({}));
        return { status: r.status, data };
    } finally { clearTimeout(timer); }
}

async function askAI() {
    if (asking) return;
    const inputField = document.getElementById('user-question');
    const question = inputField.value.trim();
    if (!question) return;
    const apiKey = localStorage.getItem('gemini_api_key');
    if (!apiKey) { alert(T("Pehle API key save karein.", "Save your API key first.")); return; }

    asking = true;
    addMessageToChat('user', question);
    inputField.value = '';
    const loading = addMessageToChat('ai', T('Soch raha hoon... ⏳', 'Thinking... ⏳'));

    // Teacher-style To-The-Point Prompt (No boring long paragraphs!)
    const prompt = [
        `You are a friendly human coding teacher explaining ${currentLang} to a beginner student.`,
        `Reply in ${T('simple, casual Roman Hinglish', 'simple, clear English')} (plain text, no markdown stars).`,
        `Rules: Be strictly TO-THE-POINT, never write long textbook paragraphs.`,
        `Format your reply like this:`,
        `1) Seedha Matlab (1-2 short lines)`,
        `2) Simple Example (short code or real-life example)`,
        `3) Quick Tip (1 short line to remember)`,
        `Student question: ${question}`
    ].join('\n');

    let reply = '', err = '';

    for (let i = 0; i < CHAT_MODELS.length && !reply; i++) {
        if (i > 0) loading.textContent = T('Thoda aur samay lag raha hai... ⏳', 'Taking a bit longer... ⏳');
        try {
            const { status, data } = await callGemini(CHAT_MODELS[i], apiKey, prompt);
            const parts = data.candidates?.[0]?.content?.parts;
            if (parts) { reply = parts.map(p => p.text || '').join(''); break; }
            const msg = data.error?.message || '';
            if (data.promptFeedback?.blockReason) { err = T('Is sawaal ka jawab nahi diya ja sakta.', 'This question cannot be answered.'); break; }
            if (status === 403 || /api key/i.test(msg)) { err = T('API key galat lag rahi hai. 🔑 dabakar nayi key daalein.', 'The API key looks invalid. Tap 🔑 and enter a new key.'); break; }
            if (status === 429) { err = T('Free limit khatam ho gayi hai. Thodi der baad try karein.', 'Free limit reached. Try again later.'); break; }
            err = msg || ('Error ' + status);
        } catch (e) {
            err = e.name === 'AbortError'
                ? T('AI ne time par jawab nahi diya. Dubara try karein.', 'The AI did not answer in time. Try again.')
                : T('Network error: internet check karein.', 'Network error: check your internet.');
        }
    }
    loading.textContent = reply || ('⚠️ ' + err);
    asking = false;
}

function addMessageToChat(sender, text) {
    const chatBox = document.getElementById('chat-container');
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${sender}`;
    msgDiv.textContent = text;
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
    return msgDiv;
}

function removeApiKey() {
    localStorage.removeItem('gemini_api_key');
    document.getElementById('gemini-api-key').value = '';
    const gk = document.getElementById('genie-cfg-gemini-key');
    if (gk) gk.value = '';
    checkApiKey();
}
