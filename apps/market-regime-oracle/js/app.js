(function(){
var M = {
"src/app": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.App = App;
// Market Regime Oracle - research terminal (React + TypeScript; Plotly for charts).
const react_1 = __importDefault(require("react"));
const data_1 = require("./data");
const overview_1 = require("./views/overview");
const regimes_1 = require("./views/regimes");
const replay_1 = require("./views/replay");
const portfolio_1 = require("./views/portfolio");
const experiments_1 = require("./views/experiments");
const mathlab_1 = require("./views/mathlab");
const datatab_1 = require("./views/datatab");
const TABS = [
    ["overview", "Overview", overview_1.Overview], ["regimes", "Regimes", regimes_1.Regimes], ["replay", "Replay", replay_1.Replay], ["portfolio", "Portfolio", portfolio_1.Portfolio],
    ["experiments", "Experiments", experiments_1.Experiments], ["math", "Math lab", mathlab_1.MathLab], ["data", "Data", datatab_1.DataTab],
];
const tabFromHash = () => {
    const m = /tab=([a-z]+)/.exec(location.hash);
    return m && TABS.some(([id]) => id === m[1]) ? m[1] : "overview";
};
/** Catches a render error in one tab so the rest of the terminal keeps working. */
class Boundary extends react_1.default.Component {
    constructor() {
        super(...arguments);
        this.state = { error: null };
    }
    static getDerivedStateFromError(e) { return { error: e.message }; }
    render() { return this.state.error ? react_1.default.createElement("p", { className: "loading" },
        "This tab could not be drawn (",
        this.state.error,
        ").") : this.props.children; }
}
function App({ base }) {
    const [state, setState] = react_1.default.useState({ B: null, L: null, error: null });
    const [tab, setTab] = react_1.default.useState(tabFromHash);
    const [seen, setSeen] = react_1.default.useState(() => [tabFromHash()]);
    react_1.default.useEffect(() => {
        let alive = true;
        Promise.all([(0, data_1.getJSON)(`${base}data/bundle.json`, 60000), (0, data_1.loadLive)(base)])
            .then(([B, L]) => { if (alive)
            setState({ B, L, error: null }); }, (e) => { if (alive)
            setState({ B: null, L: null, error: e.message }); });
        return () => { alive = false; };
    }, [base]);
    react_1.default.useEffect(() => {
        // charts in panels that were hidden have no width until the window "resizes"
        window.dispatchEvent(new Event("resize"));
        if (history.replaceState)
            history.replaceState(null, "", `#tab=${tab}`);
    }, [tab]);
    const ctx = react_1.default.useMemo(() => (state.B ? { B: state.B, L: state.L, base } : null), [state, base]);
    if (state.error)
        return react_1.default.createElement("p", { className: "loading" },
            "Could not load the terminal data (",
            state.error,
            ").");
    if (!ctx)
        return react_1.default.createElement("p", { className: "loading" }, "Loading the terminal...");
    const { B, L } = ctx;
    const asof = L ? `Live reading at the close of ${L.as_of} (registered test to ${B.meta.as_of ?? ""})` : B.meta.as_of ? `Data to the close of ${B.meta.as_of}` : "";
    const show = (id) => { setTab(id); setSeen((s) => (s.includes(id) ? s : [...s, id])); };
    return (react_1.default.createElement(data_1.DataContext.Provider, { value: ctx },
        react_1.default.createElement("div", { className: "mro-head" },
            react_1.default.createElement("span", { className: "mro-title" }, "Market Regime Oracle"),
            react_1.default.createElement("span", { className: "mro-asof" },
                asof,
                " \u00B7 model ",
                B.meta.model_version,
                " \u00B7 pre-registered ",
                B.meta.preregistration.commit)),
        react_1.default.createElement("nav", { className: "mro-tabs", role: "tablist" }, TABS.map(([id, name]) => react_1.default.createElement("button", { key: id, role: "tab", "data-tab": id, "aria-selected": tab === id, onClick: () => show(id) }, name))),
        TABS.filter(([id]) => seen.includes(id)).map(([id, , View]) => (react_1.default.createElement("section", { key: id, className: "panel", id: `mro-${id}`, role: "tabpanel", hidden: tab !== id },
            react_1.default.createElement(Boundary, null,
                react_1.default.createElement(View, null)))))));
}

},
"src/components/ui": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.A = void 0;
exports.Plot = Plot;
exports.useTheme = useTheme;
exports.Card = Card;
exports.Table = Table;
exports.Pill = Pill;
exports.Swatch = Swatch;
exports.ProbBars = ProbBars;
exports.Select = Select;
exports.Range = Range;
exports.Loading = Loading;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const theme_1 = require("../theme");
/** A Plotly chart. traces/layout are recomputed from the current theme tokens whenever deps or the colour scheme change. */
function Plot(props) {
    const ref = react_1.default.useRef(null);
    const tick = (0, theme_1.useThemeTick)();
    react_1.default.useEffect(() => {
        const el = ref.current;
        if (!el || typeof Plotly === "undefined")
            return;
        const t = (0, theme_1.theme)();
        void Plotly.react(el, props.traces(t), props.layout ? props.layout(t) : (0, theme_1.baseLayout)(t), theme_1.CONFIG);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick, ...props.deps]);
    react_1.default.useEffect(() => {
        const el = ref.current;
        return () => { if (el && typeof Plotly !== "undefined")
            Plotly.purge(el); };
    }, []);
    return react_1.default.createElement("div", { ref: ref, className: props.className ?? "chart" });
}
/** Theme tokens for markup (swatches, bars), refreshed when the colour scheme changes. */
function useTheme() {
    const tick = (0, theme_1.useThemeTick)();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return react_1.default.useMemo(() => (0, theme_1.theme)(), [tick]);
}
function Card(props) {
    return (react_1.default.createElement("div", { className: "card", id: props.id, style: props.top ? { marginTop: 14 } : undefined },
        props.title !== undefined ? react_1.default.createElement("h3", null, props.title) : null,
        props.children));
}
function Table(props) {
    const num = props.numeric ?? [];
    const cls = (i) => (num.includes(i) ? "n" : undefined);
    return (react_1.default.createElement("div", { className: "tablewrap" },
        react_1.default.createElement("table", { className: "t" },
            react_1.default.createElement("thead", null,
                react_1.default.createElement("tr", null, props.head.map((h, i) => react_1.default.createElement("th", { key: i, className: cls(i) }, h)))),
            react_1.default.createElement("tbody", null, props.rows.map((r, j) => react_1.default.createElement("tr", { key: j }, r.map((c, i) => react_1.default.createElement("td", { key: i, className: cls(i) }, c))))))));
}
function Pill(props) {
    return react_1.default.createElement("span", { className: `pill ${props.ok === null ? "" : props.ok ? "yes" : "no"}` }, props.text);
}
function Swatch({ colour }) {
    return react_1.default.createElement("span", { className: "swatch", style: { background: colour } });
}
function ProbBars(props) {
    return (react_1.default.createElement("div", { className: "bars", style: props.style }, props.items.map((it, k) => (react_1.default.createElement("div", { className: "bar", key: k },
        react_1.default.createElement("span", null,
            react_1.default.createElement(Swatch, { colour: it.colour }),
            it.label),
        react_1.default.createElement("span", { className: "track" },
            react_1.default.createElement("span", { className: "fill", style: { display: "block", width: `${(100 * it.p).toFixed(1)}%`, background: it.colour } })),
        react_1.default.createElement("span", { className: "v" }, (0, data_1.fmtPct)(it.p, props.digits ?? 1)))))));
}
function Select(props) {
    return (react_1.default.createElement("label", null,
        props.label,
        " ",
        react_1.default.createElement("select", { value: props.value, onChange: (e) => props.onChange(e.target.value) }, props.options.map(([v, l]) => react_1.default.createElement("option", { key: v, value: v }, l))),
        props.suffix ?? null));
}
function Range(props) {
    return (react_1.default.createElement("label", null,
        props.label,
        " ",
        react_1.default.createElement("input", { type: "range", className: props.wide ? "wide" : undefined, min: props.min, max: props.max, step: props.step, value: props.value, onChange: (e) => props.onChange(Number(e.target.value)) }),
        props.show !== undefined ? react_1.default.createElement("span", { className: "kbd" }, props.show) : null));
}
function Loading(props) {
    return react_1.default.createElement("p", { className: "loading" }, props.error ? `Could not load ${props.what ?? "the data"} (${props.error}).` : `Loading ${props.what ?? "the data"}...`);
}
const A = (props) => react_1.default.createElement("a", { href: props.href }, props.children);
exports.A = A;

},
"src/data": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.REPO = exports.INPUT_NAMES = exports.argmax = exports.milli = exports.DataContext = exports.LIVE_URL = void 0;
exports.getJSON = getJSON;
exports.loadLive = loadLive;
exports.loadPart = loadPart;
exports.useCtx = useCtx;
exports.usePart = usePart;
exports.fmtPct = fmtPct;
exports.fmt = fmt;
exports.daysRel = daysRel;
exports.labVol = labVol;
exports.mainSpec = mainSpec;
exports.specLabel = specLabel;
exports.currentView = currentView;
// Data layer: types of the terminal bundle (written by regime_oracle.export.web), loaders and shared helpers.
// Probabilities in the bundle are integers in thousandths ("milli") to keep the files small.
const react_1 = __importDefault(require("react"));
// --------------------------------------------------------------------------------------------- loading
// live readings after the registered test: committed daily to the repository (fallback: the copy shipped with the page)
exports.LIVE_URL = "https://raw.githubusercontent.com/RasmusCodes/market-regime-oracle/main/results/live/live.json";
function getJSON(url, ms) {
    return Promise.race([
        fetch(url, { cache: "no-cache" }).then((r) => { if (!r.ok)
            throw new Error(String(r.status)); return r.json(); }),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms)),
    ]);
}
async function loadLive(base) {
    const ok = (d) => (d && d.schema === "regime-oracle.live/1" && d.specs ? d : null);
    const [remote, local] = await Promise.all([
        getJSON(exports.LIVE_URL, 6000).then(ok, () => null),
        getJSON(`${base}data/live.json`, 6000).then(ok, () => null),
    ]);
    if (remote && local)
        return remote.as_of >= local.as_of ? remote : local;
    return remote ?? local;
}
const partCache = new Map();
/** The larger blocks (full-sample fits for K = 2..10, portfolio paths) are separate files, fetched on first use. */
function loadPart(base, name) {
    let p = partCache.get(name);
    if (!p) {
        p = getJSON(`${base}data/bundle_${name}.json`, 60000);
        p.catch(() => partCache.delete(name));
        partCache.set(name, p);
    }
    return p;
}
exports.DataContext = react_1.default.createContext(null);
function useCtx() {
    const c = react_1.default.useContext(exports.DataContext);
    if (!c)
        throw new Error("terminal data not loaded");
    return c;
}
function usePart(name) {
    const { base } = useCtx();
    const [s, setS] = react_1.default.useState({ data: null, error: null });
    react_1.default.useEffect(() => {
        let live = true;
        loadPart(base, name).then((d) => { if (live)
            setS({ data: d, error: null }); }, (e) => { if (live)
            setS({ data: null, error: e.message }); });
        return () => { live = false; };
    }, [base, name]);
    return s;
}
// --------------------------------------------------------------------------------------------- helpers
function fmtPct(x, d = 1) {
    return x === null || x === undefined || Number.isNaN(x) ? "-" : `${(100 * x).toFixed(d)}%`;
}
function fmt(x, d = 2) {
    return x === null || x === undefined || Number.isNaN(x) ? "-" : Number(x).toFixed(d);
}
const milli = (a) => a.map((v) => v / 1000);
exports.milli = milli;
const argmax = (a) => a.indexOf(Math.max(...a));
exports.argmax = argmax;
function daysRel(d, what) {
    if (d === null || d === undefined || Number.isNaN(d))
        return "-";
    const n = Math.abs(Math.round(d));
    return d === 0 ? `on the ${what}` : `${n} trading days ${d < 0 ? "before" : "after"} the ${what}`;
}
exports.INPUT_NAMES = {
    SPY_ret: "SPY return", VIX_dlog: "VIX close", UST10Y_bp: "10-year Treasury yield", BAA10Y_bp: "Baa credit spread",
};
/** A regime name with its volatility, unless the name already carries it (duplicate names are told apart by volatility). */
function labVol(label, vol) { return /% vol/.test(label) ? label : `${label} (${fmt(vol, 0)}% vol)`; }
function mainSpec(B) {
    return B.meta.selected && B.meta.selected.CORE4 ? `CORE4-G${B.meta.selected.CORE4}` : Object.keys(B.current ?? {})[0];
}
function specLabel(B, id) {
    const [fs, k] = id.split("-G");
    const sel = B.meta.selected, bic = B.meta.bic_choice;
    const kind = sel && Number(k) === sel[fs] ? "primary" : bic && Number(k) === bic[fs] ? "BIC choice" : "";
    const name = fs === "CORE4" ? "CORE4 (SPY, VIX, 10y, credit)" : fs === "EQ1" ? "EQ1 (SPY only)" : fs;
    return `${name} · ${k} states${kind ? ` · ${kind}` : ""}`;
}
/** The reading shown as "today": the live walk-forward when available, else the registered full-sample fit. */
function currentView(B, L, sid) {
    const l = L ? L.specs[sid] : undefined;
    if (l) {
        return { live: true, as_of: l.as_of, probs: l.probabilities, stress: l.stress_probability, labels: l.labels,
            vol: l.equity_vol_ann_pct, dur: l.expected_duration_days, mask: l.stress_mask, fc: l.forecast_state_probabilities,
            missing: l.inputs_missing_on_last_day ?? [], fit: l.fit };
    }
    const st = (B.current ?? {})[sid];
    return { live: false, as_of: st.as_of, probs: st.probabilities_today, stress: st.stress_probability_today,
        labels: st.labels.map((x) => x.label), vol: st.equity_vol_ann_pct, dur: st.expected_duration_days, mask: st.stress_mask,
        fc: st.forecast_state_probabilities, missing: st.inputs_missing_on_last_day ?? [], fit: null };
}
exports.REPO = "https://github.com/RasmusCodes/market-regime-oracle";

},
"src/engine/hmm": function(require, module, exports){
"use strict";
// Market Regime Oracle - browser math engine (no dependencies).
// A line-by-line port of regime_oracle.markov and the univariate Gaussian HMM in regime_oracle.hmm
// (scaled forward pass, backward pass, smoothed and pair probabilities, Viterbi, Baum-Welch with the same MAP
// variance update, fixed-lag smoothing). web/tests/parity.test.ts checks it against values computed in Python.
Object.defineProperty(exports, "__esModule", { value: true });
exports.zeros = zeros;
exports.matrix = matrix;
exports.matmul = matmul;
exports.vecmat = vecmat;
exports.stationary = stationary;
exports.nStep = nStep;
exports.expectedDurations = expectedDurations;
exports.durationPmf = durationPmf;
exports.distributionPath = distributionPath;
exports.rng = rng;
exports.simulate = simulate;
exports.logEmissions = logEmissions;
exports.forward = forward;
exports.posterior = posterior;
exports.viterbi = viterbi;
exports.fixedLag = fixedLag;
exports.baumWelch = baumWelch;
exports.defaultInit = defaultInit;
const LOG2PI = Math.log(2 * Math.PI);
// ------------------------------------------------------------------------------------------------ helpers
function zeros(n) { return new Array(n).fill(0); }
function matrix(r, c, v = 0) { return Array.from({ length: r }, () => new Array(c).fill(v)); }
function rowSums(M) { return M.map((r) => r.reduce((a, b) => a + b, 0)); }
const sum = (v) => v.reduce((a, b) => a + b, 0);
const maxOf = (v) => v.reduce((m, x) => (x > m ? x : m), -Infinity);
function matmul(A, B) {
    const n = A.length, m = B[0].length, k = B.length;
    const C = matrix(n, m);
    for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
            let s = 0;
            for (let t = 0; t < k; t++)
                s += A[i][t] * B[t][j];
            C[i][j] = s;
        }
    return C;
}
function vecmat(v, A) {
    const m = A[0].length, out = zeros(m);
    for (let j = 0; j < m; j++) {
        let s = 0;
        for (let i = 0; i < v.length; i++)
            s += v[i] * A[i][j];
        out[j] = s;
    }
    return out;
}
// --------------------------------------------------------------------------------------------- Markov chains
/** Stationary distribution: solve (P^T - I) pi = 0 with the last equation replaced by sum(pi) = 1 (Gauss-Jordan). */
function stationary(P) {
    const K = P.length;
    const M = matrix(K, K + 1);
    for (let i = 0; i < K; i++)
        for (let j = 0; j < K; j++)
            M[i][j] = P[j][i] - (i === j ? 1 : 0);
    for (let j = 0; j < K; j++)
        M[K - 1][j] = 1;
    M[K - 1][K] = 1;
    for (let c = 0; c < K; c++) {
        let piv = c;
        for (let r = c + 1; r < K; r++)
            if (Math.abs(M[r][c]) > Math.abs(M[piv][c]))
                piv = r;
        [M[c], M[piv]] = [M[piv], M[c]];
        const d = M[c][c];
        if (Math.abs(d) < 1e-300)
            continue;
        for (let j = c; j <= K; j++)
            M[c][j] /= d;
        for (let r = 0; r < K; r++)
            if (r !== c) {
                const f = M[r][c];
                if (f)
                    for (let j = c; j <= K; j++)
                        M[r][j] -= f * M[c][j];
            }
    }
    const pi = M.map((r) => Math.max(0, r[K]));
    const s = sum(pi);
    return pi.map((x) => x / s);
}
function nStep(P, n) {
    let R = P.map((r, i) => r.map((_, j) => (i === j ? 1 : 0)));
    for (let t = 0; t < n; t++)
        R = matmul(R, P);
    return R;
}
function expectedDurations(P) { return P.map((r, i) => (r[i] < 1 ? 1 / (1 - r[i]) : Infinity)); }
function durationPmf(p, dMax) {
    const out = [];
    for (let d = 1; d <= dMax; d++)
        out.push((1 - p) * Math.pow(p, d - 1));
    return out;
}
function distributionPath(P, p0, n) {
    const out = [p0.slice()];
    let p = p0.slice();
    for (let t = 0; t < n; t++) {
        p = vecmat(p, P);
        out.push(p);
    }
    return out;
}
/** Small seeded generator (mulberry32) and Box-Muller normals: reproducible simulations in the browser. */
function rng(seed) {
    let a = seed >>> 0;
    const next = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let spare = null;
    return {
        random: next,
        normal() {
            if (spare !== null) {
                const s = spare;
                spare = null;
                return s;
            }
            let u = 0;
            while (u === 0)
                u = next();
            const v = next();
            const r = Math.sqrt(-2 * Math.log(u));
            spare = r * Math.sin(2 * Math.PI * v);
            return r * Math.cos(2 * Math.PI * v);
        },
    };
}
function simulate(model, T, seed = 1) {
    const g = rng(seed), K = model.A.length, s = new Array(T), x = new Array(T);
    const draw = (p) => { const u = g.random(); let c = 0; for (let k = 0; k < p.length; k++) {
        c += p[k];
        if (u < c)
            return k;
    } return p.length - 1; };
    s[0] = draw(model.pi);
    for (let t = 1; t < T; t++)
        s[t] = draw(model.A[s[t - 1]]);
    for (let t = 0; t < T; t++)
        x[t] = model.mu[s[t]] + Math.sqrt(model.v[s[t]]) * g.normal();
    return { x, s, K };
}
// ------------------------------------------------------------------------------------------- HMM recursions
function logEmissions(x, mu, v) {
    return x.map((xt) => mu.map((m, k) => (Number.isNaN(xt) ? 0 : -0.5 * (LOG2PI + Math.log(v[k]) + (xt - m) * (xt - m) / v[k]))));
}
/** Scaled forward pass: filtered[t] = Pr(s_t | x_1..x_t), predicted[t] = Pr(s_t | x_1..x_{t-1}),
 *  logc[t] = log p(x_t | x_1..x_{t-1}); emission rows are shifted by their maximum before exponentiating. */
