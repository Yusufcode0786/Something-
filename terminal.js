// =============================================================
// terminal.js — Lazy-Loaded & Isolated Python Engine (Pyodide)
// =============================================================
// 1. Startup par Pyodide load NAHI hota (fast website loading).
// 2. Pehli baar 'Run Code' ya Python 'Check' dabane par load hota hai.
// 3. HTTP/HTTPS par Web Worker mein chalta hai (DOM/localStorage safe).
// 4. Local file:// (jaise TrebEdit) mein safe fallback use hota hai.

const PY_TIMEOUT_MS = 6000; // 6 second timeout (infinite loop protection)

let pyWorker = null;
let pyWorkerReqId = 0;
let useWorkerMode = (typeof Worker !== 'undefined' && location.protocol !== 'file:');

// Fallback state (sirf file:// mode ke liye)
let pyodide = null;
let harnessReady = false;
let isPyodideLoading = false;

// --- A. WORKER MODE (Recommended & Secure) ---
function createPyWorker() {
    if (pyWorker) return pyWorker;
    pyWorker = new Worker('pyodide-worker.js');
    return pyWorker;
}

function resetPyWorker() {
    if (pyWorker) {
        pyWorker.terminate();
        pyWorker = null;
    }
}

function runInWorker(code, inputs, onStatus) {
    return new Promise((resolve) => {
        let worker;
        try {
            worker = createPyWorker();
        } catch (err) {
            // Agar browser Worker block kare to fallback use karo
            useWorkerMode = false;
            runInFallback(code, inputs, onStatus).then(resolve);
            return;
        }

        const reqId = ++pyWorkerReqId;
        let finished = false;

        // Hard timeout: agar infinite loop ho to worker band karke naya start karo
        const timer = setTimeout(() => {
            if (finished) return;
            finished = true;
            resetPyWorker();
            resolve({
                out: '',
                err: T('TimeoutError: Code 6 second se zyada chala (infinite loop check karein).', 'TimeoutError: Code took more than 6 seconds (check for infinite loops).')
            });
        }, PY_TIMEOUT_MS + 15000); // first download ke liye extra time, running ke liye fast

        function onMessage(e) {
            const data = e.data || {};
            if (data.type === 'status' && data.message === 'downloading') {
                if (typeof onStatus === 'function') {
                    onStatus(T('⏳ Python engine pehli baar load ho raha hai (5-10 sec)...', '⏳ Loading Python engine for the first time (5-10 sec)...'));
                }
                return;
            }
            if (data.type === 'result' && data.id === reqId) {
                finished = true;
                clearTimeout(timer);
                worker.removeEventListener('message', onMessage);
                worker.removeEventListener('error', onError);
                resolve(data.result);
            }
        }

        function onError(err) {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            resetPyWorker();
            useWorkerMode = false;
            runInFallback(code, inputs, onStatus).then(resolve);
        }

        worker.addEventListener('message', onMessage);
        worker.addEventListener('error', onError);
        worker.postMessage({ id: reqId, code: code, inputs: inputs || [] });
    });
}

// --- B. FALLBACK MODE (Local file:// / TrebEdit preview) ---
function loadPyodideScript() {
    return new Promise((resolve, reject) => {
        if (typeof loadPyodide !== 'undefined') { resolve(); return; }
        const script = document.createElement('script');
        script.src = "https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Pyodide script load failed."));
        document.head.appendChild(script);
    });
}

async function ensureFallbackPyodide(onStatus) {
    if (pyodide) return pyodide;
    if (isPyodideLoading) {
        while (isPyodideLoading) {
            await new Promise(r => setTimeout(r, 150));
        }
        return pyodide;
    }
    isPyodideLoading = true;
    if (typeof onStatus === 'function') {
        onStatus(T('⏳ Python engine load ho raha hai...', '⏳ Loading Python engine...'));
    }
    try {
        await loadPyodideScript();
        pyodide = await loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.25.0/full/" });
    } finally {
        isPyodideLoading = false;
    }
    return pyodide;
}

const PY_HARNESS = [
    "import sys, io, builtins, json",
    "MAX_OUTPUT_CHARS = 25000",
    "def __run(code, inp):",
    "    out = io.StringIO()",
    "    items = iter(json.loads(inp))",
    "    def fake_input(prompt=''):",
    "        try:",
    "            return next(items)",
    "        except StopIteration:",
    "            raise EOFError('input() ke liye jawab nahi mila')",
    "    steps = [0]",
    "    def tracer(frame, event, arg):",
    "        steps[0] += 1",
    "        if steps[0] > 400000:",
    "            raise TimeoutError('Code bahut der se chal raha hai (infinite loop?)')",
    "        return tracer",
    "    old_out, old_in = sys.stdout, builtins.input",
    "    sys.stdout = out",
    "    builtins.input = fake_input",
    "    err = None",
    "    try:",
    "        sys.settrace(tracer)",
    "        exec(compile(code, '<student>', 'exec'), {'__name__': '__main__'})",
    "    except BaseException as e:",
    "        err = type(e).__name__ + ': ' + str(e)",
    "    finally:",
    "        sys.settrace(None)",
    "        sys.stdout, builtins.input = old_out, old_in",
    "    text = out.getvalue()",
    "    if len(text) > MAX_OUTPUT_CHARS:",
    "        text = text[:MAX_OUTPUT_CHARS] + '\\n... (Output limit reached)'",
    "    return json.dumps({'out': text, 'err': err})"
].join('\n');

async function runInFallback(code, inputs, onStatus) {
    try {
        const py = await ensureFallbackPyodide(onStatus);
        if (!harnessReady) {
            await py.runPythonAsync(PY_HARNESS);
            harnessReady = true;
        }
        py.globals.set('__code', String(code || ''));
        py.globals.set('__inp', JSON.stringify(inputs || []));
        return JSON.parse(await py.runPythonAsync('__run(__code, __inp)'));
    } catch (error) {
        return { out: '', err: error && error.message ? error.message : String(error) };
    }
}

// --- C. PUBLIC FUNCTIONS (Practice Screen & Tasks dono yahi use karte hain) ---
async function execPythonIsolated(code, inputs, onStatus) {
    if (useWorkerMode) {
        return await runInWorker(code, inputs, onStatus);
    }
    return await runInFallback(code, inputs, onStatus);
}

// Practice screen par 'Run Code' button
async function runPythonCode() {
    const outputEl = document.getElementById('terminal-output');
    const runBtn = document.getElementById('run-btn');
    const code = document.getElementById('code-editor').value;
    const rawInput = document.getElementById('stdin-box').value;
    const inputs = rawInput === '' ? [] : rawInput.split('\n');

    if (runBtn) runBtn.disabled = true;
    outputEl.innerText = T('Running...', 'Running...');

    const res = await execPythonIsolated(code, inputs, (statusMsg) => {
        outputEl.innerText = statusMsg;
    });

    if (runBtn) runBtn.disabled = false;
    const finalOut = res.out + (res.err ? (res.out && !res.out.endsWith('\n') ? '\n' : '') + 'Error: ' + res.err : '');
    outputEl.innerText = finalOut || T('Code successfully chal gaya (Koi output nahi).', 'Code executed successfully (No output).');
}
