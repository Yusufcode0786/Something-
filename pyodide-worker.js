// =============================================================
// pyodide-worker.js
// Ye file student ka Python code ek alag (isolated) Web Worker
// mein chalati hai, taaki main page, localStorage aur login data
// bilkul safe rahe aur infinite loop se browser hang na ho.
// =============================================================

let pyodide = null;
let harnessReady = false;

const PYODIDE_BASE = "https://cdn.jsdelivr.net/pyodide/v0.25.0/full/";

// Safe Python runner (output limit + infinite loop protection)
const WORKER_PY_HARNESS = [
    "import sys, io, builtins, json",
    "MAX_OUTPUT_CHARS = 25000",
    "def __run(code, inp):",
    "    out = io.StringIO()",
    "    items = iter(json.loads(inp))",
    "    def fake_input(prompt=''):",
    "        try:",
    "            return next(items)",
    "        except StopIteration:",
    "            raise EOFError('input() ke liye value nahi mili')",
    "    steps = [0]",
    "    def tracer(frame, event, arg):",
    "        steps[0] += 1",
    "        if steps[0] > 400000:",
    "            raise TimeoutError('Code bahut der tak chal raha hai (infinite loop?)')",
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

async function ensureWorkerPyodide() {
    if (!pyodide) {
        self.postMessage({ type: 'status', message: 'downloading' });
        importScripts(PYODIDE_BASE + "pyodide.js");
        pyodide = await loadPyodide({ indexURL: PYODIDE_BASE });
    }
    if (!harnessReady) {
        await pyodide.runPythonAsync(WORKER_PY_HARNESS);
        harnessReady = true;
    }
}

self.onmessage = async function (event) {
    const { id, code, inputs } = event.data || {};
    try {
        await ensureWorkerPyodide();
        pyodide.globals.set('__code', String(code || ''));
        pyodide.globals.set('__inp', JSON.stringify(inputs || []));
        const raw = await pyodide.runPythonAsync('__run(__code, __inp)');
        self.postMessage({ type: 'result', id, result: JSON.parse(raw) });
    } catch (error) {
        self.postMessage({
            type: 'result',
            id,
            result: { out: '', err: error && error.message ? error.message : String(error) }
        });
    }
};