function forward(logb, A, pi) {
    const T = logb.length, K = A.length;
    const filtered = matrix(T, K), predicted = matrix(T, K), logc = zeros(T);
    let p = pi.slice();
    for (let t = 0; t < T; t++) {
        const m = maxOf(logb[t]);
        let s = 0;
        for (let k = 0; k < K; k++) {
            predicted[t][k] = p[k];
            const a = p[k] * Math.exp(logb[t][k] - m);
            filtered[t][k] = a;
            s += a;
        }
        for (let k = 0; k < K; k++)
            filtered[t][k] /= s;
        logc[t] = Math.log(s) + m;
        p = vecmat(filtered[t], A);
    }
    return { filtered, predicted, logc, loglik: sum(logc) };
}
/** Backward pass with the forward scale factors; gamma = filtered * beta; xiSum = sum_t Pr(s_t = i, s_t+1 = j | x). */
function posterior(logb, A, pi) {
    const fw = forward(logb, A, pi);
    const T = logb.length, K = A.length;
    const beta = matrix(T, K, 1), xiSum = matrix(K, K), tmp = zeros(K);
    for (let t = T - 2; t >= 0; t--) {
        const m = maxOf(logb[t + 1]);
        const c = Math.exp(fw.logc[t + 1] - m);
        for (let j = 0; j < K; j++)
            tmp[j] = Math.exp(logb[t + 1][j] - m) * beta[t + 1][j] / c;
        for (let i = 0; i < K; i++) {
            let acc = 0;
            for (let j = 0; j < K; j++) {
                acc += A[i][j] * tmp[j];
                xiSum[i][j] += fw.filtered[t][i] * A[i][j] * tmp[j];
            }
            beta[t][i] = acc;
        }
    }
    const gamma = fw.filtered.map((row, t) => { const g = row.map((a, k) => a * beta[t][k]); const s = sum(g); return g.map((x) => x / s); });
    return { ...fw, beta, gamma, xiSum };
}
/** Viterbi: most probable path by dynamic programming in log space. */
function viterbi(logb, A, pi) {
    const T = logb.length, K = A.length;
    const logA = A.map((r) => r.map((a) => Math.log(a))), psi = matrix(T, K);
    let delta = pi.map((p, k) => Math.log(p) + logb[0][k]);
    for (let t = 1; t < T; t++) {
        const nd = zeros(K);
        for (let j = 0; j < K; j++) {
            let best = -Infinity, arg = 0;
            for (let i = 0; i < K; i++) {
                const v = delta[i] + logA[i][j];
                if (v > best) {
                    best = v;
                    arg = i;
                }
            }
            psi[t][j] = arg;
            nd[j] = best + logb[t][j];
        }
        delta = nd;
    }
    const path = new Array(T).fill(0);
    let best = -Infinity;
    for (let k = 0; k < K; k++)
        if (delta[k] > best) {
            best = delta[k];
            path[T - 1] = k;
        }
    for (let t = T - 1; t > 0; t--)
        path[t - 1] = psi[t][path[t]];
    return { path, logprob: best };
}
/** Pr(s_t | x_1..x_{t+L}) for every t: backward recursion started at t + L (vectorised over t as in Python). */
function fixedLag(logb, A, pi, L) {
    const fw = forward(logb, A, pi), T = logb.length, K = A.length;
    if (L <= 0)
        return fw.filtered.map((r) => r.slice());
    const mx = logb.map((r) => maxOf(r));
    const b = logb.map((r, t) => r.map((v) => Math.exp(v - mx[t])));
    const c = fw.logc.map((v, t) => Math.exp(v - mx[t]));
    const beta = matrix(T, K, 1);
    for (let l = L; l >= 1; l--) {
        for (let t = 0; t + l < T; t++) {
            const nb = beta[t].map((bv, j) => bv * b[t + l][j] / c[t + l]);
            for (let i = 0; i < K; i++) {
                let s = 0;
                for (let j = 0; j < K; j++)
                    s += A[i][j] * nb[j];
                beta[t][i] = s;
            }
        }
    }
    return fw.filtered.map((row, t) => { const g = row.map((a, k) => a * beta[t][k]); const s = sum(g); return g.map((x) => x / s); });
}
/** EM for a univariate Gaussian HMM, mirroring HiddenMarkovModel.fit with startprob_mode="fit", no transition
 *  prior and the MAP variance update v_k = (sum_t gamma_tk (x_t - mu_k)^2 + minCovar) / sum_t gamma_tk.
 *  Runs nIter E+M steps, then a final E-step; returns the parameters and the objective history. */
function baumWelch(x, init, nIter = 50, minCovar = 1e-6, onIter = null) {
    let A = init.A.map((r) => r.slice()), pi = init.pi.slice();
    const mu = init.mu.slice(), v = init.v.slice();
    const K = A.length, T = x.length, history = [];
    const logPrior = () => -0.5 * minCovar * v.reduce((s, vk) => s + 1 / vk, 0);
    for (let it = 0; it < nIter; it++) {
        const post = posterior(logEmissions(x, mu, v), A, pi);
        history.push(post.loglik + logPrior());
        const rows = rowSums(post.xiSum);
        const prevA = A;
        A = post.xiSum.map((r, i) => (rows[i] > 0 ? r.map((c) => c / rows[i]) : prevA[i]));
        const p0 = post.gamma[0].map((g) => Math.max(g, 1e-300));
        const s0 = sum(p0);
        pi = p0.map((g) => g / s0);
        for (let k = 0; k < K; k++) {
            let n = 0, sx = 0;
            for (let t = 0; t < T; t++) {
                n += post.gamma[t][k];
                sx += post.gamma[t][k] * x[t];
            }
            if (n < 1e-8)
                continue;
            mu[k] = sx / n;
            let ss = 0;
            for (let t = 0; t < T; t++) {
                const d = x[t] - mu[k];
                ss += post.gamma[t][k] * d * d;
            }
            v[k] = (ss + minCovar) / n;
        }
        if (onIter)
            onIter({ iter: it + 1, A, pi, mu, v, objective: history[history.length - 1] });
    }
    const fin = forward(logEmissions(x, mu, v), A, pi);
    history.push(fin.loglik + logPrior());
    return { A, pi, mu, v, loglik: fin.loglik, history };
}
/** Starting point for the browser demo when regimes differ in volatility: common mean, variances spread
 *  geometrically around the sample variance (x 0.3 ... x 3), persistent transitions. */
function defaultInit(x, K, persistence = 0.9) {
    const n = x.length;
    const mean = sum(x) / n, varr = x.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
    const mu = [], v = [];
    for (let k = 0; k < K; k++) {
        mu.push(mean);
        v.push(varr * Math.pow(10, K > 1 ? -0.5 + k / (K - 1) : 0));
    }
    const A = matrix(K, K, K > 1 ? (1 - persistence) / (K - 1) : 1);
    for (let k = 0; k < K; k++)
        A[k][k] = K > 1 ? persistence : 1;
    return { A, pi: new Array(K).fill(1 / K), mu, v };
}

},
"src/main": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const react_1 = __importDefault(require("react"));
const client_1 = require("react-dom/client");
const app_1 = require("./app");
// The terminal mounts into <div id="mro-terminal" data-base="..."> - standalone (web/index.html) or embedded in a
// page of the website, where it picks up the host's colour tokens. data-base is where data/ and vendor/ live.
const host = document.getElementById("mro-terminal");
if (host) {
    host.classList.add("mro");
    (0, client_1.createRoot)(host).render(react_1.default.createElement(app_1.App, { base: host.dataset.base || "./" }));
}

},
"src/theme": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONFIG = exports.BANDS = void 0;
exports.themeRoot = themeRoot;
exports.theme = theme;
exports.bandOf = bandOf;
exports.bandColour = bandColour;
exports.seqScale = seqScale;
exports.divScale = divScale;
exports.baseLayout = baseLayout;
exports.useThemeTick = useThemeTick;
// Plotly helpers: theme tokens from CSS custom properties, quiet chart chrome, re-render on theme change.
// Colour rules (dataviz method): categorical slots in fixed order; regimes use a validated ordinal blue ramp
// (4 volatility bands); correlations use a blue<->red diverging scale with a grey midpoint; no dual axes.
const react_1 = __importDefault(require("react"));
function themeRoot() { return document.querySelector(".mro") ?? document.documentElement; }
function theme() {
    const cs = getComputedStyle(themeRoot());
    const v = (n, d) => cs.getPropertyValue(n).trim() || d;
    return {
        ink: v("--mro-ink", "#1a1a18"), ink2: v("--mro-ink-2", "#2f2e2a"), muted: v("--mro-muted", "#6b6963"),
        grid: v("--mro-grid", "#e1e0d9"), axis: v("--mro-axis", "#c3c2b7"), surface: v("--mro-surface", "#ffffff"),
        font: v("--mro-sans", "system-ui, sans-serif"),
        s: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => v(`--s${i}`, "#2a78d6")),
        bands: [1, 2, 3, 4].map((i) => v(`--band${i}`, "#2a78d6")),
        divNeg: v("--div-neg", "#2a78d6"), divMid: v("--div-mid", "#f0efec"), divPos: v("--div-pos", "#e34948"),
        seq: [v("--seq0", "#f0efec"), v("--seq1", "#9ec5f4"), v("--seq2", "#3987e5"), v("--seq3", "#1c5cab"), v("--seq4", "#0d366b")],
    };
}
exports.BANDS = [
    { name: "calm (<13% vol)", lo: 0, hi: 13 },
    { name: "normal (13-25%)", lo: 13, hi: 25 },
    { name: "stress (25-40%)", lo: 25, hi: 40 },
    { name: "extreme (40%+)", lo: 40, hi: Infinity },
];
function bandOf(vol) { return exports.BANDS.findIndex((b) => vol >= b.lo && vol < b.hi); }
function bandColour(t, vol) { return t.bands[Math.max(0, bandOf(vol))]; }
function seqScale(t) { return t.seq.map((c, i) => [i / (t.seq.length - 1), c]); }
function divScale(t) { return [[0, t.divNeg], [0.5, t.divMid], [1, t.divPos]]; }
function baseLayout(t, extra = {}) {
    const ax = {
        gridcolor: t.grid, linecolor: t.axis, zeroline: false, tickfont: { color: t.muted, size: 11 },
        title: { font: { color: t.muted, size: 11 } }, automargin: true, showline: true, ticks: "",
    };
    const lay = {
        paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)",
        font: { family: t.font, size: 12, color: t.ink2 },
        margin: { l: 52, r: 16, t: 28, b: 36 },
        xaxis: { ...ax }, yaxis: { ...ax },
        legend: { orientation: "h", x: 0, y: 1.12, font: { size: 11, color: t.ink2 }, bgcolor: "rgba(0,0,0,0)" },
        hoverlabel: { bgcolor: t.surface, bordercolor: t.axis, font: { color: t.ink, size: 12, family: t.font } },
        hovermode: "x unified",
    };
    for (const [k, val] of Object.entries(extra)) {
        const cur = lay[k];
        if (val && typeof val === "object" && !Array.isArray(val) && cur && typeof cur === "object" && !Array.isArray(cur))
            lay[k] = { ...cur, ...val };
        else
            lay[k] = val;
    }
    return lay;
}
exports.CONFIG = { responsive: true, displaylogo: false, displayModeBar: false };
/** A counter that changes when the colour scheme does (data-theme / class on <html>, or the OS setting). */
function useThemeTick() {
    const [tick, setTick] = react_1.default.useState(0);
    react_1.default.useEffect(() => {
        let queued = false;
        const bump = () => {
            if (queued)
                return;
            queued = true;
            requestAnimationFrame(() => { queued = false; setTick((x) => x + 1); });
        };
        const mo = new MutationObserver(bump);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
        const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
        if (mq)
            mq.addEventListener("change", bump);
        return () => { mo.disconnect(); if (mq)
            mq.removeEventListener("change", bump); };
    }, []);
    return tick;
}

},
"src/views/datatab": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DataTab = DataTab;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
function DataTab() {
    const { B, L, base } = (0, data_1.useCtx)();
    const P = B.data ? B.data.provenance : [];
    const rules = B.data ? B.data.rules : {};
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement(ui_1.Card, { title: "Sources and point-in-time rules" },
            react_1.default.createElement(ui_1.Table, { head: ["Series", "Source", "Licence class", "Known on", "First", "Last", "Fetched (UTC)", "SHA-256"], rows: P.map((p) => [react_1.default.createElement(react_1.default.Fragment, null,
                        p.series,
                        react_1.default.createElement("br", null),
                        react_1.default.createElement("span", { className: "note" }, p.name ?? "")), react_1.default.createElement(react_1.default.Fragment, null,
                        p.source,
                        " ",
                        react_1.default.createElement("span", { className: "kbd" }, p.symbol)), p.license,
                    rules[p.availability_rule] ?? p.availability_rule, p.first, p.last, (p.fetched_at ?? "").replace("+00:00", ""), react_1.default.createElement("span", { className: "kbd" }, (p.sha256 ?? "").slice(0, 12))]) }),
            react_1.default.createElement("p", { className: "note" },
                "Vendor and research-licence series (Yahoo prices, Cboe VIX, Moody's spreads, Fama-French returns) are used for research but never published row by row: this page carries only model outputs and aggregate statistics. Decisions in every backtest are executed one trading day after the information date.",
                L ? ` Live readings after ${L.registered_end} come from the same sources, fetched each weekday evening into a separate store.` : "")),
        react_1.default.createElement(ui_1.Card, { top: true, title: "Downloads and code" },
            react_1.default.createElement("ul", null,
                react_1.default.createElement("li", null,
                    react_1.default.createElement("a", { href: data_1.REPO }, "Repository"),
                    " \u00B7 ",
                    react_1.default.createElement("a", { href: `${data_1.REPO}/blob/main/reports/REPORT.md` }, "research report"),
                    " \u00B7 ",
                    react_1.default.createElement("a", { href: `${data_1.REPO}/tree/main/docs/tutorial` }, "mathematical tutorial"),
                    " \u00B7 ",
                    react_1.default.createElement("a", { href: `${data_1.REPO}/blob/main/docs/PREREGISTRATION.md` }, "pre-registration")),
                react_1.default.createElement("li", null,
                    "Standardised results: ",
                    react_1.default.createElement("a", { href: `${data_1.REPO}/tree/main/results/exports` }, "results/exports"),
                    " (regime state, real-time and smoothed probability histories, experiment table, portfolio summaries; JSON and CSV with schemas in ",
                    react_1.default.createElement("a", { href: `${data_1.REPO}/tree/main/schemas` }, "schemas/"),
                    ")"),
                react_1.default.createElement("li", null,
                    "Live readings: ",
                    react_1.default.createElement("a", { href: `${data_1.REPO}/blob/main/results/live/ledger.csv` }, "results/live/ledger.csv"),
                    " (append-only, one row per model and close) and ",
                    react_1.default.createElement("a", { href: `${data_1.REPO}/blob/main/results/live/live.json` }, "live.json")),
                react_1.default.createElement("li", null,
                    "This page's data: ",
                    react_1.default.createElement("a", { href: `${base}data/bundle.json` }, "bundle.json"),
                    ", ",
                    react_1.default.createElement("a", { href: `${base}data/bundle_ksweep.json` }, "bundle_ksweep.json"),
                    ", ",
                    react_1.default.createElement("a", { href: `${base}data/bundle_portfolio.json` }, "bundle_portfolio.json"))),
            react_1.default.createElement("p", { className: "note" }, B.meta.disclaimer))));
}

},
"src/views/experiments": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Experiments = Experiments;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const theme_1 = require("../theme");
const fmtInt = (x) => Math.round(x).toLocaleString("en-US");
function Q1({ B }) {
    if (!B.E1)
        return null;
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-q1", title: "Q1 \u00B7 Do regimes persist?" },
        react_1.default.createElement(ui_1.Table, { head: ["Features", "States", "Benchmark", "Gain, nats/day", "HAC t", "p (Holm)", "Primary"], numeric: [1, 3, 4, 5], rows: B.E1.tests.map((r) => [r.feature_set, r.K, r.benchmark.replace("_", " "), (0, data_1.fmt)(r.mean_ll_gain_per_day, 4), (0, data_1.fmt)(r.t_hac, 2), (0, data_1.fmt)(r.p_holm ?? r.p_one_sided, 4), r.primary ? "yes" : ""]) }),
        react_1.default.createElement("details", null,
            react_1.default.createElement("summary", null, "Spell lengths vs the geometric law"),
            react_1.default.createElement(ui_1.Table, { head: ["Features", "State", "Vol", "Stay prob.", "Model mean stay", "Observed spells", "Mean spell", "CV", "CV if geometric", "chi2 p"], numeric: [2, 3, 4, 5, 6, 7, 8, 9], rows: B.E1.sojourns.map((r) => [r.feature_set, r.state, (0, data_1.fmt)(r.eq_vol_ann, 0), (0, data_1.fmt)(r.p_stay, 4), (0, data_1.fmt)(r.expected_duration_model, 1), r.n_spells, (0, data_1.fmt)(r.mean_spell, 1), (0, data_1.fmt)(r.cv, 2), (0, data_1.fmt)(r.cv_geometric, 2), (0, data_1.fmt)(r.chi2_p, 3)]) }))));
}
function Q2({ B }) {
    const [h, setH] = react_1.default.useState("5");
    const [panel, setPanel] = react_1.default.useState("daily");
    const E2 = B.E2;
    if (!E2)
        return null;
    const hn = Number(h);
    const L = E2.losses.filter((r) => r.h === hn && r.panel === panel).sort((a, b) => a.qlike - b.qlike);
    const T = E2.tests.filter((r) => r.h === hn && r.panel === panel);
    const prim = (E2.primary ?? []).filter((r) => r.h === hn);
    const enc = (E2.encompassing ?? []).filter((r) => r.h === hn && r.panel === panel);
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-q2", title: "Q2 \u00B7 Can regime probabilities predict realised volatility?" },
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Select, { label: "Horizon", value: h, onChange: setH, options: [["1", "1"], ["5", "5"], ["21", "21"]], suffix: " days" }),
            react_1.default.createElement(ui_1.Select, { label: "Panel", value: panel, onChange: setPanel, options: [["daily", "SPY 2013-2026"], ["french", "US market 1995-2026"]] })),
        react_1.default.createElement(ui_1.Plot, { deps: [h, panel], traces: (t) => [{ x: L.map((r) => r.qlike), y: L.map((r) => r.model), type: "bar", orientation: "h",
                    marker: { color: L.map((r) => (r.model.startsWith("HMM") ? t.s[0] : t.axis)) }, hovertemplate: "%{y}: %{x:.4f}<extra></extra>" }], layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { autorange: "reversed" }, xaxis: { title: { text: "mean QLIKE loss (lower is better)" } }, hovermode: "closest", showlegend: false, margin: { l: 120 } }) }),
        prim.length && panel === "daily" ? react_1.default.createElement("p", null, prim.map((r) => react_1.default.createElement(react_1.default.Fragment, { key: r.model },
            react_1.default.createElement(ui_1.Pill, { ok: r.p_holm < 0.05 && r.mean_qlike_diff < 0, text: `${r.model} vs EWMA: Holm p ${(0, data_1.fmt)(r.p_holm, 3)}` }),
            " "))) : null,
        react_1.default.createElement(ui_1.Table, { head: ["HMM model", "Benchmark", "QLIKE difference", "DM statistic", "p (two-sided)"], numeric: [2, 3, 4], rows: T.map((r) => [r.model, r.benchmark, (0, data_1.fmt)(r.mean_diff, 4), (0, data_1.fmt)(r.dm, 2), (0, data_1.fmt)(r.p, 4)]) }),
        react_1.default.createElement("p", { className: "note" },
            "Negative differences mean the HMM forecast was better. Encompassing (log RV on log HAR and log HMM): ",
            enc.map((r) => `${r.model} t = ${(0, data_1.fmt)(r.t_c, 2)}`).join(", "),
            ".")));
}
function Q4({ B }) {
    const E4 = B.E4;
    const keys = E4 ? Object.keys(E4.windows) : [];
    const [k, setK] = react_1.default.useState(keys[0] ?? "");
    if (!E4 || !k)
        return null;
    const W = E4.windows[k] ?? [];
    const x = W.map((w) => `${w.start.slice(0, 4)}-${w.end.slice(0, 4)}`);
    const A = (E4.ari[k] ?? []).filter((r) => r.b !== "full-sample");
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-q4", title: "Q4 \u00B7 How stable are regimes across estimation windows?" },
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Select, { label: "Windows", value: k, onChange: setK, options: keys.map((x2) => [x2, x2]) })),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [k], traces: (t) => [{ x, y: W.map((w) => w.k_bic), type: "scatter", mode: "markers", marker: { color: t.s[0], size: 9 }, name: "BIC-selected states", hovertemplate: "%{x}: %{y}<extra></extra>" }], layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { dtick: 1, title: { text: "states chosen by BIC" } }, hovermode: "closest", showlegend: false }) }),
            react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [k], traces: (t) => [{ x: A.map((r) => `${r.b.slice(0, 4)}-${r.b.split("..")[1].slice(0, 4)}`), y: A.map((r) => r.ari), type: "scatter", mode: "lines+markers",
                        line: { color: t.s[0], width: 2 }, marker: { size: 8 }, name: "ARI", hovertemplate: "%{y:.2f}<extra></extra>" }], layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { range: [-0.05, 1], title: { text: "adjusted Rand index vs previous window" } }, showlegend: false }) }))));
}
function Q5({ B }) {
    const E5 = B.E5;
    const keys = E5 ? Object.keys(E5.timing) : [];
    const [k, setK] = react_1.default.useState(keys[0] ?? "");
    if (!E5 || !k)
        return null;
    const rows = E5.timing[k] ?? [];
    const ant = (E5.anticipation ?? {})[k] ?? [];
    const auc = E5.auc[k] ?? {};
    const names = Object.keys(auc);
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-q5", title: "Q5 \u00B7 Crises: seen before or only after?" },
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Select, { label: "Model", value: k, onChange: setK, options: keys.map((x) => [x, x]) })),
        react_1.default.createElement(ui_1.Table, { head: ["Signal", "Episodes", "On by the peak (from off)", "Already on", "Never on", "Median days vs peak", "Median days vs -10%"], numeric: [1, 2, 3, 4, 5, 6], rows: ant.map((a) => [a.signal.replace(/_/g, " "), a.episodes, a.anticipated, a.already_on, a.never_on, (0, data_1.fmt)(a.median_days_vs_peak, 0), (0, data_1.fmt)(a.median_days_vs_breach10, 0)]) }),
        react_1.default.createElement("details", null,
            react_1.default.createElement("summary", null, "Episode by episode"),
            react_1.default.createElement(ui_1.Table, { head: ["Peak", "Trough", "Depth", "Signal", "First on", "Days vs peak", "Days vs -10%"], numeric: [2, 5, 6], rows: rows.map((r) => [r.peak, r.trough, (0, data_1.fmtPct)(r.depth, 0), r.signal.replace(/_/g, " "), r.first_on ?? "never", r.days_vs_peak ?? "", r.days_vs_breach10 ?? ""]) })),
        react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [k], traces: (t) => [{ x: names.map((n) => auc[n].auc), y: names, type: "scatter", mode: "markers", marker: { color: t.s[0], size: 10 },
                    error_x: { type: "data", symmetric: false, array: names.map((n) => auc[n].ci90[1] - auc[n].auc), arrayminus: names.map((n) => auc[n].auc - auc[n].ci90[0]), color: t.s[0], thickness: 1.5 },
                    hovertemplate: "%{y}: AUC %{x:.3f}<extra></extra>" }], layout: (t) => (0, theme_1.baseLayout)(t, { xaxis: { range: [0.3, 1], title: { text: "AUC for 'a 10% fall within 63 days' (90% block-bootstrap interval)" } }, hovermode: "closest", showlegend: false, margin: { l: 150 },
                shapes: [{ type: "line", x0: 0.5, x1: 0.5, yref: "paper", y0: 0, y1: 1, line: { color: t.axis, width: 1 } }] }) })));
}
function Bayes({ B }) {
    const Bb = B.adv_bayes;
    if (!Bb)
        return null;
    const S = Bb.summary.filter((r) => (r.param.startsWith("A[") ? /A\[(\d+),\1\]/.test(r.param) : r.param.startsWith("duration") || (r.param.startsWith("sd[") && r.param.endsWith(",0]"))));
    const fb = Bb.filtered_bands, k = fb.q50.length - 1;
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-bayes", title: "Bayesian parameter uncertainty (Gibbs sampler)" },
        react_1.default.createElement("p", { className: "note" },
            Bb.spec.id,
            ": ",
            Bb.n_draws,
            " draws from ",
            Bb.settings.n_chains,
            " chains (semi-conjugate priors; states ordered by equity volatility). This pre-registered run did not converge (R-hat far above 1.05); the follow-up below explains why."),
        react_1.default.createElement(ui_1.Table, { head: ["Parameter", "Posterior mean", "5%", "95%", "R-hat", "ESS"], numeric: [1, 2, 3, 4, 5], rows: S.map((r) => [r.param.replace("sd[", "daily sd[").replace(",0]", "]"), (0, data_1.fmt)(r.mean, 4), (0, data_1.fmt)(r.q05, 4), (0, data_1.fmt)(r.q95, 4), (0, data_1.fmt)(r.rhat, 3), (0, data_1.fmt)(r.ess, 0)]) }),
        react_1.default.createElement(ui_1.Plot, { deps: [], traces: (t) => [
                { x: fb.dates, y: (0, data_1.milli)(fb.q95[k]), type: "scatter", mode: "lines", line: { width: 0, color: t.s[0] }, showlegend: false, hoverinfo: "skip" },
                { x: fb.dates, y: (0, data_1.milli)(fb.q05[k]), type: "scatter", mode: "lines", fill: "tonexty", fillcolor: "rgba(42,120,214,0.18)", line: { width: 0, color: t.s[0] }, name: "5-95% across posterior draws", hoverinfo: "skip" },
                { x: fb.dates, y: (0, data_1.milli)(fb.q50[k]), type: "scatter", mode: "lines", line: { color: t.s[0], width: 1.6 }, name: "median Pr(most volatile state)", hovertemplate: "%{y:.0%}" }
            ], layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { range: [0, 1], tickformat: ".0%" } }) })));
}
const modeName = (m) => String.fromCharCode(65 + m);
const list = (v, d = 1, unit = "") => v.map((x) => `${(0, data_1.fmt)(x, d)}${unit}`).join(", ");
const nth = (k) => (k === 1 ? "draw" : k === 2 ? "second draw" : k === 3 ? "third draw" : `${k}th draw`);
const startsOf = (starts) => {
    const n = (f) => starts.filter(f).length;
    const em = n((s) => s === "EM"), around = n((s) => s === "around EM"), re = n((s) => s.startsWith("EM restart"));
    return [em ? "the EM fit" : "", around ? `${around} dispersed` : "", re ? `${re} EM restart${re > 1 ? "s" : ""}` : ""].filter(Boolean).join(", ");
};
function BayesModesCard({ M }) {
    const best = M.modes[0];
    const em = M.em_main;
    const restarts = M.em_restarts_loglik;
    const spread = restarts.length ? Math.max(...restarts) - Math.min(...restarts) : 0;
    const ch = M.chains;
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-modes", title: "Follow-up: two posterior modes (exploratory, December 2026)" },
        react_1.default.createElement("p", { className: "note" },
            M.spec,
            ", data to ",
            M.as_of,
            " (",
            fmtInt(M.n_obs),
            " days, ",
            M.n_params,
            " parameters): ",
            M.settings.n_chains,
            " chains x ",
            fmtInt(M.settings.n_iter),
            " sweeps (",
            fmtInt(M.settings.burn),
            " burn-in, every ",
            nth(M.settings.thin),
            " kept). Chain 0 starts at the EM fit, chains 1-",
            M.settings.n_chains - M.settings.em_starts - 1,
            " at dispersed points around it, the last ",
            M.settings.em_starts,
            " at EM fits from independent k-means starts. Chains whose pairwise split R-hat is below 1.1 form one mode."),
        react_1.default.createElement(ui_1.Table, { head: ["Mode", "Chains", "Mean log posterior", "R-hat / min ESS", "Volatility of the states", "Expected stays, days", "Stress today (5-95%)", "EM from the mode: log-lik."], numeric: [2, 7], rows: M.modes.map((m) => [modeName(m.mode), `${m.chains.length} (${startsOf(m.starts)})`,
                `${(0, data_1.fmt)(m.logpost_mean, 1)}${m.gap_to_best ? ` (${(0, data_1.fmt)(m.gap_to_best, 1)})` : ""}`, `${(0, data_1.fmt)(m.rhat_max, 3)} / ${fmtInt(m.ess_min)}`,
                list(m.equity_vol_ann_pct, 1, "%"), list(m.expected_duration_days_median, 1), `${(0, data_1.fmtPct)(m.stress_today.q05, 1)} - ${(0, data_1.fmtPct)(m.stress_today.q95, 1)}`,
                (0, data_1.fmt)(m.em_from_mode.loglik, 1)]) }),
        react_1.default.createElement(ui_1.Plot, { className: "chart", deps: [M], traces: (t) => M.modes.map((m) => {
                const cs = ch.filter((c) => c.mode === m.mode);
                return { x: cs.map((c) => c.logpost_mean), y: cs.map((c) => `chain ${c.chain}`), type: "scatter", mode: "markers", name: `mode ${modeName(m.mode)}`,
                    marker: { color: t.s[m.mode % 8], size: 9 }, error_x: { type: "data", array: cs.map((c) => c.logpost_sd), color: t.s[m.mode % 8], thickness: 1.2 },
                    customdata: cs.map((c) => c.start), hovertemplate: "%{y} (%{customdata}): %{x:.1f}<extra></extra>" };
            }), layout: (t) => (0, theme_1.baseLayout)(t, { xaxis: { title: { text: "mean log posterior (+/- 1 sd)" } }, yaxis: { autorange: "reversed", tickfont: { size: 9 }, tickmode: "linear", dtick: 1 },
                hovermode: "closest", margin: { l: 70 } }) }),
        react_1.default.createElement("p", { className: "note" },
            "Within each mode the chains agree; between modes the smallest pairwise R-hat is ",
            (0, data_1.fmt)(Math.min(...M.pairwise_rhat_max.map((r, i) => Math.min(...r.filter((_, j) => ch[i].mode !== ch[j].mode).concat([Infinity])))), 1),
            ", so no chain crossed. EM started from mode ",
            modeName(best.mode),
            "'s posterior mean converges to a log-likelihood ",
            (0, data_1.fmt)(best.em_from_mode.loglik - em.loglik, 1),
            " higher than the registered fit (",
            (0, data_1.fmt)(em.loglik, 1),
            "); all ",
            restarts.length,
            " independent EM restarts return to the registered fit (within ",
            (0, data_1.fmt)(spread, 4),
            "). Both modes say \"not stressed\" today; the pooled band across all chains (",
            (0, data_1.fmtPct)(M.stress_today_pooled.q05, 1),
            " - ",
            (0, data_1.fmtPct)(M.stress_today_pooled.q95, 1),
            ") mixes the modes by chain count, not by posterior weight. The pre-registered tests used the registered fit; whether better optimisation forecasts better was not tested.")));
}
function Disagreement({ B }) {
    const D = B.adv_disagreement;
    if (!D)
        return null;
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-dis", title: "Model disagreement" },
        react_1.default.createElement(ui_1.Plot, { deps: [], traces: (t) => {
                const mean = (0, data_1.milli)(D.mean), sd = (0, data_1.milli)(D.sd);
                return [
                    { x: D.dates, y: mean.map((m, i) => Math.min(1, m + sd[i])), type: "scatter", mode: "lines", line: { width: 0 }, showlegend: false, hoverinfo: "skip" },
                    { x: D.dates, y: mean.map((m, i) => Math.max(0, m - sd[i])), type: "scatter", mode: "lines", fill: "tonexty", fillcolor: "rgba(42,120,214,0.18)", line: { width: 0 }, name: "+/- 1 sd across models", hoverinfo: "skip" },
                    { x: D.dates, y: mean, type: "scatter", mode: "lines", line: { color: t.s[0], width: 1.6 }, name: "mean stress probability", hovertemplate: "%{y:.0%}" }
                ];
            }, layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { range: [0, 1], tickformat: ".0%" } }) }),
        react_1.default.createElement("p", { className: "note" },
            D.models.length,
            " specifications, weekly, test period. Days on which all models agree on stress vs no stress: ",
            (0, data_1.fmtPct)(D.share_unanimous, 0),
            "."),
        react_1.default.createElement(ui_1.Table, { head: ["Model", "Agreement with the majority call"], numeric: [1], rows: D.models.map((m) => [m, (0, data_1.fmtPct)(D.agreement_with_majority[m], 1)]) })));
}
function Change({ B }) {
    const C = B.adv_change;
    if (!C)
        return null;
    const R = C.rolling, K = R.persistence[0].length, sc = C.scan;
    const q95 = sc.boot_sup_quantiles ? sc.boot_sup_quantiles["0.95"] : undefined;
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-chg", title: "Has the transition matrix changed?" },
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Plot, { deps: [], traces: (t) => Array.from({ length: K }, (_, k) => ({ x: R.dates, y: R.persistence.map((r) => r[k]), type: "scatter", mode: "lines", name: `S${k}`, line: { color: t.s[k % 8], width: 1.5 }, hovertemplate: "%{y:.3f}" })), layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { title: { text: "stay probability, trailing 5 years" } } }) }),
            react_1.default.createElement(ui_1.Plot, { deps: [], traces: (t) => [{ x: sc.dates, y: sc.lr, type: "scatter", mode: "lines+markers", line: { color: t.s[0], width: 1.6 }, marker: { size: 7 }, name: "LR statistic", hovertemplate: "%{x}: %{y:.1f}<extra></extra>" }], layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { title: { text: "LR statistic for a break at this date" } }, showlegend: false, hovermode: "closest",
                    shapes: q95 !== undefined ? [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: q95, y1: q95, line: { color: t.axis, width: 1 } }] : [] }) })),
        react_1.default.createElement("p", { className: "note" },
            "Scan: largest LR ",
            (0, data_1.fmt)(sc.sup_lr, 1),
            " at ",
            sc.argmax,
            "; parametric-bootstrap p-value of the maximum ",
            (0, data_1.fmt)(sc.p_boot, 3),
            " (",
            sc.n_boot,
            " replications; the horizontal line is the bootstrap 95% point of the maximum)."),
        react_1.default.createElement(ui_1.Table, { head: ["Pre-specified break", "LR", "df", "p (chi-square)"], numeric: [1, 2, 3], rows: Object.entries(C.prespecified_breaks).map(([d, r]) => [d, (0, data_1.fmt)(r.lr, 1), r.df, (0, data_1.fmt)(r.p_chi2, 4)]) })));
}
function Synthetic({ B }) {
    const S = B.adv_synthetic, F = B.adv_fixed_lag;
    if (!S && !F)
        return null;
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-syn", title: "Checks with known answers" },
        S ? react_1.default.createElement("p", null,
            "On a synthetic panel with three known regimes: BIC picks ",
            S.selected_by_bic,
            " states and out-of-sample likelihood ",
            S.selected_by_oos,
            "; the real-time filter classifies ",
            (0, data_1.fmtPct)(S.accuracy_filtered_realtime, 0),
            " of days correctly (hindsight smoothing ",
            (0, data_1.fmtPct)(S.accuracy_smoothed_fullsample, 0),
            "); it detected ",
            S.crisis_spells_detected,
            " of ",
            S.crisis_spells,
            " true crisis spells, with a median delay of ",
            (0, data_1.fmt)(S.median_detection_delay_days, 0),
            " days.") : null,
        F ? react_1.default.createElement(ui_1.Table, { head: ["Days of hindsight (L)", "Agreement with full smoothing (real data)", "Accuracy vs truth (synthetic)", "False alarms (synthetic)"], numeric: [1, 2, 3], rows: F.real.map((r, i) => [r.lag, (0, data_1.fmtPct)(r.call_agreement_vs_smoothed, 1), (0, data_1.fmtPct)(F.synthetic[i].accuracy_crisis_state, 1), (0, data_1.fmtPct)(F.synthetic[i].false_alarm, 1)]) }) : null));
}
function WiderInputs({ X }) {
    const specs = X.specs;
    const loss = (m, h) => { const r = X.volatility.losses.find((x) => x.model === m && x.h === h); return r ? r.qlike : undefined; };
    const test = (m, h, bench) => X.volatility.tests.find((x) => x.model === m && x.h === h && x.benchmark === bench);
    const base = (m) => `CORE4-G${m.split("-G")[1]}`;
    const dm = (m, h) => {
        if (m.startsWith("CORE4"))
            return "";
        const r = test(m, h, base(m));
        return r ? `${r.dm >= 0 ? "+" : ""}${(0, data_1.fmt)(r.dm, 1)} (p ${(0, data_1.fmt)(r.p, 3)})` : "";
    };
    const alloc = (m, s) => {
        const r = (X.allocation[m] ? X.allocation[m].tests : []).find((x) => x.strategy === s);
        return r ? `${r.diff >= 0 ? "+" : ""}${(0, data_1.fmt)(r.diff, 2)} (p ${(0, data_1.fmt)(r.p, 2)})` : "-";
    };
    const meanStress = (m) => {
        const v = X.agreement[m] ? X.agreement[m].mean_stress : Object.values(X.agreement).find((a) => a.vs === m)?.mean_stress_base;
        return v === undefined ? "" : (0, data_1.fmtPct)(v, 1);
    };
    const C = X.crisis;
    const ordered = [...specs, "rv21"];
    const aucOf = (m) => (m === "rv21" ? C.auc_rv21 : C.models[m].auc);
    return (react_1.default.createElement(ui_1.Card, { top: true, id: "ex-wide", title: "Exploratory: wider input sets (dollar, oil, gold; market breadth)" },
        react_1.default.createElement("p", { className: "note" },
            X.note,
            " MACRO7 = CORE4 + dollar index, oil ETF, gold ETF (data from 2006); BREADTH6 = CORE4 + equal- minus cap-weighted S&P 500 return (RSP - SPY) + log dispersion of the nine sector SPDR returns (data from 2003). Same walk-forward protocol and test period (2013 to 2026-11-25) as the registered models."),
        react_1.default.createElement(ui_1.Table, { head: ["Model", "QLIKE 5d", "QLIKE 21d", "vs CORE4, DM 5d", "vs CORE4, DM 21d", "R-RISK - STATIC (Sharpe)", "R-MV - STATIC", "Mean stress"], numeric: [1, 2, 3, 4, 5, 6, 7], rows: [["EWMA", (0, data_1.fmt)(loss("EWMA", 5), 3), (0, data_1.fmt)(loss("EWMA", 21), 3), "", "", "", "", ""]].concat(specs.map((m) => [m, (0, data_1.fmt)(loss(m, 5), 3), (0, data_1.fmt)(loss(m, 21), 3), dm(m, 5), dm(m, 21), alloc(m, "R-RISK"), alloc(m, "R-MV"), meanStress(m)])) }),
        react_1.default.createElement("p", { className: "note" }, "QLIKE: lower is better; DM: Diebold-Mariano statistic against CORE4 with the same number of states, positive = worse than CORE4. Sharpe differences: stationary bootstrap, one-sided p. No new model beats EWMA at either horizon (all p > 0.16)."),
        react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [X], traces: (t) => [{ x: ordered.map((m) => aucOf(m).auc), y: ordered.map((m) => (m === "rv21" ? "21-day realised vol" : m)), type: "scatter", mode: "markers",
                    marker: { color: ordered.map((m) => (m === "rv21" ? t.axis : m.startsWith("CORE4") ? t.s[0] : t.s[1])), size: 10 },
                    error_x: { type: "data", symmetric: false, array: ordered.map((m) => aucOf(m).ci90[1] - aucOf(m).auc), arrayminus: ordered.map((m) => aucOf(m).auc - aucOf(m).ci90[0]), color: t.muted, thickness: 1.2 },
                    hovertemplate: "%{y}: AUC %{x:.3f}<extra></extra>" }], layout: (t) => (0, theme_1.baseLayout)(t, { xaxis: { range: [0.3, 1], title: { text: "AUC for 'a 10% fall within 63 days' (90% interval)" } }, hovermode: "closest", showlegend: false, margin: { l: 150 },
                shapes: [{ type: "line", x0: 0.5, x1: 0.5, yref: "paper", y0: 0, y1: 1, line: { color: t.axis, width: 1 } }] }) }),
        react_1.default.createElement(ui_1.Table, { head: ["Model", "Crisis AUC (90% interval)", "AUC minus realised vol (p)", "On by the peak", "Same stress call as CORE4"], numeric: [1, 2, 3, 4], rows: specs.map((m) => {
                const c = C.models[m], ag = X.agreement[m];
                return [m, `${(0, data_1.fmt)(c.auc.auc, 3)} (${(0, data_1.fmt)(c.auc.ci90[0], 2)}-${(0, data_1.fmt)(c.auc.ci90[1], 2)})`, `${c.auc_vs_rv21.auc_diff >= 0 ? "+" : ""}${(0, data_1.fmt)(c.auc_vs_rv21.auc_diff, 3)} (${(0, data_1.fmt)(c.auc_vs_rv21.p_one_sided, 2)})`,
                    `${c.anticipation.anticipated} of ${c.anticipation.episodes}`, ag ? (0, data_1.fmtPct)(ag.same_call_share, 0) : ""];
            }) }),
        react_1.default.createElement("p", { className: "note" }, "None of the wider sets fixes a failed hypothesis. MACRO7 forecasts volatility significantly worse than CORE4; BREADTH6-G6 has the highest crisis AUC here but not significantly above realised volatility, and the models that \"switch on before the peak\" more often are also on more often.")));
}
function Experiments() {
    const { B } = (0, data_1.useCtx)();
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("p", { className: "note" },
            "Every pre-registered test is listed, whether it passed or not. Hypotheses, models and decision rules: ",
            react_1.default.createElement("a", { href: `${data_1.REPO}/blob/main/docs/PREREGISTRATION.md` }, "docs/PREREGISTRATION.md"),
            ". Downloads: ",
            react_1.default.createElement("a", { href: `${data_1.REPO}/tree/main/results/exports` }, "results/exports"),
            " (JSON and CSV). Cards marked exploratory were run after the test results were known."),
        react_1.default.createElement(Q1, { B: B }),
        react_1.default.createElement(Q2, { B: B }),
        react_1.default.createElement(Q4, { B: B }),
        react_1.default.createElement(Q5, { B: B }),
        react_1.default.createElement(Bayes, { B: B }),
        B.adv_bayes_modes ? react_1.default.createElement(BayesModesCard, { M: B.adv_bayes_modes }) : null,
        react_1.default.createElement(Disagreement, { B: B }),
        react_1.default.createElement(Change, { B: B }),
        react_1.default.createElement(Synthetic, { B: B }),
        B.exp_features ? react_1.default.createElement(WiderInputs, { X: B.exp_features }) : null));
}

},
"src/views/mathlab": function(require, module, exports){
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MathLab = MathLab;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const theme_1 = require("../theme");
const H = __importStar(require("../engine/hmm"));
const NAMES = ["calm", "normal", "stress"];
function MarkovCard() {
    const [s, setS] = react_1.default.useState([0.97, 0.92, 0.85]);
    const P = [[s[0], (1 - s[0]) * 0.8, (1 - s[0]) * 0.2], [(1 - s[1]) * 0.5, s[1], (1 - s[1]) * 0.5], [(1 - s[2]) * 0.3, (1 - s[2]) * 0.7, s[2]]];
    const pi = H.stationary(P), dur = H.expectedDurations(P), path = H.distributionPath(P, [0, 0, 1], 250);
    const set = (i) => (v) => setS((old) => old.map((x, j) => (j === i ? v : x)));
    return (react_1.default.createElement(ui_1.Card, { title: "1 \u00B7 A Markov chain" },
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Range, { label: "Stay in calm", min: 0.5, max: 0.995, step: 0.005, value: s[0], onChange: set(0) }),
            react_1.default.createElement(ui_1.Range, { label: "Stay in normal", min: 0.5, max: 0.995, step: 0.005, value: s[1], onChange: set(1) }),
            react_1.default.createElement(ui_1.Range, { label: "Stay in stress", min: 0.5, max: 0.995, step: 0.005, value: s[2], onChange: set(2) })),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [s], traces: (t) => NAMES.map((n, k) => ({ y: path.map((p) => p[k]), name: n, type: "scatter", mode: "lines", line: { color: t.s[k], width: 2 }, hovertemplate: "%{y:.3f}" })), layout: (t) => (0, theme_1.baseLayout)(t, { xaxis: { title: { text: "days after starting in stress" } }, yaxis: { range: [0, 1] } }) }),
            react_1.default.createElement("div", null,
                react_1.default.createElement(ui_1.Table, { head: ["State", "Long-run share pi", "Expected stay, days"], numeric: [1, 2], rows: NAMES.map((n, k) => [n, (0, data_1.fmtPct)(pi[k], 1), (0, data_1.fmt)(dur[k], 1)]) }),
                react_1.default.createElement("p", { className: "note" },
                    "Transition matrix rows: ",
                    P.map((r) => "[" + r.map((x) => x.toFixed(3)).join(", ") + "]").join(" ")))),
        react_1.default.createElement("div", { className: "math" }, "p(t+1) = p(t) P          pi = pi P, sum(pi) = 1          E[stay in i] = 1 / (1 - P_ii)")));
}
function makeModel(q) {
    const { K, p, vr } = q;
    const A = H.matrix(K, K, (1 - p) / (K - 1));
    for (let k = 0; k < K; k++)
        A[k][k] = p;
    const mu = K === 2 ? [0.06, -0.2] : [0.06, 0.0, -0.25], base = 0.7;
    const v = K === 2 ? [base ** 2, (base * vr) ** 2] : [base ** 2, (base * Math.sqrt(vr)) ** 2, (base * vr) ** 2];
    return { A, pi: new Array(K).fill(1 / K), mu, v };
}
function MathLab() {
    const [q, setQ] = react_1.default.useState({ K: 3, p: 0.97, vr: 3.5, T: 1000, seed: 7 });
    const dq = react_1.default.useDeferredValue(q);
    const model = react_1.default.useMemo(() => makeModel(dq), [dq]);
    const sim = react_1.default.useMemo(() => H.simulate(model, dq.T, dq.seed), [model, dq.T, dq.seed]);
    const res = react_1.default.useMemo(() => {
        const logb = H.logEmissions(sim.x, model.mu, model.v);
        return { post: H.posterior(logb, model.A, model.pi), vit: H.viterbi(logb, model.A, model.pi) };
    }, [sim, model]);
    const K = model.A.length, hi = K - 1, x = sim.x, idx = x.map((_, i) => i);
    const top = Math.max(...x.map(Math.abs));
    const { post, vit } = res;
    const acc = (rows) => rows.filter((r, i) => r.indexOf(Math.max(...r)) === sim.s[i]).length / x.length;
    const accV = vit.path.filter((s, i) => s === sim.s[i]).length / x.length;
    const upd = (patch) => setQ((old) => ({ ...old, ...patch }));
    const [em, setEm] = react_1.default.useState({ ll: [], fit: null, truth: null, status: "", running: false });
    const timer = react_1.default.useRef(null);
    react_1.default.useEffect(() => () => { if (timer.current !== null)
        window.clearTimeout(timer.current); }, []);
    const runEm = () => {
        const data = sim.x, truth = model, k = truth.A.length;
        let state = H.defaultInit(data, k, 0.8);
        const ll = [];
        let it = 0;
        const step = () => {
            const r = H.baumWelch(data, state, 1, 1e-6);
            // order states by variance so labels line up with the truth
            const ord = r.v.map((v, j) => [v, j]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
            state = { A: ord.map((i) => ord.map((j) => r.A[i][j])), pi: ord.map((i) => r.pi[i]), mu: ord.map((i) => r.mu[i]), v: ord.map((i) => r.v[i]) };
            ll.push(r.history[0]);
            it++;
            const moving = ll.length < 3 || Math.abs(ll[ll.length - 1] - ll[ll.length - 2]) > 1e-6 * Math.abs(ll[ll.length - 1]);
            if (it < 300 && moving) {
                setEm({ ll: ll.slice(), fit: state, truth, status: ` iteration ${it}`, running: true });
                timer.current = window.setTimeout(step, 30);
                return;
            }
            const worst = ll.slice(1).reduce((m, v, i) => Math.min(m, v - ll[i]), Infinity);
            setEm({ ll: ll.slice(), fit: state, truth, running: false, status: ` ${moving ? `stopped at the ${it}-iteration cap` : `converged after ${it} iterations`}; ` +
                    (worst >= -1e-8 ? "the log-likelihood never decreased" : `largest decrease ${worst.toExponential(1)} (round-off)`) });
        };
        setEm({ ll: [], fit: null, truth, status: "", running: true });
        step();
    };
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("p", { className: "note" },
            "Everything on this tab is computed live in your browser by ",
            react_1.default.createElement("span", { className: "kbd" }, "web/src/engine/hmm.ts"),
            ", a line-by-line TypeScript port of the Python engine that matches it to machine precision (reference checks run in CI). The derivations are in the ",
            react_1.default.createElement("a", { href: `${data_1.REPO}/tree/main/docs/tutorial` }, "tutorial"),
            "."),
        react_1.default.createElement(MarkovCard, null),
        react_1.default.createElement(ui_1.Card, { top: true, title: "2 \u00B7 A hidden Markov model: filter, smoother, Viterbi" },
            react_1.default.createElement("div", { className: "controls" },
                react_1.default.createElement(ui_1.Select, { label: "States", value: String(q.K), onChange: (v) => upd({ K: Number(v) }), options: [["2", "2"], ["3", "3"]] }),
                react_1.default.createElement(ui_1.Range, { label: "Persistence", min: 0.8, max: 0.995, step: 0.005, value: q.p, onChange: (v) => upd({ p: v }) }),
                react_1.default.createElement(ui_1.Range, { label: "Crisis vol x", min: 1.5, max: 6, step: 0.5, value: q.vr, onChange: (v) => upd({ vr: v }) }),
                react_1.default.createElement(ui_1.Select, { label: "Days", value: String(q.T), onChange: (v) => upd({ T: Number(v) }), options: [["250", "250"], ["500", "500"], ["1000", "1000"], ["2500", "2500"]] }),
                react_1.default.createElement("label", null,
                    "Seed ",
                    react_1.default.createElement("input", { type: "number", min: 1, max: 9999, step: 1, value: q.seed, style: { width: 70 }, onChange: (e) => { const v = Math.round(Number(e.target.value)); if (v >= 1 && v <= 9999)
                            upd({ seed: v }); } })),
                react_1.default.createElement("button", { className: "btn primary", onClick: () => upd({ seed: 1 + Math.floor(Math.random() * 9999) }) }, "Simulate")),
            react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [sim], traces: (t) => [
                    { x: idx, y: x, type: "scatter", mode: "lines", line: { color: t.ink2, width: 0.8 }, name: "x_t", hovertemplate: "%{y:.2f}" },
                    { x: idx, y: sim.s.map((s) => (s === hi ? top : null)), type: "bar", marker: { color: t.muted, opacity: 0.18 }, name: "true crisis state", hoverinfo: "skip" },
                    { x: idx, y: sim.s.map((s) => (s === hi ? -top : null)), type: "bar", marker: { color: t.muted, opacity: 0.18 }, showlegend: false, hoverinfo: "skip" }
                ], layout: (t) => (0, theme_1.baseLayout)(t, { barmode: "overlay", bargap: 0, yaxis: { title: { text: "simulated return" } } }) }),
            react_1.default.createElement(ui_1.Plot, { deps: [res], traces: (t) => [
                    { x: idx, y: post.filtered.map((r) => r[hi]), name: "filtered Pr(crisis | x_1..x_t)", type: "scatter", mode: "lines", line: { color: t.s[0], width: 1.3 }, hovertemplate: "%{y:.2f}" },
                    { x: idx, y: post.gamma.map((r) => r[hi]), name: "smoothed Pr(crisis | all data)", type: "scatter", mode: "lines", line: { color: t.s[1], width: 1.6 }, hovertemplate: "%{y:.2f}" },
                    { x: idx, y: vit.path.map((s) => (s === hi ? 1.04 : null)), name: "Viterbi path = crisis", type: "scatter", mode: "markers", marker: { color: t.s[2], size: 4, symbol: "square" }, hoverinfo: "skip" }
                ], layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { range: [-0.02, 1.08] } }) }),
            react_1.default.createElement("div", { className: "grid g2" },
                react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [res], traces: (t) => [{ z: Array.from({ length: K }, (_, k) => post.filtered.map((r) => r[k])), x: idx, y: Array.from({ length: K }, (_, k) => `S${k}`),
                            type: "heatmap", zmin: 0, zmax: 1, colorscale: (0, theme_1.seqScale)(t), showscale: false, hovertemplate: "t=%{x} %{y}: %{z:.2f}<extra></extra>" }], layout: (t) => (0, theme_1.baseLayout)(t, { title: { text: "forward: filtered alpha_hat_t(k)", font: { size: 12 } }, hovermode: "closest", margin: { t: 30, l: 40 } }) }),
                react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [res], traces: (t) => [{ x: idx, y: post.beta.map((r) => Math.log(r[hi] / r[0])), type: "scatter", mode: "lines", line: { color: t.s[6], width: 1.2 }, name: "log beta ratio", hovertemplate: "%{y:.2f}<extra></extra>" }], layout: (t) => (0, theme_1.baseLayout)(t, { title: { text: "backward: log beta_t(crisis) / beta_t(calm)", font: { size: 12 } }, showlegend: false, margin: { t: 30 } }) })),
            react_1.default.createElement("p", { className: "note" },
                "True states recovered: filtered ",
                (0, data_1.fmtPct)(acc(post.filtered), 0),
                ", smoothed ",
                (0, data_1.fmtPct)(acc(post.gamma), 0),
                ", Viterbi ",
                (0, data_1.fmtPct)(accV, 0),
                " of days. Log-likelihood ",
                post.loglik.toFixed(2),
                " = sum of log c_t.")),
        react_1.default.createElement(ui_1.Card, { top: true, title: "3 \u00B7 Baum-Welch: learning the parameters" },
            react_1.default.createElement("div", { className: "controls" },
                react_1.default.createElement("button", { className: "btn primary", disabled: em.running, onClick: runEm }, "Fit by EM from a rough start"),
                react_1.default.createElement("span", { className: "note" }, em.status)),
            react_1.default.createElement("div", { className: "grid g2" },
                em.ll.length ? react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [em.ll], traces: (t) => [{ y: em.ll, x: em.ll.map((_, i) => i + 1), type: "scatter", mode: "lines+markers", line: { color: t.s[0], width: 2 }, marker: { size: 6 }, hovertemplate: "iteration %{x}: %{y:.2f}<extra></extra>" }], layout: (t) => (0, theme_1.baseLayout)(t, { xaxis: { title: { text: "EM iteration" } }, yaxis: { title: { text: "log-likelihood" } }, showlegend: false }) }) : react_1.default.createElement("div", null),
                em.fit && em.truth ? react_1.default.createElement(ui_1.Table, { head: ["State", "mu (true)", "mu (EM)", "sigma (true)", "sigma (EM)", "stay (true)", "stay (EM)"], numeric: [1, 2, 3, 4, 5, 6], rows: Array.from({ length: em.truth.A.length }, (_, k) => {
                        const tr = em.truth, f = em.fit;
                        return [`S${k}`, (0, data_1.fmt)(tr.mu[k], 3), (0, data_1.fmt)(f.mu[k], 3), (0, data_1.fmt)(Math.sqrt(tr.v[k]), 3), (0, data_1.fmt)(Math.sqrt(f.v[k]), 3), (0, data_1.fmt)(tr.A[k][k], 3), (0, data_1.fmt)(f.A[k][k], 3)];
                    }) }) : react_1.default.createElement("div", null)),
            react_1.default.createElement("div", { className: "math" }, "E-step: gamma_t(k), xi_t(i,j) by forward-backward      M-step: A_ij = sum xi / sum gamma,  mu_k, sigma_k^2 = weighted moments"))));
}

},
"src/views/overview": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.episodeShapes = episodeShapes;
exports.Overview = Overview;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const theme_1 = require("../theme");
function verdicts(B) {
    const out = [];
    if (B.E1) {
        const prim = B.E1.tests.filter((r) => r.primary);
        const ok = prim.length > 0 && prim.every((r) => (r.p_holm ?? r.p_one_sided) < 0.05);
        const mix = prim.filter((r) => r.benchmark === "iid_mixture");
        out.push(["Do regimes persist?", ok, `${ok ? "Yes" : "Not in every test"}: out of sample, the HMM's daily predictive log-likelihood beats a mixture without dynamics by ${mix.map((r) => `${(0, data_1.fmt)(r.mean_ll_gain_per_day, 3)} (${r.feature_set})`).join(", ")} nats a day.`]);
    }
    if (B.E2 && B.E2.primary) {
        const P = B.E2.primary;
        const good = P.filter((r) => r.p_holm < 0.05);
        out.push(["Do regime probabilities predict volatility?", good.length > 0, `${good.length ? `Better than EWMA in ${good.length} of 4 primary tests` : "Not better than a simple EWMA forecast"} (QLIKE differences ${P.map((r) => `${r.model.replace("HMM-", "")} h=${r.h}: ${(0, data_1.fmt)(r.mean_qlike_diff, 3)}`).join("; ")}; negative = HMM better).`]);
    }
    const E3t = B.E3_tests;
    if (E3t) {
        const prim = E3t.filter((r) => r.p_holm_primary !== null && r.p_holm_primary !== undefined);
        const sig = prim.filter((r) => r.p_holm_primary < 0.05 && r.diff > 0);
        out.push(["Do regime-aware allocations improve risk-adjusted returns?", sig.length > 0, `${sig.length ? `Yes for ${sig.map((r) => r.strategy).join(", ")}` : "No significant improvement over static 60/40"} (net Sharpe differences ${prim.map((r) => `${r.strategy} ${r.diff >= 0 ? "+" : ""}${(0, data_1.fmt)(r.diff, 2)}`).join(", ")}).`]);
    }
    if (B.E4) {
        const keys = Object.keys(B.E4.ari);
        const k = keys.find((x) => x.startsWith("CORE4-10y")) ?? keys[0];
        const a = (B.E4.ari[k] ?? []).filter((r) => r.b !== "full-sample").map((r) => r.ari);
        const m = a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN;
        out.push(["Are regimes stable across estimation windows?", null, `Partly. Mean adjusted Rand index between consecutive 10-year windows (${k.split("-")[0]}): ${(0, data_1.fmt)(m, 2)} (1 = identical classification); the BIC-preferred number of states changes from window to window.`]);
    }
    if (B.E5 && B.E5.anticipation) {
        const keys = Object.keys(B.E5.anticipation);
        const key = keys.find((x) => x.startsWith("daily-CORE4")) ?? keys[0];
        const a = (B.E5.anticipation[key] ?? []).find((r) => r.signal === "hmm_filtered_realtime");
        const auc = B.E5.auc_vs_rv21 ? B.E5.auc_vs_rv21[key] : undefined;
        if (a)
            out.push(["Does the model see crises before they happen?", a.anticipated > a.episodes / 2, `Real-time signal switched on by the market peak in ${a.anticipated} of ${a.episodes} drawdowns of 15%+ (median ${(0, data_1.daysRel)(a.median_days_vs_peak, "peak")}). As a predictor of a 10% fall within 63 days it is no better than 21-day realised volatility${auc ? ` (AUC difference ${(0, data_1.fmt)(auc.auc_diff, 2)})` : ""}.`]);
    }
    return out;
}
function episodeShapes(B, t, key) {
    const eps = (B.E5 && B.E5.episodes[key]) ?? [];
    return eps.map((e) => ({ type: "rect", xref: "x", yref: "paper", x0: e.peak, x1: e.trough, y0: 0, y1: 1, fillcolor: t.muted,
        opacity: 0.12, line: { width: 0 }, layer: "below" }));
}
function Hero({ sid }) {
    const { B, L } = (0, data_1.useCtx)();
    const t = (0, ui_1.useTheme)();
    const v = (0, data_1.currentView)(B, L, sid);
    const best = (0, data_1.argmax)(v.probs);
    const stressAt = (p) => p.reduce((s, x, k) => s + (v.mask[k] ? x : 0), 0);
    return (react_1.default.createElement("div", null,
        react_1.default.createElement("div", { className: "grid g3" },
            react_1.default.createElement("div", { className: "tile" },
                react_1.default.createElement("div", { className: "lab" }, "Stress probability"),
                react_1.default.createElement("div", { className: "hero" }, (0, data_1.fmtPct)(v.stress, 0))),
            react_1.default.createElement("div", { className: "tile" },
                react_1.default.createElement("div", { className: "lab" }, "Most likely regime"),
                react_1.default.createElement("div", { className: "val" }, v.labels[best]),
                react_1.default.createElement("div", { className: "note" },
                    (0, data_1.fmt)(v.vol[best], 0),
                    "% vol \u00B7 ",
                    (0, data_1.fmtPct)(v.probs[best], 0))),
            react_1.default.createElement("div", { className: "tile" },
                react_1.default.createElement("div", { className: "lab" }, "Expected stay"),
                react_1.default.createElement("div", { className: "val" },
                    (0, data_1.fmt)(v.dur[best], 0),
                    " days"),
                react_1.default.createElement("div", { className: "note" },
                    "1 / (1 - p",
                    react_1.default.createElement("sub", null, "kk"),
                    ")"))),
        react_1.default.createElement(ui_1.ProbBars, { style: { marginTop: 10 }, items: v.probs.map((p, k) => ({
                p, colour: (0, theme_1.bandColour)(t, v.vol[k]),
                label: react_1.default.createElement(react_1.default.Fragment, null,
                    v.labels[k],
                    /% vol/.test(v.labels[k]) ? null : react_1.default.createElement(react_1.default.Fragment, null,
                        " ",
                        react_1.default.createElement("span", { className: "note" },
                            "(",
                            (0, data_1.fmt)(v.vol[k], 0),
                            "% vol)"))),
            })) }),
        react_1.default.createElement("p", { className: "note" },
            v.live && v.fit ? `Live reading: parameters estimated on ${v.fit.date} from data to ${v.fit.train_end}. ` : "Fit on all data to the last close. ",
            "Forecast stress probability: ",
            ["1", "5", "21", "63"].map((h) => `${h}d ${(0, data_1.fmtPct)(stressAt(v.fc[h] ?? []), 0)}`).join(" · "),
            ".",
            " ",
            v.missing.length ? `Not yet published at this close (marginalised out): ${v.missing.map((c) => data_1.INPUT_NAMES[c] ?? c).join(", ")}; the next run recomputes this close with them. ` : "",
            "Labels are assigned after estimation from each regime's measured behaviour (rule table in the report).")));
}
function Overview() {
    const { B, L } = (0, data_1.useCtx)();
    const specs = Object.keys(B.current ?? {});
    const main = (0, data_1.mainSpec)(B);
    const [sid, setSid] = react_1.default.useState(main);
    const views = Object.fromEntries(specs.map((s) => [s, (0, data_1.currentView)(B, L, s)]));
    const st0 = specs.map((s) => views[s].stress);
    const split = st0.some((x) => x >= 0.5) && st0.some((x) => x < 0.5);
    const spread = st0.length ? Math.max(...st0) - Math.min(...st0) : 0;
    const regEnd = B.meta.as_of ?? "";
    const head = L ? ["Model", `Stress, live (${L.as_of})`, "Most likely regime (live)", `Stress, real-time (${regEnd})`, `Stress, full-sample (${regEnd})`]
        : ["Model", "Stress probability (full-sample)", "Most likely regime", "Stress probability (real-time)"];
    const rows = specs.map((s) => {
        const st = (B.current ?? {})[s], v = views[s], k = (0, data_1.argmax)(v.probs);
        const cells = [(0, data_1.specLabel)(B, s), (0, data_1.fmtPct)(v.stress, 0), `${(0, data_1.labVol)(v.labels[k], v.vol[k])} · ${(0, data_1.fmtPct)(v.probs[k], 0)}`,
            st.realtime_last ? (0, data_1.fmtPct)(st.realtime_last.stress, 0) : "-"];
        if (L)
            cells.push((0, data_1.fmtPct)(st.stress_probability_today, 0));
        return cells;
    });
    const rt = B.realtime ? B.realtime[main] : undefined;
    const lh = L && L.history ? L.history.specs[main] : undefined;
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Card, { title: `Regime probabilities at the close of ${views[sid] ? views[sid].as_of : ""}` },
                react_1.default.createElement("div", { className: "controls" },
                    react_1.default.createElement(ui_1.Select, { label: "Model", value: sid, onChange: setSid, options: specs.map((s) => [s, (0, data_1.specLabel)(B, s)]) })),
                react_1.default.createElement(Hero, { sid: sid })),
            react_1.default.createElement(ui_1.Card, { title: "What the pre-registered tests found (test period)" },
                react_1.default.createElement("div", null, verdicts(B).map(([q, ok, txt]) => (react_1.default.createElement("p", { key: q },
                    react_1.default.createElement(ui_1.Pill, { ok: ok, text: ok === null ? "descriptive" : ok ? "supported" : "not supported" }),
                    " ",
                    react_1.default.createElement("span", { className: "verdict" }, q),
                    react_1.default.createElement("br", null),
                    react_1.default.createElement("span", { className: "note" }, txt))))),
                react_1.default.createElement("p", { className: "note" },
                    "Test periods: 2013 to ",
                    regEnd,
                    " for SPY-based models, 1995-2026 for the 1926+ market series. Hypotheses and rules were pushed to GitHub before these numbers existed. Readings after ",
                    regEnd,
                    " are live and take no part in the tests."))),
        react_1.default.createElement(ui_1.Card, { top: true, title: `Today across models: ${split ? "they disagree" : spread > 0.25 ? "they differ in degree" : "they agree"}` },
            react_1.default.createElement(ui_1.Table, { head: head, rows: rows, numeric: L ? [1, 3, 4] : [1, 3] }),
            react_1.default.createElement("p", { className: "note" },
                L ? "Live: the walk-forward continued after the registered test, one close at a time (model re-estimated on the first trading day of each month on earlier data; inputs not yet published at a close are marginalised out). " : "",
                regEnd,
                ": the last day of the registered test, from the walk-forward model in force that day (real-time) and from a fit on all data to that day (full-sample).")),
        react_1.default.createElement(ui_1.Card, { top: true, title: "Real-time stress probability since 2013 (walk-forward, no look-ahead)" },
            rt ? react_1.default.createElement(ui_1.Plot, { deps: [main, L ? L.as_of : ""], traces: (t) => {
                    const tr = [{ x: rt.dates, y: (0, data_1.milli)(rt.stress), type: "scatter", mode: "lines", name: "registered test", line: { color: t.s[0], width: 1.5 }, hovertemplate: "%{x}: %{y:.0%}<extra></extra>" }];
                    if (L && L.history && lh) {
                        const xs = [], ys = [];
                        L.history.dates.forEach((d, i) => { const s = lh.stress[i]; if (s !== null && s !== undefined) {
                            xs.push(d);
                            ys.push(s / 1000);
                        } });
                        tr.push({ x: [rt.dates[rt.dates.length - 1], ...xs], y: [rt.stress[rt.stress.length - 1] / 1000, ...ys], type: "scatter", mode: "lines+markers", name: "live", marker: { size: 4 }, line: { color: t.s[1], width: 1.8 }, hovertemplate: "%{x}: %{y:.0%} (live)<extra></extra>" });
                    }
                    return tr;
                }, layout: (t) => {
                    const shapes = episodeShapes(B, t, `daily-${main}`);
                    if (lh)
                        shapes.push({ type: "line", xref: "x", yref: "paper", x0: regEnd, x1: regEnd, y0: 0, y1: 1, line: { color: t.muted, width: 1, dash: "dot" } });
                    return (0, theme_1.baseLayout)(t, { yaxis: { range: [0, 1], tickformat: ".0%" }, showlegend: !!lh, shapes });
                } }) : null,
            react_1.default.createElement("p", { className: "note" },
                "Probability mass on regimes with annualised equity volatility of 25% or more, computed each day with parameters re-estimated monthly on past data only. Shaded: drawdowns of 15% or more (peak to trough).",
                L ? react_1.default.createElement(react_1.default.Fragment, null,
                    " After the dotted line (",
                    regEnd,
                    "): live readings, recorded daily in ",
                    react_1.default.createElement("a", { href: `${data_1.REPO}/blob/main/results/live/ledger.csv` }, "the ledger"),
                    ".") : null))));
}

},
"src/views/portfolio": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.stratColour = exports.STRAT_INFO = exports.STRATS = void 0;
exports.Portfolio = Portfolio;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const theme_1 = require("../theme");
exports.STRATS = ["BH", "STATIC", "VOLTGT", "MOM", "R-RISK", "R-VOLTGT", "R-MV"]; // fixed colour slots 1..7
exports.STRAT_INFO = {
    BH: "Buy and hold 100% equity", STATIC: "Static 60/40 (equity/bonds; long history: 60% market, 40% cash)",
    VOLTGT: "60/40 scaled to 10% volatility (EWMA)", MOM: "12-month time-series momentum per sleeve",
    "R-RISK": "Regime de-risking: equity 60% - 40% x stress probability", "R-VOLTGT": "60/40 scaled to 10% volatility with the HMM's predictive covariance",
    "R-MV": "Mean-variance on the HMM's predictive moments (risk aversion 5)",
};
const stratColour = (t, s) => t.s[Math.max(0, exports.STRATS.indexOf(s))];
exports.stratColour = stratColour;
function statsWeekly(r) {
    const n = r.length;
    let w = 1, peak = 1, mdd = 0;
    const wealth = [];
    r.forEach((x) => { w *= 1 + x; peak = Math.max(peak, w); mdd = Math.min(mdd, w / peak - 1); wealth.push(w); });
    const mean = r.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(r.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1));
    return { cagr: Math.pow(w, 52 / n) - 1, vol: sd * Math.sqrt(52), sharpe: (mean / sd) * Math.sqrt(52), mdd, wealth };
}
function Portfolio() {
    const part = (0, data_1.usePart)("portfolio");
    const t = (0, ui_1.useTheme)();
    const E3 = part.data;
    const blocks = Object.keys(E3 ? E3.blocks : {});
    const prim = E3 ? E3.primary_block : undefined;
    const [b, setB] = react_1.default.useState(null);
    const [c, setC] = react_1.default.useState(E3?.costs_bps?.base ?? 5);
    if (!E3)
        return react_1.default.createElement(ui_1.Loading, { error: part.error, what: "the portfolio backtests" });
    const block = b ?? prim ?? blocks[0];
    const blk = E3.blocks[block];
    const wk = blk.weeks ?? [];
    const net = blk.weekly_net ?? {};
    const names = exports.STRATS.filter((s) => net[s]);
    const lo = E3.costs_bps?.base ?? 5, hi = E3.costs_bps?.high ?? 20;
    const series = {};
    for (const s of names) {
        const base = net[s], high = net[`${s}|high`] ?? base; // no "|high" series: the strategy does not trade
        series[s] = base.map((x, i) => x + ((c - lo) / (hi - lo)) * (high[i] - x));
    }
    const st = Object.fromEntries(names.map((s) => [s, statsWeekly(series[s])]));
    const S = blk.summary;
    const tests = E3.tests.filter((x) => x.block === block);
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Select, { label: "Experiment", value: block, onChange: setB, options: blocks.map((x) => [x, `${x}${x === prim ? " (primary)" : ""}`]) }),
            react_1.default.createElement(ui_1.Range, { label: "Cost per unit turnover", min: 0, max: 50, step: 1, value: c, onChange: setC, show: ` ${c} bp` })),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Card, { title: "Growth of 1 (log scale, net of costs)" },
                react_1.default.createElement(ui_1.Plot, { className: "chart tall", deps: [block, c], traces: (th) => names.map((s) => ({ x: wk, y: st[s].wealth, name: s, type: "scatter", mode: "lines",
                        line: { color: (0, exports.stratColour)(th, s), width: s.startsWith("R-") ? 2 : 1.4 }, hovertemplate: "%{y:.2f}" })), layout: (th) => (0, theme_1.baseLayout)(th, { yaxis: { type: "log" } }) })),
            react_1.default.createElement(ui_1.Card, { title: "Drawdown" },
                react_1.default.createElement(ui_1.Plot, { className: "chart tall", deps: [block, c], traces: (th) => names.map((s) => {
                        let w = 1, pk = 1;
                        return { x: wk, y: series[s].map((x) => { w *= 1 + x; pk = Math.max(pk, w); return w / pk - 1; }), name: s, type: "scatter", mode: "lines",
                            line: { color: (0, exports.stratColour)(th, s), width: s.startsWith("R-") ? 1.8 : 1.1 }, hovertemplate: "%{y:.0%}" };
                    }), layout: (th) => (0, theme_1.baseLayout)(th, { yaxis: { tickformat: ".0%" } }) }))),
        react_1.default.createElement(ui_1.Card, { top: true, title: "Strategies at the chosen cost (weekly figures)" },
            react_1.default.createElement(ui_1.Table, { head: ["Strategy", "", "CAGR", "Volatility", "Sharpe (raw)", "Max drawdown"], numeric: [2, 3, 4, 5], rows: names.map((s) => [react_1.default.createElement(react_1.default.Fragment, null,
                        react_1.default.createElement(ui_1.Swatch, { colour: (0, exports.stratColour)(t, s) }),
                        s), react_1.default.createElement("span", { className: "note" }, exports.STRAT_INFO[s]), (0, data_1.fmtPct)(st[s].cagr, 1), (0, data_1.fmtPct)(st[s].vol, 1), (0, data_1.fmt)(st[s].sharpe, 2), (0, data_1.fmtPct)(st[s].mdd, 1)]) }),
            react_1.default.createElement("p", { className: "note" },
                "Weekly net returns at ",
                lo,
                " and ",
                hi,
                " bp are interpolated linearly in the cost, and extrapolated beyond ",
                hi,
                " bp (exact day by day, approximate after weekly compounding). The official daily statistics and tests (Sharpe of returns in excess of cash) are below.")),
        react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Card, { title: "Official results (daily, excess of cash)" },
                react_1.default.createElement(ui_1.Table, { head: ["Strategy", "Sharpe base", "Sharpe high", "CAGR base", "Max DD", "Turnover / yr", "Cost / yr"], numeric: [1, 2, 3, 4, 5, 6], rows: names.map((s) => {
                        const a = S[`${s}|base`] ?? {}, h = S[`${s}|high`] ?? {};
                        return [s, (0, data_1.fmt)(a.sharpe_excess, 2), (0, data_1.fmt)(h.sharpe_excess, 2), (0, data_1.fmtPct)(a.cagr, 1), (0, data_1.fmtPct)(a.max_drawdown, 1), (0, data_1.fmt)(a.turnover_ann, 1), `${(0, data_1.fmt)((a.cost_ann ?? 0) * 1e4, 0)} bp`];
                    }) })),
            react_1.default.createElement(ui_1.Card, { title: "Sharpe ratio differences (stationary bootstrap)" },
                react_1.default.createElement(ui_1.Table, { head: ["Strategy", "vs", "Delta Sharpe", "90% interval", "p (one-sided)", "Holm (primary)"], numeric: [2, 4, 5], rows: tests.map((x) => [x.strategy, x.benchmark, (0, data_1.fmt)(x.diff, 3), `${(0, data_1.fmt)(x.ci90[0], 2)} to ${(0, data_1.fmt)(x.ci90[1], 2)}`, (0, data_1.fmt)(x.p, 3),
                        x.p_holm_primary !== null && x.p_holm_primary !== undefined ? (0, data_1.fmt)(x.p_holm_primary, 3) : ""]) })))));
}

},
"src/views/regimes": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Regimes = Regimes;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const theme_1 = require("../theme");
const hmm_1 = require("../engine/hmm");
/** K state arrays (thousandths) -> 4 volatility-band arrays (probabilities). */
function bandsFromStates(P, vol) {
    const n = P[0].length, out = theme_1.BANDS.map(() => new Array(n).fill(0));
    P.forEach((arr, k) => { const b = Math.max(0, (0, theme_1.bandOf)(vol[k])); for (let i = 0; i < n; i++)
        out[b][i] += arr[i] / 1000; });
    return out;
}
function Durations({ f, k }) {
    const d = (f.sojourns[String(k)] ?? []).filter((x) => x > 0);
    const p = f.transmat[k][k], dmax = Math.max(10, Math.min(120, Math.ceil(d.length ? Math.max(...d) : 40)));
    const counts = new Array(dmax).fill(0);
    d.forEach((x) => { if (x <= dmax)
        counts[x - 1]++; });
    const n = d.length || 1;
    const xs = Array.from({ length: dmax }, (_, i) => i + 1);
    return react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [f, k], traces: (t) => [
            { x: xs, y: counts.map((c) => c / n), type: "bar", name: `observed spells (${d.length})`, marker: { color: t.s[0] }, hovertemplate: "%{x} days: %{y:.1%}<extra></extra>" },
            { x: xs, y: (0, hmm_1.durationPmf)(p, dmax), type: "scatter", mode: "lines", name: "geometric", line: { color: t.s[1], width: 2 }, hovertemplate: "%{y:.1%}<extra></extra>" }
        ], layout: (t) => (0, theme_1.baseLayout)(t, { xaxis: { title: { text: "spell length, trading days" } }, yaxis: { tickformat: ".0%" }, bargap: 0.15, hovermode: "closest" }) });
}
function Assets({ sid, st }) {
    const [w, setW] = react_1.default.useState("smoothed");
    const [meas, setMeas] = react_1.default.useState("mean_ann_pct");
    const [cs, setCs] = react_1.default.useState("0");
    const perf = w === "smoothed" ? st.asset_performance_smoothed : st.asset_performance_realtime_next_day;
    const states = Object.keys(perf), assets = Object.keys(perf[states[0]] ?? {});
    const z = assets.map((a) => states.map((k) => { const s = perf[k][a]; return s ? s[meas] : null; }));
    const flat = z.reduce((acc, r) => acc.concat(r.filter((v) => v !== null)), []);
    const m = flat.length ? Math.max(...flat.map(Math.abs)) : 1;
    const div = meas !== "vol_ann_pct";
    const C = st.correlations_smoothed[cs];
    const names = (st.correlations_smoothed.assets ?? []);
    return (react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
        react_1.default.createElement(ui_1.Card, { title: `Asset performance by regime (${sid})` },
            react_1.default.createElement("div", { className: "controls" },
                react_1.default.createElement(ui_1.Select, { label: "Weights", value: w, onChange: setW, options: [["smoothed", "smoothed (description)"], ["realtime", "real-time filter, next-day returns"]] }),
                react_1.default.createElement(ui_1.Select, { label: "Measure", value: meas, onChange: (v) => setMeas(v), options: [["mean_ann_pct", "mean, % a year"], ["vol_ann_pct", "volatility, % a year"], ["sharpe_like", "mean / volatility"]] })),
            react_1.default.createElement(ui_1.Plot, { className: "chart tall", deps: [sid, w, meas], traces: (t) => [{ z, x: states.map((k) => `S${k}`), y: assets, type: "heatmap", zmin: div ? -m : 0, zmax: m,
                        colorscale: div ? (0, theme_1.divScale)(t) : (0, theme_1.seqScale)(t), texttemplate: "%{z:.1f}", textfont: { size: 9 }, hovertemplate: "%{y} in %{x}: %{z:.2f}<extra></extra>", colorbar: { thickness: 10 } }], layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { autorange: "reversed" }, hovermode: "closest", margin: { l: 50, r: 10, t: 10, b: 30 } }) })),
        react_1.default.createElement(ui_1.Card, { title: "Correlations within a regime" },
            react_1.default.createElement("div", { className: "controls" },
                react_1.default.createElement(ui_1.Select, { label: "State", value: cs, onChange: setCs, options: st.labels.map((l, k) => [String(k), `S${k} ${l.label}`]) })),
            C && C.length ? react_1.default.createElement(ui_1.Plot, { className: "chart tall", deps: [sid, cs], traces: (t) => [{ z: C, x: names, y: names, type: "heatmap", zmin: -1, zmax: 1, colorscale: (0, theme_1.divScale)(t),
                        texttemplate: "%{z:.2f}", textfont: { size: 9 }, hovertemplate: "%{y} vs %{x}: %{z:.2f}<extra></extra>", colorbar: { thickness: 10 } }], layout: (t) => (0, theme_1.baseLayout)(t, { yaxis: { autorange: "reversed" }, hovermode: "closest", margin: { l: 50, r: 10, t: 10, b: 50 } }) }) : null)));
}
function Regimes() {
    const { B } = (0, data_1.useCtx)();
    const ks = (0, data_1.usePart)("ksweep");
    const t = (0, ui_1.useTheme)();
    const [fs, setFs] = react_1.default.useState("CORE4");
    const [K, setK] = react_1.default.useState((B.meta.selected && B.meta.selected.CORE4) || 4);
    const [view, setView] = react_1.default.useState("smoothed");
    const [stateSel, setStateSel] = react_1.default.useState(null);
    const controls = (react_1.default.createElement("div", { className: "controls" },
        react_1.default.createElement(ui_1.Select, { label: "Features", value: fs, onChange: setFs, options: [["CORE4", "CORE4 (SPY, VIX, 10y yield, credit spread)"], ["EQ1", "EQ1 (SPY only)"]] }),
        react_1.default.createElement(ui_1.Range, { label: "States", min: 2, max: 10, step: 1, value: K, onChange: setK, show: ` ${K}` }),
        react_1.default.createElement(ui_1.Select, { label: "View", value: view, onChange: (v) => setView(v), options: [["smoothed", "smoothed (hindsight, full sample)"], ["filtered", "filtered (full-sample parameters)"]] })));
    const blk = ks.data ? ks.data[fs] : undefined;
    const f = blk ? blk.fits[String(K)] : undefined;
    if (!blk || !f)
        return react_1.default.createElement(react_1.default.Fragment, null,
            controls,
            react_1.default.createElement(ui_1.Loading, { error: ks.error, what: "the full-sample fits" }));
    const k = stateSel !== null && stateSel < f.vol.length ? stateSel : f.vol.length - 1;
    const sh = f.weight.reduce((s, x) => s + x, 0) || 1;
    const names = f.vol.map((v, i) => `S${i} (${v.toFixed(0)}%)`);
    const rows = (B.model_selection && B.model_selection.final ? B.model_selection.final : []).filter((r) => r.feature_set === fs);
    const kx = rows.map((r) => r.K);
    const vline = (col) => [{ type: "line", x0: K, x1: K, yref: "paper", y0: 0, y1: 1, line: { color: col, width: 1 } }];
    const sid = `${fs}-G${K}`, st = B.current ? B.current[sid] : undefined;
    return (react_1.default.createElement(react_1.default.Fragment, null,
        controls,
        react_1.default.createElement(ui_1.Card, { title: `${fs} with ${K} states: probability by volatility band (${view})` },
            react_1.default.createElement(ui_1.Plot, { className: "chart tall", deps: [fs, K, view], traces: (th) => bandsFromStates(f[view], f.vol).map((y, b) => ({ x: blk.dates, y, type: "scatter", mode: "lines",
                    stackgroup: "one", name: theme_1.BANDS[b].name, line: { width: 0, color: th.bands[b] }, fillcolor: th.bands[b], hovertemplate: "%{y:.0%}" })), layout: (th) => (0, theme_1.baseLayout)(th, { yaxis: { range: [0, 1], tickformat: ".0%" } }) }),
            react_1.default.createElement("p", { className: "note" }, "Each state is placed in a band by its annualised equity volatility; shades darken with volatility. Fits on 1993-2026 data; this is a description of history - the real-time view is in Replay and Overview.")),
        react_1.default.createElement(ui_1.Card, { top: true, title: "States, sorted by volatility" },
            react_1.default.createElement(ui_1.Table, { head: ["State", "Label (rule-based)", "Vol, % a year", "Mean, % a year", "Stay prob.", "Expected stay, days", "Share of days", "Stress"], numeric: [2, 3, 4, 5, 6], rows: f.vol.map((v, i) => [react_1.default.createElement(react_1.default.Fragment, null,
                        react_1.default.createElement(ui_1.Swatch, { colour: (0, theme_1.bandColour)(t, v) }),
                        "S",
                        i), react_1.default.createElement(react_1.default.Fragment, null,
                        f.labels[i],
                        react_1.default.createElement("br", null),
                        react_1.default.createElement("span", { className: "note" }, f.rules[i])), (0, data_1.fmt)(v, 1), (0, data_1.fmt)(f.mean[i], 1), (0, data_1.fmt)(f.transmat[i][i], 4), (0, data_1.fmt)(f.duration[i], 1), (0, data_1.fmtPct)(f.weight[i] / sh, 1), f.stress_mask[i] ? "yes" : ""]) })),
        react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Card, { title: "Transition matrix  P(next state | current state)" },
                react_1.default.createElement(ui_1.Plot, { deps: [fs, K], traces: (th) => [{ z: f.transmat, x: names, y: names, type: "heatmap", zmin: 0, zmax: 1, colorscale: (0, theme_1.seqScale)(th),
                            texttemplate: "%{z:.3f}", textfont: { size: 10 }, hovertemplate: "from %{y} to %{x}: %{z:.4f}<extra></extra>", showscale: false }], layout: (th) => (0, theme_1.baseLayout)(th, { yaxis: { autorange: "reversed", title: { text: "from" } }, xaxis: { title: { text: "to" }, side: "top" }, hovermode: "closest", margin: { l: 90, r: 10, t: 40, b: 10 } }) })),
            react_1.default.createElement(ui_1.Card, { title: "Time spent in a regime" },
                react_1.default.createElement("div", { className: "controls" },
                    react_1.default.createElement(ui_1.Select, { label: "State", value: String(k), onChange: (v) => setStateSel(Number(v)), options: names.map((n, i) => [String(i), `${n} ${f.labels[i]}`]) })),
                react_1.default.createElement(Durations, { f: f, k: k }),
                react_1.default.createElement("p", { className: "note" },
                    "Bars: lengths of completed spells in the Viterbi path. Line: the geometric law a first-order chain implies, Pr(D = d) = (1 - p) p",
                    react_1.default.createElement("sup", null, "d-1"),
                    "."))),
        react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Card, { title: "Information criteria (training fit, test period 2013+)" }, rows.length ? react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [fs, K], traces: (th) => [
                    { x: kx, y: rows.map((r) => r.bic), name: "BIC", type: "scatter", mode: "lines+markers", line: { color: th.s[0], width: 2 }, marker: { size: 8 } },
                    { x: kx, y: rows.map((r) => r.aic), name: "AIC", type: "scatter", mode: "lines+markers", line: { color: th.s[1], width: 2 }, marker: { size: 8 } }
                ], layout: (th) => (0, theme_1.baseLayout)(th, { xaxis: { dtick: 1, title: { text: "states K" } }, shapes: vline(th.axis) }) }) : null),
            react_1.default.createElement(ui_1.Card, { title: "Out-of-sample predictive log-likelihood per day" },
                rows.length ? react_1.default.createElement(ui_1.Plot, { className: "chart short", deps: [fs, K], traces: (th) => [
                        { x: kx, y: rows.map((r) => r.oos_wf_ll_per_day), name: "walk-forward", type: "scatter", mode: "lines+markers", line: { color: th.s[0], width: 2 }, marker: { size: 8 } },
                        { x: kx, y: rows.map((r) => r.oos_fixed_ll_per_day), name: "fixed parameters", type: "scatter", mode: "lines+markers", line: { color: th.s[1], width: 2 }, marker: { size: 8 } }
                    ], layout: (th) => (0, theme_1.baseLayout)(th, { xaxis: { dtick: 1, title: { text: "states K" } }, shapes: vline(th.axis) }) }) : null,
                react_1.default.createElement("p", { className: "note" }, "Higher is better. Walk-forward: re-estimated monthly; fixed: parameters from 1993-2012 held fixed."))),
        st ? react_1.default.createElement(Assets, { key: sid, sid: sid, st: st })
            : react_1.default.createElement("p", { className: "note", style: { marginTop: 14 } },
                "Asset performance and correlations by regime are computed for the four pre-registered models (",
                Object.keys(B.current ?? {}).join(", "),
                "). Pick one of them to see them.")));
}

},
"src/views/replay": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Replay = Replay;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const theme_1 = require("../theme");
const overview_1 = require("./overview");
/** Index of the first session in each half month: the replay slider moves in half-month steps. */
function halfMonths(dates) {
    const out = [];
    let last = "";
    dates.forEach((d, i) => { const wk = d.slice(0, 8) + (Number(d.slice(8)) < 15 ? "a" : "b"); if (wk !== last) {
        out.push(i);
        last = wk;
    } });
    return out;
}
function Replay() {
    const { B } = (0, data_1.useCtx)();
    const ks = (0, data_1.usePart)("ksweep");
    const t = (0, ui_1.useTheme)();
    const ids = Object.keys(B.realtime ?? {});
    const [sid, setSid] = react_1.default.useState(ids[0]);
    const rt = (B.realtime ?? {})[sid];
    const steps = react_1.default.useMemo(() => halfMonths(rt.dates), [rt]);
    const [pos, setPos] = react_1.default.useState(() => Math.floor(steps.length * 0.55));
    const [playing, setPlaying] = react_1.default.useState(false);
    const p = Math.min(pos, steps.length - 1);
    react_1.default.useEffect(() => { if (playing && p >= steps.length - 1)
        setPlaying(false); }, [playing, p, steps.length]);
    react_1.default.useEffect(() => {
        if (!playing)
            return undefined;
        const id = setInterval(() => setPos((x) => x + 1), 120);
        return () => clearInterval(id);
    }, [playing]);
    const i = steps[p] ?? rt.dates.length - 1, date = rt.dates[i];
    const [fs, K] = sid.split("-G");
    const kf = ks.data && ks.data[fs] ? ks.data[fs].fits[K] : undefined;
    const kd = ks.data && ks.data[fs] ? ks.data[fs].dates : undefined;
    const hind = react_1.default.useMemo(() => (kf && kd ? kd.map((_, j) => kf.smoothed.reduce((s, arr, k) => s + (kf.stress_mask[k] ? arr[j] / 1000 : 0), 0)) : null), [kf, kd]);
    const fit = rt.fits[rt.fit_id[i]];
    const probs = rt.probs.map((a) => a[i] / 1000);
    const play = () => {
        if (playing) {
            setPlaying(false);
            return;
        }
        if (p >= steps.length - 1)
            setPos(0);
        setPlaying(true);
    };
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Select, { label: "Model", value: sid, onChange: (v) => { setSid(v); setPlaying(false); }, options: ids.map((s) => [s, (0, data_1.specLabel)(B, s)]) }),
            react_1.default.createElement(ui_1.Range, { label: "Date", wide: true, min: 0, max: steps.length - 1, step: 1, value: p, onChange: setPos, show: ` ${date}` }),
            react_1.default.createElement("button", { className: "btn primary", onClick: play }, playing ? "Pause" : "Play")),
        react_1.default.createElement(ui_1.Card, { title: "What the model knew then vs what it says with hindsight" },
            react_1.default.createElement(ui_1.Plot, { className: "chart tall", deps: [sid, i, hind], traces: (th) => {
                    const tr = [{ x: rt.dates.slice(0, i + 1), y: (0, data_1.milli)(rt.stress.slice(0, i + 1)), name: "real-time (filtered, walk-forward)", type: "scatter", mode: "lines", line: { color: th.s[0], width: 1.6 }, hovertemplate: "%{y:.0%}" }];
                    if (hind && kd)
                        tr.push({ x: kd, y: hind, name: "hindsight (smoothed, full sample)", type: "scatter", mode: "lines", line: { color: th.s[1], width: 1.2 }, hovertemplate: "%{y:.0%}" });
                    return tr;
                }, layout: (th) => (0, theme_1.baseLayout)(th, { yaxis: { range: [0, 1], tickformat: ".0%", title: { text: "stress probability" } }, xaxis: { range: [rt.dates[0], rt.dates[rt.dates.length - 1]] },
                    shapes: [...(0, overview_1.episodeShapes)(B, th, `daily-${sid}`), { type: "line", x0: date, x1: date, yref: "paper", y0: 0, y1: 1, line: { color: th.ink, width: 1 } }] }) }),
            react_1.default.createElement("p", { className: "note" }, "Real-time: filtered probability with parameters re-estimated monthly on past data. Hindsight: smoothed probability from one fit on 1993-2026 data - it uses the future, which is why it switches earlier and more cleanly.")),
        react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Card, { title: `Real-time regime probabilities on ${date}` },
                react_1.default.createElement(ui_1.ProbBars, { digits: 0, items: probs.map((q, k) => ({ p: q, colour: (0, theme_1.bandColour)(t, fit.eq_vol_ann[k]),
                        label: react_1.default.createElement(react_1.default.Fragment, null,
                            "S",
                            k,
                            " ",
                            react_1.default.createElement("span", { className: "note" },
                                "(",
                                (0, data_1.fmt)(fit.eq_vol_ann[k], 0),
                                "% vol)")) })) }),
                react_1.default.createElement("p", { className: "note" },
                    "Stress probability ",
                    (0, data_1.fmtPct)(rt.stress[i] / 1000, 0),
                    ".")),
            react_1.default.createElement(ui_1.Card, { title: "Parameters in force on that day" },
                react_1.default.createElement("p", { className: "note" },
                    "Estimated on data up to ",
                    fit.date,
                    " (re-estimated on the first trading day of each month)."),
                react_1.default.createElement(ui_1.Table, { head: ["State", "Vol, % a year", "Mean, % a year", "Stay prob.", "Stress"], numeric: [1, 2, 3], rows: fit.eq_vol_ann.map((v, k) => [`S${k}`, (0, data_1.fmt)(v, 1), (0, data_1.fmt)(fit.eq_mean_ann[k], 1), (0, data_1.fmt)(fit.persistence[k], 4), fit.stress_mask[k] ? "yes" : ""]) })))));
}

}
};
var X = {"react": function(){ return window.React; }, "react-dom": function(){ return window.ReactDOM; },
         "react-dom/client": function(){ return window.ReactDOM; }};
var C = {};
function res(from, req) {
  if (X[req]) return req;
  var base = from.split('/'); base.pop();
  req.split('/').forEach(function(s){ if (s === '..') base.pop(); else if (s !== '.') base.push(s); });
  var id = base.join('/');
  if (M[id]) return id;
  if (M[id + '/index']) return id + '/index';
  throw new Error('module not found: ' + req + ' from ' + from);
}
function load(id) {
  if (X[id]) return X[id]();
  if (C[id]) return C[id].exports;
  var m = {exports: {}}; C[id] = m;
  M[id](function(r){ return load(res(id, r)); }, m, m.exports);
  return m.exports;
}

var host = document.getElementById("mro-terminal");
var base = (host && host.getAttribute("data-base")) || "./";
function need(present, file) {
  if (present) return Promise.resolve();
  return new Promise(function(ok, fail) {
    var s = document.createElement("script");
    s.src = base + "vendor/" + file + "?v=717b4e3fe0";
    s.onload = function(){ ok(); };
    s.onerror = function(){ fail(new Error("could not load " + file)); };
    document.head.appendChild(s);
  });
}
Promise.all([
  need(window.React, "react.production.min.js").then(function(){ return need(window.ReactDOM, "react-dom.production.min.js"); }),
  need(window.Plotly, "plotly-cartesian.min.js")
]).then(function(){ load("src/main"); }, function(e){
  if (host) { host.textContent = ""; var p = document.createElement("p"); p.className = "loading";
    p.textContent = "Could not load the terminal (" + e.message + ")."; host.appendChild(p); }
});

})();
