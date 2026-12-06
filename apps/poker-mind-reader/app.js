(function(){
var M = {
"src/app": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.App = App;
const react_1 = __importDefault(require("react"));
const data_1 = require("./data");
const ui_1 = require("./components/ui");
const overview_1 = require("./views/overview");
const lab_1 = require("./views/lab");
const real_1 = require("./views/real");
const replay_1 = require("./views/replay");
const strategy_1 = require("./views/strategy");
const mathlab_1 = require("./views/mathlab");
const experiments_1 = require("./views/experiments");
const TABS = [
    ["overview", "Overview"], ["lab", "Opponent lab"], ["real", "Real players"], ["replay", "Hand replay"],
    ["strategy", "Strategy"], ["math", "Mathematics"], ["experiments", "Experiments"],
];
function useHashTab() {
    const read = () => {
        const h = location.hash.replace("#", "");
        return TABS.some(([k]) => k === h) ? h : "overview";
    };
    const [tab, setTab] = react_1.default.useState(read);
    react_1.default.useEffect(() => {
        const on = () => setTab(read());
        window.addEventListener("hashchange", on);
        return () => window.removeEventListener("hashchange", on);
    }, []);
    return [tab, (t) => { location.hash = t; setTab(t); }];
}
function App() {
    const [tab, setTab] = useHashTab();
    const { data: meta, error } = (0, ui_1.useData)(() => (0, data_1.load)("meta.json"));
    return (react_1.default.createElement("div", { className: "shell" },
        react_1.default.createElement("header", { className: "top" },
            react_1.default.createElement("div", { className: "brand" },
                "OPPONENT MIND READER ",
                react_1.default.createElement("span", null, "\u00B7 Bayesian and hidden-Markov opponent modelling")),
            react_1.default.createElement("div", { className: "meta" }, meta ? `v${meta.version} · ${meta.model_version} · data ${meta.generated.slice(0, 10)}` : "")),
        react_1.default.createElement("nav", { className: "tabs", role: "tablist" }, TABS.map(([k, label]) => (react_1.default.createElement("button", { key: k, role: "tab", "aria-selected": tab === k, className: tab === k ? "on" : "", onClick: () => setTab(k) }, label)))),
        !meta ? react_1.default.createElement(ui_1.Loading, { error: error }) : (react_1.default.createElement("main", null,
            tab === "overview" && react_1.default.createElement(overview_1.Overview, { meta: meta, go: setTab }),
            tab === "lab" && react_1.default.createElement(lab_1.Lab, null),
            tab === "real" && react_1.default.createElement(real_1.RealData, null),
            tab === "replay" && react_1.default.createElement(replay_1.Replay, null),
            tab === "strategy" && react_1.default.createElement(strategy_1.Strategy, null),
            tab === "math" && react_1.default.createElement(mathlab_1.MathLab, null),
            tab === "experiments" && react_1.default.createElement(experiments_1.Experiments, { meta: meta }))),
        react_1.default.createElement("footer", { className: "foot" },
            "Code, tutorials and every result file: ",
            react_1.default.createElement("a", { href: "https://github.com/RasmusCodes/poker-opponent-mind-reader", target: "_blank", rel: "noreferrer" }, "github.com/RasmusCodes/poker-opponent-mind-reader"),
            ". Real hands: PHH dataset (University of Toronto Computer Poker Research Group, MIT licence). This is poker research, not an investment signal.")));
}

},
"src/components/ui": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Plot = Plot;
exports.Panel = Panel;
exports.Kpi = Kpi;
exports.KindBadge = KindBadge;
exports.Verdict = Verdict;
exports.Table = Table;
exports.TableView = TableView;
exports.Slider = Slider;
exports.Select = Select;
exports.Legend = Legend;
exports.useData = useData;
exports.Loading = Loading;
exports.download = download;
exports.toCSV = toCSV;
exports.Card = Card;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const theme_1 = require("../theme");
function Plot(props) {
    const ref = react_1.default.useRef(null);
    const tick = (0, theme_1.useThemeTick)();
    react_1.default.useEffect(() => {
        const el = ref.current;
        if (!el)
            return;
        const c = (0, theme_1.readColors)();
        void Plotly.react(el, props.data(c), (0, theme_1.baseLayout)(c, props.layout ? props.layout(c) : {}), { displayModeBar: false, responsive: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick, ...props.deps]);
    react_1.default.useEffect(() => () => { if (ref.current)
        Plotly.purge(ref.current); }, []);
    return react_1.default.createElement("div", { ref: ref, style: { height: props.height ?? 300, width: "100%" } });
}
function Panel(props) {
    return (react_1.default.createElement("div", { className: "panel" },
        react_1.default.createElement("div", { className: "ph" },
            react_1.default.createElement("span", { className: "pt" }, props.title),
            props.right),
        props.sub ? react_1.default.createElement("div", { className: "ps", style: { marginBottom: 6 } }, props.sub) : null,
        props.children));
}
function Kpi(props) {
    return react_1.default.createElement("div", { className: "panel kpi" },
        react_1.default.createElement("span", { className: "l" }, props.label),
        react_1.default.createElement("span", { className: "v" }, props.value),
        props.note ? react_1.default.createElement("span", { className: "ps" }, props.note) : null);
}
function KindBadge({ kind }) {
    const map = {
        synthetic: ["syn", "Synthetic"], historical: ["hist", "Historical"], "historical-oos": ["hist", "Historical · out of sample"],
        analytic: ["ana", "Analytic"],
    };
    const [cls, label] = map[kind] ?? ["", kind];
    return react_1.default.createElement("span", { className: `badge ${cls}` }, label);
}
// one verdict ("supported") or several ("H7 supported; H8 not supported"): green only if every part is supported
const verdictClass = (part) => part.includes("opposite") ? "opp" : part.includes("not ") ? "no" : part.includes("supported") ? "yes" : part.includes("exploratory") ? "exp" : "no";
function Verdict({ v }) {
    if (!v)
        return null;
    const parts = v.toLowerCase().split(";").map((p) => verdictClass(p.trim()));
    const cls = parts.every((c) => c === "yes") ? "yes" : parts.includes("opp") ? "opp" : parts.every((c) => c === "exp") ? "exp" : "no";
    return react_1.default.createElement("span", { className: `verdict ${cls}` }, v);
}
function Table(props) {
    const rows = props.max ? props.rows.slice(0, props.max) : props.rows;
    return (react_1.default.createElement("div", { className: "scroll" },
        react_1.default.createElement("table", { className: "t" },
            react_1.default.createElement("thead", null,
                react_1.default.createElement("tr", null, props.cols.map((c) => react_1.default.createElement("th", { key: c.key, className: c.num ? "n" : "" }, c.label)))),
            react_1.default.createElement("tbody", null, rows.map((r, i) => (react_1.default.createElement("tr", { key: i, className: (props.onRow ? "click " : "") + (props.selected === i ? "sel" : ""), onClick: () => props.onRow && props.onRow(r, i) }, props.cols.map((c) => react_1.default.createElement("td", { key: c.key, className: c.num ? "n" : "" }, c.render ? c.render(r) : (0, data_1.fmt)(r[c.key], c.digits ?? 3))))))))));
}
/** A collapsible table view under a chart: the accessible alternative to reading values off colours. */
function TableView(props) {
    return react_1.default.createElement("details", { className: "tbl" },
        react_1.default.createElement("summary", null, props.label ?? "Show the numbers"),
        react_1.default.createElement(Table, { rows: props.rows, cols: props.cols }));
}
function Slider(props) {
    return (react_1.default.createElement("div", { className: "ctl" },
        react_1.default.createElement("label", null, props.label),
        react_1.default.createElement("input", { type: "range", min: props.min, max: props.max, step: props.step, value: props.value, onChange: (e) => props.onChange(Number(e.target.value)) }),
        react_1.default.createElement("span", { className: "val" }, props.show ? props.show(props.value) : props.value)));
}
function Select(props) {
    return (react_1.default.createElement("div", { className: "ctl" },
        react_1.default.createElement("label", null, props.label),
        react_1.default.createElement("select", { value: props.value, onChange: (e) => props.onChange(e.target.value) }, props.options.map(([v, l]) => react_1.default.createElement("option", { key: v, value: v }, l)))));
}
function Legend(props) {
    return react_1.default.createElement("div", { className: "legend" }, props.items.map(([label, color]) => react_1.default.createElement("span", { key: label },
        react_1.default.createElement("i", { style: { background: color } }),
        label)));
}
function useData(loader) {
    const [state, setState] = react_1.default.useState({ data: null, error: null });
    react_1.default.useEffect(() => {
        let live = true;
        loader().then((d) => live && setState({ data: d, error: null })).catch((e) => live && setState({ data: null, error: e.message }));
        return () => { live = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return state;
}
function Loading({ error }) {
    return error ? react_1.default.createElement("div", { className: "err" },
        "Could not load data: ",
        error) : react_1.default.createElement("div", { className: "boot" }, "Loading\u2026");
}
function download(name, text, type = "application/json") {
    const blob = new Blob([text], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function toCSV(rows) {
    if (!rows.length)
        return "";
    const cols = [];
    rows.forEach((r) => Object.keys(r).forEach((k) => { if (!cols.includes(k))
        cols.push(k); }));
    const esc = (v) => {
        const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}
const SUIT = { c: "♣", d: "♦", h: "♥", s: "♠" };
function Card({ c }) {
    if (!c)
        return react_1.default.createElement("span", { className: "card back" }, "?");
    const red = c[1] === "h" || c[1] === "d";
    return react_1.default.createElement("span", { className: `card ${red ? "r" : "b"}` },
        c[0],
        SUIT[c[1]] ?? c[1]);
}

},
"src/data": function(require, module, exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signed = exports.pct = exports.fmt = void 0;
exports.load = load;
const cache = new Map();
function load(name) {
    let p = cache.get(name);
    if (!p) {
        p = fetch(`data/${name}`).then((r) => {
            if (!r.ok)
                throw new Error(`${name}: HTTP ${r.status}`);
            return r.json();
        });
        cache.set(name, p);
    }
    return p;
}
const fmt = (v, d = 3) => {
    if (v === null || v === undefined || v === "")
        return "–";
    if (typeof v === "number") {
        if (!isFinite(v))
            return "–";
        if (Math.abs(v) >= 1000)
            return v.toLocaleString("en-US", { maximumFractionDigits: 0 });
        return v.toFixed(d);
    }
    return String(v);
};
exports.fmt = fmt;
const pct = (v, d = 1) => (v === null || v === undefined || !isFinite(v) ? "–" : `${(100 * v).toFixed(d)}%`);
exports.pct = pct;
const signed = (v, d = 4) => (v >= 0 ? "+" : "") + v.toFixed(d);
exports.signed = signed;

},
"src/engine/beta": function(require, module, exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reliability = exports.betaLogEvidence = exports.betaUpdate = exports.betaVar = exports.betaMean = void 0;
exports.betaInterval = betaInterval;
exports.betaPdfGrid = betaPdfGrid;
exports.dirichletSummary = dirichletSummary;
// Beta-Binomial and Dirichlet helpers (see src/mindreader/bayes/beta_binomial.py, dirichlet.py).
const special_1 = require("./special");
const betaMean = (d) => d.a / (d.a + d.b);
exports.betaMean = betaMean;
const betaVar = (d) => {
    const s = d.a + d.b;
    return (d.a * d.b) / (s * s * (s + 1));
};
exports.betaVar = betaVar;
const betaUpdate = (d, k, n) => ({ a: d.a + k, b: d.b + n - k });
exports.betaUpdate = betaUpdate;
function betaInterval(d, level = 0.9) {
    const lo = (1 - level) / 2;
    return [(0, special_1.betaPpf)(lo, d.a, d.b), (0, special_1.betaPpf)(1 - lo, d.a, d.b)];
}
/** Density on a grid of n points in (0, 1). */
function betaPdfGrid(d, n = 201) {
    const x = [], y = [];
    for (let i = 0; i < n; i++) {
        const v = (i + 0.5) / n;
        x.push(v);
        y.push(Math.exp((0, special_1.betaLogPdf)(v, d.a, d.b)));
    }
    return { x, y };
}
/** log P(sequence with k successes in n) under a Beta prior (the marginal likelihood, ordered). */
const betaLogEvidence = (d, k, n) => (0, special_1.logBeta)(d.a + k, d.b + n - k) - (0, special_1.logBeta)(d.a, d.b);
exports.betaLogEvidence = betaLogEvidence;
/** Expected split-half reliability of raw frequencies over n trials when players' rates follow the prior. */
const reliability = (n, d) => n / (n + d.a + d.b);
exports.reliability = reliability;
/** Dirichlet posterior mean and per-component equal-tailed intervals (each marginal is a Beta). */
function dirichletSummary(alpha, level = 0.9) {
    const a0 = alpha.reduce((s, v) => s + v, 0);
    const mean = alpha.map((v) => v / a0);
    const lo = [], hi = [];
    alpha.forEach((v) => {
        const [l, h] = betaInterval({ a: v, b: a0 - v }, level);
        lo.push(l);
        hi.push(h);
    });
    return { mean, lo, hi };
}

},
"src/engine/contextual": function(require, module, exports){
"use strict";
// Online opponent models over the situation tree (ports of PlayerContextModel and ContextualHMM.filter).
Object.defineProperty(exports, "__esModule", { value: true });
exports.actionGroup = exports.StaticModel = exports.FAMILIES = exports.ACTIONS = void 0;
exports.pathOf = pathOf;
exports.filterHMM = filterHMM;
exports.runStatic = runStatic;
exports.ACTIONS = ["fold", "check", "call", "bet small", "bet large", "raise"];
exports.FAMILIES = ["preflop, unraised", "preflop, option", "preflop, facing raise", "postflop, checked to", "postflop, facing bet"];
function pathOf(tree, cell) {
    const out = [cell];
    while (tree.parent[out[out.length - 1]] >= 0)
        out.push(tree.parent[out[out.length - 1]]);
    return out.reverse();
}
const normLegal = (v, legal) => {
    const w = v.map((x, i) => (legal[i] ? x : 0));
    const s = w.reduce((a, b) => a + b, 0);
    return s > 0 ? w.map((x) => x / s) : legal.map((l) => l / legal.reduce((a, b) => a + b, 0));
};
/** Hierarchical Dirichlet per player with optional forgetting; prior mean at each cell = population there. */
class StaticModel {
    constructor(tree, thetaPop, kappa = 8, lambda = 1) {
        this.tree = tree;
        this.thetaPop = thetaPop;
        this.kappa = kappa;
        this.lambda = lambda;
        this.counts = new Map();
        this.stamp = new Map();
        this.hand = 0;
        this.paths = tree.keys.map((_, c) => pathOf(tree, c));
    }
    startHand() { this.hand += 1; }
    cell(c) {
        let v = this.counts.get(c);
        if (!v) {
            v = [0, 0, 0, 0, 0, 0];
            this.counts.set(c, v);
            this.stamp.set(c, this.hand);
            return v;
        }
        if (this.lambda < 1) {
            const gap = this.hand - (this.stamp.get(c) ?? this.hand);
            if (gap > 0) {
                const f = Math.pow(this.lambda, gap);
                for (let i = 0; i < 6; i++)
                    v[i] *= f;
                this.stamp.set(c, this.hand);
            }
        }
        return v;
    }
    predict(leaf) {
        let prev = [];
        for (const c of this.paths[leaf]) {
            const n = this.cell(c);
            const legal = this.tree.legal[this.tree.family[c]];
            prev = normLegal(n.map((x, i) => x + this.kappa * this.thetaPop[c][i]), legal);
        }
        return prev;
    }
    /** Counts at a cell (including its descendants), for credible intervals. */
    countsAt(c) { return this.cell(c).slice(); }
    observe(leaf, action) {
        for (const c of this.paths[leaf])
            this.cell(c)[action] += 1;
    }
}
exports.StaticModel = StaticModel;
const GROUP = [[-1, -1, 1, -1, -1, 0], [-1, -1, -1, -1, -1, 0], [-1, -1, 1, -1, -1, 0],
    [-1, 4, -1, 2, 2, -1], [-1, -1, 3, -1, -1, 2]];
const actionGroup = (family, action) => GROUP[family][action];
exports.actionGroup = actionGroup;
/** Causal filtering: belief before each decision comes only from earlier decisions; showdown cards update the
 * belief when the hand ends; between hands the belief moves through A. */
function filterHMM(m, tree, decisions, useStrength = true) {
    const K = m.pi.length;
    const pred = [];
    const steps = [];
    const logloss = [];
    let belief = m.pi.slice();
    let i = 0;
    while (i < decisions.length) {
        const h = decisions[i].hand;
        const prior = belief.slice();
        let post = belief.slice();
        let j = i;
        while (j < decisions.length && decisions[j].hand === h) {
            const d = decisions[j];
            const legal = tree.legal[d.family];
            const p = new Array(6).fill(0);
            for (let k = 0; k < K; k++)
                for (let a = 0; a < 6; a++)
                    p[a] += post[k] * m.theta[k][d.leaf][a];
            const pn = normLegal(p, legal);
            pred.push(pn);
            logloss.push(-Math.log(Math.max(pn[d.action], 1e-12)));
            post = post.map((b, k) => b * m.theta[k][d.leaf][d.action]);
            const s = post.reduce((a, b) => a + b, 0);
            post = post.map((b) => b / s);
            j += 1;
        }
        if (useStrength && m.phi) {
            for (let q = i; q < j; q++) {
                const d = decisions[q];
                const g = (0, exports.actionGroup)(d.family, d.action);
                if (d.bucket >= 0 && g >= 0) {
                    post = post.map((b, k) => b * m.phi[k][g][d.bucket]);
                    const s = post.reduce((a, b) => a + b, 0);
                    post = post.map((b) => b / s);
                }
            }
        }
        steps.push({ hand: h, prior, post });
        belief = new Array(K).fill(0);
        for (let a = 0; a < K; a++)
            for (let b = 0; b < K; b++)
                belief[b] += post[a] * m.A[a][b];
        i = j;
    }
    return { pred, steps, logloss };
}
/** Run the static model over a session and return causal predictions and per-decision log-loss. */
function runStatic(tree, thetaPop, decisions, kappa, lambda) {
    const m = new StaticModel(tree, thetaPop, kappa, lambda);
    const pred = [], logloss = [];
    let hand = -1;
    for (const d of decisions) {
        if (d.hand !== hand) {
            m.startHand();
            hand = d.hand;
        }
        const p = normLegal(m.predict(d.leaf), tree.legal[d.family]);
        pred.push(p);
        logloss.push(-Math.log(Math.max(p[d.action], 1e-12)));
        m.observe(d.leaf, d.action);
    }
    return { pred, logloss, model: m };
}

},
"src/engine/hmm": function(require, module, exports){
"use strict";
// Hidden Markov model algorithms (port of src/mindreader/hmm/core.py and categorical.py).
// B[t][j] = P(o_t | s_t = j) for the observations actually seen; all matrices are plain number[][].
Object.defineProperty(exports, "__esModule", { value: true });
exports.forward = forward;
exports.backward = backward;
exports.posteriors = posteriors;
exports.viterbi = viterbi;
exports.baumWelchStep = baumWelchStep;
exports.stickyMatrix = stickyMatrix;
function forward(pi, A, B) {
    const T = B.length, K = pi.length;
    const alpha = [];
    const c = [];
    let prev = pi.map((p, j) => p * B[0][j]);
    let s = prev.reduce((x, y) => x + y, 0);
    c.push(s);
    alpha.push(prev.map((v) => v / s));
    for (let t = 1; t < T; t++) {
        const a = new Array(K).fill(0);
        for (let j = 0; j < K; j++) {
            let acc = 0;
            for (let i = 0; i < K; i++)
                acc += alpha[t - 1][i] * A[i][j];
            a[j] = acc * B[t][j];
        }
        s = a.reduce((x, y) => x + y, 0);
        c.push(s);
        alpha.push(a.map((v) => v / s));
    }
    return { alpha, c, loglik: c.reduce((acc, v) => acc + Math.log(v), 0) };
}
function backward(A, B, c) {
    const T = B.length, K = A.length;
    const beta = new Array(T);
    beta[T - 1] = new Array(K).fill(1);
    for (let t = T - 2; t >= 0; t--) {
        const row = new Array(K).fill(0);
        for (let i = 0; i < K; i++) {
            let acc = 0;
            for (let j = 0; j < K; j++)
                acc += A[i][j] * B[t + 1][j] * beta[t + 1][j];
            row[i] = acc / c[t + 1];
        }
        beta[t] = row;
    }
    return beta;
}
function posteriors(pi, A, B) {
    const { alpha, c, loglik } = forward(pi, A, B);
    const beta = backward(A, B, c);
    const K = pi.length;
    const gamma = alpha.map((a, t) => {
        const g = a.map((v, j) => v * beta[t][j]);
        const s = g.reduce((x, y) => x + y, 0);
        return g.map((v) => v / s);
    });
    const xiSum = Array.from({ length: K }, () => new Array(K).fill(0));
    for (let t = 0; t < B.length - 1; t++)
        for (let i = 0; i < K; i++)
            for (let j = 0; j < K; j++)
                xiSum[i][j] += alpha[t][i] * A[i][j] * B[t + 1][j] * beta[t + 1][j] / c[t + 1];
    return { gamma, xiSum, loglik, alpha, beta };
}
function viterbi(pi, A, B) {
    const T = B.length, K = pi.length;
    const L = (v) => (v > 0 ? Math.log(v) : -Infinity);
    const delta = [pi.map((p, j) => L(p) + L(B[0][j]))];
    const psi = [new Array(K).fill(0)];
    for (let t = 1; t < T; t++) {
        const d = new Array(K), ps = new Array(K);
        for (let j = 0; j < K; j++) {
            let best = -Infinity, arg = 0;
            for (let i = 0; i < K; i++) {
                const v = delta[t - 1][i] + L(A[i][j]);
                if (v > best) {
                    best = v;
                    arg = i;
                }
            }
            d[j] = best + L(B[t][j]);
            ps[j] = arg;
        }
        delta.push(d);
        psi.push(ps);
    }
    const path = new Array(T);
    let last = 0;
    for (let j = 1; j < K; j++)
        if (delta[T - 1][j] > delta[T - 1][last])
            last = j;
    path[T - 1] = last;
    for (let t = T - 1; t > 0; t--)
        path[t - 1] = psi[t][path[t]];
    return { path, logprob: delta[T - 1][last], delta, psi };
}
/** One Baum-Welch iteration for a categorical HMM on one sequence; returns new parameters and the old loglik. */
function baumWelchStep(pi, A, E, obs) {
    const B = obs.map((o) => E.map((row) => row[o]));
    const { gamma, xiSum, loglik } = posteriors(pi, A, B);
    const K = pi.length, M = E[0].length;
    const newPi = gamma[0].slice();
    const newA = xiSum.map((row) => {
        const s = row.reduce((x, y) => x + y, 0);
        return row.map((v) => (s > 0 ? v / s : 1 / K));
    });
    const newE = Array.from({ length: K }, () => new Array(M).fill(0));
    obs.forEach((o, t) => { for (let k = 0; k < K; k++)
        newE[k][o] += gamma[t][k]; });
    newE.forEach((row) => { const s = row.reduce((x, y) => x + y, 0); for (let m = 0; m < M; m++)
        row[m] = s > 0 ? row[m] / s : 1 / M; });
    return { pi: newPi, A: newA, E: newE, loglik };
}
/** Sticky transition matrix: stay with probability 1 − 1/duration, otherwise jump uniformly. */
function stickyMatrix(K, duration) {
    if (K === 1 || !isFinite(duration))
        return Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => (i === j ? 1 : 0)));
    const stay = 1 - 1 / duration;
    return Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => (i === j ? stay : (1 - stay) / (K - 1))));
}

},
"src/engine/river": function(require, module, exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evCall = exports.mdf = exports.price = void 0;
exports.bayesCall = bayesCall;
exports.evpi = evpi;
exports.regretCurve = regretCurve;
// The polarised river game (port of src/mindreader/decision/river_game.py).
const beta_1 = require("./beta");
const special_1 = require("./special");
const sampler_1 = require("./sampler");
const price = (pot, bet) => bet / (pot + 2 * bet);
exports.price = price;
const mdf = (pot, bet) => pot / (pot + bet);
exports.mdf = mdf;
const evCall = (beta, pot, bet) => beta * (pot + 2 * bet) - bet;
exports.evCall = evCall;
function bayesCall(post, pot, bet) {
    const m = (0, beta_1.betaMean)(post);
    const thr = (0, exports.price)(pot, bet);
    return { mean: m, threshold: thr, call: m > thr, ev: (0, exports.evCall)(m, pot, bet), pAbove: 1 - (0, special_1.betaincReg)(post.a, post.b, thr) };
}
/** Expected value of perfect information about β under the posterior (grid integration, 4001 points). */
function evpi(post, pot, bet, grid = 4001) {
    let wsum = 0, eMax = 0, eLin = 0;
    for (let i = 0; i < grid; i++) {
        const x = (i + 0.5) / grid;
        const w = Math.exp((0, special_1.betaLogPdf)(x, post.a, post.b));
        const ev = (0, exports.evCall)(x, pot, bet);
        wsum += w;
        eMax += w * Math.max(ev, 0);
        eLin += w * ev;
    }
    return eMax / wsum - Math.max(eLin / wsum, 0);
}
/** Expected loss of the Bayes rule vs the raw-frequency rule after n showdowns (Monte Carlo, seeded). */
function regretCurve(trueBeta, pot, bet, ns, prior, reps = 3000, seed = 1) {
    const r = (0, sampler_1.rng)(seed);
    const best = Math.max((0, exports.evCall)(trueBeta, pot, bet), 0);
    const thr = (0, exports.price)(pot, bet);
    const evTrue = (0, exports.evCall)(trueBeta, pot, bet);
    return ns.map((n) => {
        let lb = 0, lm = 0;
        for (let k = 0; k < reps; k++) {
            let x = 0;
            for (let i = 0; i < n; i++)
                if (r() < trueBeta)
                    x += 1;
            const pm = (prior.a + x) / (prior.a + prior.b + n);
            const ml = n > 0 ? x / n : 0.5;
            lb += best - (pm > thr ? evTrue : 0);
            lm += best - (ml > thr ? evTrue : 0);
        }
        return { n, bayes: lb / reps, mle: lm / reps };
    });
}

},
"src/engine/sampler": function(require, module, exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rng = rng;
exports.sampleSession = sampleSession;
/** mulberry32: a small, fast, seeded PRNG (32-bit state). */
function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function sampleSession(libraries, spec) {
    const r = rng(spec.seed);
    const K = spec.states.length;
    let s = Math.floor(r() * K);
    const decisions = [];
    const stateByHand = [];
    const stay = isFinite(spec.duration) ? 1 - 1 / spec.duration : 1;
    for (let h = 0; h < spec.hands; h++) {
        if (h > 0 && K > 1 && r() > stay) {
            let nxt = Math.floor(r() * (K - 1));
            if (nxt >= s)
                nxt += 1;
            s = nxt;
        }
        const st = spec.states[s];
        stateByHand.push(st);
        const lib = libraries[st];
        const hand = lib[Math.floor(r() * lib.length)];
        for (const [leaf, action, family, bucket, showdown] of hand) {
            decisions.push({ hand: h, leaf, action, family, bucket: spec.revealAll || showdown ? bucket : -1, state: st });
        }
    }
    return { decisions, stateByHand };
}

},
"src/engine/special": function(require, module, exports){
"use strict";
// Special functions, ported from src/mindreader/bayes/special.py (same algorithms; checked by tests/parity.test.ts).
Object.defineProperty(exports, "__esModule", { value: true });
exports.lgamma = lgamma;
exports.logBeta = logBeta;
exports.digamma = digamma;
exports.betaincReg = betaincReg;
exports.betaLogPdf = betaLogPdf;
exports.betaPpf = betaPpf;
exports.logsumexp = logsumexp;
const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
/** log Γ(x) by the Lanczos approximation (g = 7, 9 terms); reflection formula below 0.5. */
function lgamma(x) {
    if (x < 0.5)
        return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
    const z = x - 1;
    let a = LANCZOS[0];
    const t = z + 7.5;
    for (let i = 1; i < 9; i++)
        a += LANCZOS[i] / (z + i);
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}
function logBeta(a, b) {
    return lgamma(a) + lgamma(b) - lgamma(a + b);
}
/** ψ(x): recurrence up to x ≥ 10, then the asymptotic series (error below 1e-13). */
function digamma(x) {
    let acc = 0;
    while (x < 10) {
        acc -= 1 / x;
        x += 1;
    }
    const f = 1 / (x * x);
    const series = f * (1 / 12 - f * (1 / 120 - f * (1 / 252 - f * (1 / 240 - f / 132))));
    return acc + Math.log(x) - 0.5 / x - series;
}
const TINY = 1e-300;
function betacf(a, b, x) {
    const qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < TINY)
        d = TINY;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= 500; m++) {
        const m2 = 2 * m;
        let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
        d = 1 + aa * d;
        if (Math.abs(d) < TINY)
            d = TINY;
        c = 1 + aa / c;
        if (Math.abs(c) < TINY)
            c = TINY;
        d = 1 / d;
        h *= d * c;
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
        d = 1 + aa * d;
        if (Math.abs(d) < TINY)
            d = TINY;
        c = 1 + aa / c;
        if (Math.abs(c) < TINY)
            c = TINY;
        d = 1 / d;
        const del = d * c;
        h *= del;
        if (Math.abs(del - 1) < 1e-15)
            return h;
    }
    return h;
}
/** Regularised incomplete beta I_x(a, b) = Beta(a, b) CDF at x. */
function betaincReg(a, b, x) {
    if (x <= 0)
        return 0;
    if (x >= 1)
        return 1;
    const front = a * Math.log(x) + b * Math.log1p(-x) - logBeta(a, b);
    if (x < (a + 1) / (a + b + 2))
        return Math.exp(front) * betacf(a, b, x) / a;
    return 1 - Math.exp(front) * betacf(b, a, 1 - x) / b;
}
function betaLogPdf(x, a, b) {
    if (x <= 0 || x >= 1)
        return -Infinity;
    return (a - 1) * Math.log(x) + (b - 1) * Math.log1p(-x) - logBeta(a, b);
}
/** Beta quantile: Newton steps kept inside a bisection bracket. */
function betaPpf(q, a, b) {
    if (q <= 0)
        return 0;
    if (q >= 1)
        return 1;
    let lo = 0, hi = 1, x = a / (a + b);
    for (let i = 0; i < 200; i++) {
        const f = betaincReg(a, b, x) - q;
        if (Math.abs(f) < 1e-12)
            return x;
        if (f > 0)
            hi = x;
        else
            lo = x;
        const dens = Math.exp(betaLogPdf(x, a, b));
        let ok = false;
        if (dens > 0 && isFinite(dens)) {
            const xn = x - f / dens;
            if (xn > lo && xn < hi) {
                ok = true;
                if (Math.abs(xn - x) < 1e-12 * Math.max(1, Math.abs(x)))
                    return xn;
                x = xn;
            }
        }
        if (!ok)
            x = 0.5 * (lo + hi);
        if (hi - lo < 1e-12)
            return 0.5 * (lo + hi);
    }
    return x;
}
function logsumexp(xs) {
    const m = Math.max(...xs);
    if (!isFinite(m))
        return m;
    let s = 0;
    for (const v of xs)
        s += Math.exp(v - m);
    return m + Math.log(s);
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
const el = document.getElementById("root");
if (el)
    (0, client_1.createRoot)(el).render(react_1.default.createElement(app_1.App, null));
// Embedded in rasmuscodes.github.io: report the content height to the host page, which sizes the iframe.
// Measure the app's root element: document.documentElement.scrollHeight never drops below the iframe's own height,
// so it can only grow (a first version grew the frame to 9,553 px for 2,057 px of content).
if (window.parent !== window) {
    const target = document.getElementById("root") ?? document.body;
    let last = 0;
    const post = () => {
        const h = Math.ceil(target.getBoundingClientRect().height) + 16;
        if (Math.abs(h - last) < 2)
            return;
        last = h;
        window.parent.postMessage({ type: "mindreader:height", height: h }, "*");
    };
    new ResizeObserver(post).observe(target);
    window.addEventListener("load", post);
}

},
"src/theme": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.STATE_LABELS = void 0;
exports.readColors = readColors;
exports.useThemeTick = useThemeTick;
exports.baseLayout = baseLayout;
// Colours come from CSS custom properties (light/dark steps of the validated categorical palette), read at render
// time so charts follow the host site's theme. Hue order is fixed: state i always gets slot i.
const react_1 = __importDefault(require("react"));
function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    return {
        ink: v("--ink"), ink2: v("--ink-2"), muted: v("--muted"), rule: v("--rule"), grid: v("--grid"), axis: v("--axis"),
        surface: v("--surface"), surface2: v("--surface-2"), accent: v("--accent"), good: v("--good"), bad: v("--bad"),
        series: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => v(`--s${i}`)),
    };
}
/** Re-render on theme changes (data-theme attribute or the OS setting). */
function useThemeTick() {
    const [tick, setTick] = react_1.default.useState(0);
    react_1.default.useEffect(() => {
        const bump = () => setTick((t) => t + 1);
        const mo = new MutationObserver(bump);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
        const mq = window.matchMedia("(prefers-color-scheme: dark)");
        mq.addEventListener("change", bump);
        const onStorage = (e) => {
            if (e.key === "theme" && e.newValue)
                document.documentElement.setAttribute("data-theme", e.newValue);
        };
        window.addEventListener("storage", onStorage);
        return () => { mo.disconnect(); mq.removeEventListener("change", bump); window.removeEventListener("storage", onStorage); };
    }, []);
    return tick;
}
exports.STATE_LABELS = ["Tight", "Loose", "Aggressive", "Passive", "Bluff-heavy", "Value-heavy", "Exploitative", "Unpredictable"];
function baseLayout(c, extra = {}) {
    const axis = (a = {}) => ({ gridcolor: c.grid, linecolor: c.axis, zerolinecolor: c.axis,
        tickfont: { color: c.muted, size: 11 }, title: { font: { color: c.ink2, size: 12 } }, automargin: true, ...a });
    const { xaxis, yaxis, ...rest } = extra;
    return {
        paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)",
        font: { family: "Inter, system-ui, sans-serif", size: 12, color: c.ink2 },
        margin: { l: 52, r: 14, t: 10, b: 44 }, hovermode: "closest",
        hoverlabel: { font: { family: "IBM Plex Mono, monospace", size: 11 }, bgcolor: c.surface, bordercolor: c.rule, font_color: c.ink },
        // series identity lives in the HTML legends under each chart (they never collide with axis titles)
        showlegend: false, legend: { orientation: "h", y: -0.22, font: { size: 11, color: c.ink2 } },
        xaxis: axis(xaxis), yaxis: axis(yaxis), ...rest,
    };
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
function Experiments({ meta }) {
    const [sel, setSel] = react_1.default.useState(0);
    const syn = (0, ui_1.useData)(() => (0, data_1.load)("synthetic.json"));
    const exps = meta.experiments;
    const e = exps[sel];
    return (react_1.default.createElement("div", null,
        react_1.default.createElement("h2", null, "Experiments"),
        react_1.default.createElement("p", { className: "lede" }, "Every study writes the same record: id, research question, data kind, timestamps, package and model version, git commit, seeds, configuration, data provenance, metrics and tables. Click a row for details and downloads."),
        react_1.default.createElement("div", { className: "controls", style: { paddingTop: 0 } },
            react_1.default.createElement("button", { className: "btn ghost", onClick: () => (0, ui_1.download)("mindreader-experiments.json", JSON.stringify(meta, null, 1)) }, "Download all records (JSON)")),
        react_1.default.createElement(ui_1.Table, { rows: exps, selected: sel, onRow: (_, i) => setSel(i), cols: [
                { key: "experiment_id", label: "id" }, { key: "research_question", label: "RQ" },
                { key: "data_kind", label: "data", render: (r) => react_1.default.createElement(ui_1.KindBadge, { kind: r.data_kind }) },
                { key: "headline", label: "headline", render: (r) => react_1.default.createElement("span", { style: { fontSize: 12 } }, r.headline) },
                { key: "verdict", label: "verdict", render: (r) => react_1.default.createElement(ui_1.Verdict, { v: r.verdict }) },
            ] }),
        e && (react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Panel, { title: `${e.experiment_id} · ${e.title}`, sub: `created ${e.created} · commit ${e.git_commit ?? "–"}` },
                react_1.default.createElement(ui_1.Table, { rows: Object.entries(e.metrics).map(([k, v]) => ({ metric: k, value: v })), cols: [{ key: "metric", label: "metric" }, { key: "value", label: "value", num: true, digits: 4 }] }),
                react_1.default.createElement("h3", null, "Downloads"),
                react_1.default.createElement("div", { className: "chips" },
                    react_1.default.createElement("a", { className: "chip", href: `data/results/${e.experiment_id}/result.json`, download: true }, "result.json"),
                    Object.entries(e.tables ?? {}).map(([name, file]) => react_1.default.createElement("a", { key: name, className: "chip", href: `data/results/${e.experiment_id}/${file}`, download: true }, file)))),
            react_1.default.createElement(ui_1.Panel, { title: "Configuration and provenance" },
                react_1.default.createElement("pre", { className: "eq", style: { whiteSpace: "pre-wrap", maxHeight: 360, overflow: "auto" } }, JSON.stringify({ config: e.config, seeds: e.seeds, data_provenance: e.data_provenance }, null, 1))))),
        syn.data && e && react_1.default.createElement(Figures, { id: e.experiment_id, s: syn.data })));
}
function Figures({ id, s }) {
    if (id === "RQ2-SYN") {
        const seps = ["close", "medium", "far"];
        const durs = Array.from(new Set(s.rq2.map((r) => (r.duration === null ? "∞" : String(r.duration)))));
        const z = seps.map((sp) => durs.map((d) => s.rq2.find((r) => r.separation === sp && (r.duration === null ? "∞" : String(r.duration)) === d)?.hmm_minus_static ?? null));
        return (react_1.default.createElement(ui_1.Panel, { title: "Phase diagram: HMM minus static log-loss (negative = HMM better)", sub: "Rows: how different the two states are; columns: mean regime length in hands." },
            react_1.default.createElement(ui_1.Plot, { height: 260, deps: [id], data: (c) => [{ type: "heatmap", z, x: durs, y: seps, colorscale: [[0, c.series[0]], [1, c.surface2]], zmax: 0,
                        texttemplate: "%{z:.3f}", textfont: { color: c.ink, size: 11 }, hovertemplate: "regimes %{x}, %{y}: %{z:.4f}<extra></extra>", colorbar: { title: { text: "Δ" } } }], layout: () => ({ xaxis: { title: { text: "regime length (hands)" }, type: "category" }, yaxis: { title: { text: "state separation" } } }) })));
    }
    if (id === "RQ3-SYN") {
        const durs = Array.from(new Set(s.rq3.curves.map((r) => (r.duration === null ? "∞" : String(r.duration)))));
        return (react_1.default.createElement(ui_1.Panel, { title: "Log-loss against the forgetting factor, by regime length", sub: "Each line is one regime length; the minimum moves right (longer memory) as regimes get longer." },
            react_1.default.createElement(ui_1.Plot, { height: 300, deps: [id], data: (c) => durs.map((d, i) => {
                    const rows = s.rq3.curves.filter((r) => (r.duration === null ? "∞" : String(r.duration)) === d);
                    return { type: "scatter", mode: "lines+markers", name: `regimes ${d}`, x: rows.map((r) => r.lambda), y: rows.map((r) => r.test_log_loss), line: { color: c.series[i % 8], width: 2 }, marker: { size: 6 } };
                }), layout: () => ({ xaxis: { title: { text: "λ" } }, yaxis: { title: { text: "test log-loss" } } }) }),
            react_1.default.createElement(ui_1.Legend, { items: durs.map((d, i) => [`regimes ${d}`, `var(--s${(i % 8) + 1})`]) })));
    }
    if (id === "RQ4-SYN") {
        const models = Array.from(new Set(s.rq4.learning_curves.map((r) => r.model)));
        return (react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Panel, { title: "Learning curves: log-loss by hands already seen", sub: "Stationary opponents of random styles; held-out players." },
                react_1.default.createElement(ui_1.Plot, { height: 300, deps: [id], data: (c) => models.slice(0, 8).map((m, i) => {
                        const rows = s.rq4.learning_curves.filter((r) => r.model === m);
                        return { type: "scatter", mode: "lines+markers", name: m, x: rows.map((r) => (r.hands_seen_from + r.hands_seen_to) / 2 + 1), y: rows.map((r) => r.log_loss), line: { color: c.series[i], width: 2 }, marker: { size: 6 } };
                    }), layout: () => ({ xaxis: { type: "log", title: { text: "hands seen" } }, yaxis: { title: { text: "log-loss" } } }) }),
                react_1.default.createElement(ui_1.Legend, { items: models.slice(0, 8).map((m, i) => [m, `var(--s${i + 1})`]) })),
            react_1.default.createElement(ui_1.Panel, { title: "Model size: train vs held-out likelihood", sub: "3-state truth; the held-out curve, not the training curve, decides." },
                react_1.default.createElement(ui_1.Plot, { height: 300, deps: [id], data: (c) => [
                        { type: "scatter", mode: "lines+markers", name: "training", x: s.rq4.model_size.map((r) => r.K), y: s.rq4.model_size.map((r) => r.train_loglik_per_decision), line: { color: c.series[0], width: 2 }, marker: { size: 7 } },
                        { type: "scatter", mode: "lines+markers", name: "held-out", x: s.rq4.model_size.map((r) => r.K), y: s.rq4.model_size.map((r) => r.heldout_loglik_per_decision), line: { color: c.series[1], width: 2 }, marker: { size: 7 } },
                    ], layout: () => ({ xaxis: { title: { text: "number of hidden states K" }, dtick: 1 }, yaxis: { title: { text: "log-likelihood per decision" } } }) }),
                react_1.default.createElement(ui_1.Legend, { items: [["training", "var(--s1)"], ["held-out", "var(--s2)"]] }))));
    }
    if (id === "RQ1-SYN") {
        return (react_1.default.createElement(ui_1.Panel, { title: "Hands to identify a state: theory vs simulation", sub: "Predicted log(19\u00B7(S\u22121)) / KL(true \u2016 nearest alternative) against the simulated median." },
            react_1.default.createElement(ui_1.Plot, { height: 280, deps: [id], data: (c) => [{ type: "scatter", mode: "markers+text", x: s.rq1.identification.map((r) => r.predicted_hands), y: s.rq1.identification.map((r) => r.median_hands_simulated),
                        text: s.rq1.identification.map((r) => r.state), textposition: "top center", marker: { color: c.series[0], size: 10 }, hovertemplate: "%{text}: predicted %{x:.0f}, simulated %{y:.0f}<extra></extra>" },
                    { type: "scatter", mode: "lines", x: [1, 400], y: [1, 400], line: { color: c.muted, dash: "dot" }, hoverinfo: "skip" }], layout: () => ({ xaxis: { type: "log", title: { text: "predicted hands" } }, yaxis: { type: "log", title: { text: "simulated median hands" } }, showlegend: false }) }),
            react_1.default.createElement("p", { className: "note" },
                (0, data_1.fmt)(s.rq1.identification.length, 0),
                " states; KL rates per pair are in kl_rates.csv.")));
    }
    return null;
}

},
"src/views/lab": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Lab = Lab;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const theme_1 = require("../theme");
const contextual_1 = require("../engine/contextual");
const sampler_1 = require("../engine/sampler");
const hmm_1 = require("../engine/hmm");
const beta_1 = require("../engine/beta");
const PRETTY = {
    bluff_value_switcher: "Bluff-heavy ↔ value-heavy (150 hands)", slow_switcher: "Tight ↔ aggressive ↔ loose (300 hands)",
    fast_switcher: "Four styles, fast switching (40 hands)", chameleon: "Chameleon: seven styles (60 hands)",
};
const TENDENCIES = [
    { label: "Raises first in preflop", key: "PRE_UNRAISED|preflop|first_in", actions: [5] },
    { label: "Folds to an open raise", key: "PRE_FACING_RAISE|preflop|vs_open", actions: [0] },
    { label: "Bets the flop when checked to", key: "POST_UNOPENED|flop", actions: [3, 4] },
    { label: "Folds to a flop bet", key: "POST_FACING|flop", actions: [0] },
    { label: "Raises a postflop bet", key: "POST_FACING", actions: [5] },
    { label: "Bets the river when checked to", key: "POST_UNOPENED|river", actions: [3, 4] },
];
function Lab() {
    const { data, error } = (0, ui_1.useData)(() => (0, data_1.load)("lab.json"));
    return data ? react_1.default.createElement(LabInner, { d: data }) : react_1.default.createElement(ui_1.Loading, { error: error });
}
function cumMean(loss, hands, nHands) {
    const sum = new Array(nHands).fill(0), cnt = new Array(nHands).fill(0);
    loss.forEach((l, i) => { sum[hands[i]] += l; cnt[hands[i]] += 1; });
    const out = [];
    let s = 0, c = 0;
    for (let h = 0; h < nHands; h++) {
        s += sum[h];
        c += cnt[h];
        out.push(c ? s / c : NaN);
    }
    return out;
}
function LabInner({ d }) {
    const K = d.states.length;
    const profileOptions = [
        ...Object.keys(d.profiles).filter((k) => !k.startsWith("stationary") && k !== "exploiter").map((k) => [k, PRETTY[k] ?? k]),
        ...Object.keys(d.profiles).filter((k) => k.startsWith("stationary")).map((k) => [k, `Always ${k.replace("stationary_", "").replace("_", "-")}`]),
        ["custom", "Custom: choose states below"],
    ];
    const [profile, setProfile] = react_1.default.useState("bluff_value_switcher");
    const [custom, setCustom] = react_1.default.useState([0, 2]);
    const [durLog, setDurLog] = react_1.default.useState(2);
    const [hands, setHands] = react_1.default.useState(600);
    const [seed, setSeed] = react_1.default.useState(7);
    const [beliefLog, setBeliefLog] = react_1.default.useState(2);
    const [kappa, setKappa] = react_1.default.useState(8);
    const [lambda, setLambda] = react_1.default.useState(0.98);
    const [reveal, setReveal] = react_1.default.useState(false);
    const [view, setView] = react_1.default.useState("hypotheses");
    const [tend, setTend] = react_1.default.useState(3);
    const [cursor, setCursor] = react_1.default.useState(599);
    const spec = profile === "custom"
        ? { states: custom.length ? custom : [0], duration: durLog >= 3.45 ? Infinity : Math.pow(10, durLog) }
        : { states: d.profiles[profile].states, duration: d.profiles[profile].duration ?? Infinity };
    const session = react_1.default.useMemo(() => (0, sampler_1.sampleSession)(d.libraries, { ...spec, hands, seed, revealAll: reveal }), 
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile, custom.join(","), durLog, hands, seed, reveal]);
    const decs = session.decisions;
    const handIdx = decs.map((x) => x.hand);
    const beliefDur = beliefLog >= 3.45 ? Infinity : Math.pow(10, beliefLog);
    const hyp = react_1.default.useMemo(() => (0, contextual_1.filterHMM)({ pi: new Array(K).fill(1 / K), A: (0, hmm_1.stickyMatrix)(K, beliefDur), theta: d.theta_true, phi: d.phi_true }, d.tree, decs), [session, beliefDur]);
    const learned = react_1.default.useMemo(() => (0, contextual_1.filterHMM)(d.hmm, d.tree, decs), [session]);
    const stat = react_1.default.useMemo(() => (0, contextual_1.runStatic)(d.tree, d.theta_pop, decs, kappa, 1), [session, kappa]);
    const forg = react_1.default.useMemo(() => (0, contextual_1.runStatic)(d.tree, d.theta_pop, decs, kappa, lambda), [session, kappa, lambda]);
    const popLoss = decs.map((x) => {
        const leg = d.tree.legal[x.family];
        const p = d.theta_pop[x.leaf].map((v, i) => (leg[i] ? v : 0));
        const s = p.reduce((a, b) => a + b, 0);
        return -Math.log(Math.max(p[x.action] / s, 1e-12));
    });
    const oracleLoss = decs.map((x) => {
        const leg = d.tree.legal[x.family];
        const p = d.theta_true[x.state ?? 0][x.leaf].map((v, i) => (leg[i] ? v : 0));
        const s = p.reduce((a, b) => a + b, 0);
        return -Math.log(Math.max(p[x.action] / s, 1e-12));
    });
    const race = [
        ["Population only", cumMean(popLoss, handIdx, hands)],
        [`Static (κ = ${kappa})`, cumMean(stat.logloss, handIdx, hands)],
        [`Forgetting (λ = ${lambda})`, cumMean(forg.logloss, handIdx, hands)],
        ["Learned 6-state HMM", cumMean(learned.logloss, handIdx, hands)],
        ["8 named hypotheses (filter)", cumMean(hyp.logloss, handIdx, hands)],
        ["Oracle: true state known", cumMean(oracleLoss, handIdx, hands)],
    ];
    // state accuracy of the hypothesis filter
    const stepsH = hyp.steps;
    const truthByHand = session.stateByHand;
    let hits = 0, onTruth = 0;
    stepsH.forEach((s) => {
        const arg = s.post.indexOf(Math.max(...s.post));
        if (arg === truthByHand[s.hand])
            hits += 1;
        onTruth += s.post[truthByHand[s.hand]];
    });
    const shown = view === "hypotheses" ? stepsH : learned.steps;
    const labels = view === "hypotheses" ? theme_1.STATE_LABELS.slice(0, K) : d.hmm.labels;
    // tendency posterior from the static model's counts up to the cursor hand
    const T = TENDENCIES[tend];
    const cell = d.tree.keys.indexOf(T.key);
    const cur = Math.min(cursor, hands - 1);
    let yes = 0, tot = 0;
    const pathHas = new Map();
    for (const x of decs) {
        if (x.hand > cur)
            break;
        let has = pathHas.get(x.leaf);
        if (has === undefined) {
            has = (0, contextual_1.pathOf)(d.tree, x.leaf).includes(cell);
            pathHas.set(x.leaf, has);
        }
        if (has) {
            tot += 1;
            if (T.actions.includes(x.action))
                yes += 1;
        }
    }
    const m0 = cell >= 0 ? T.actions.reduce((s, a) => s + d.theta_pop[cell][a], 0) : 0.5;
    const post = { a: kappa * m0 + yes, b: kappa * (1 - m0) + (tot - yes) };
    const ci = (0, beta_1.betaInterval)(post, 0.9);
    const grid = (0, beta_1.betaPdfGrid)(post, 301);
    const prior = (0, beta_1.betaPdfGrid)({ a: kappa * m0, b: kappa * (1 - m0) }, 301);
    const statesInSession = Array.from(new Set(truthByHand));
    // action frequencies by family with Dirichlet intervals (uniform prior over the family's legal actions)
    const famRows = contextual_1.FAMILIES.map((name, f) => {
        const counts = new Array(6).fill(0);
        decs.forEach((x) => { if (x.family === f)
            counts[x.action] += 1; });
        const legal = d.tree.legal[f];
        const alpha = counts.map((c, i) => (legal[i] ? c + 1 : 0)).filter((_, i) => legal[i]);
        const acts = contextual_1.ACTIONS.filter((_, i) => legal[i]);
        const s = (0, beta_1.dirichletSummary)(alpha, 0.9);
        return { name, acts, ...s, n: counts.reduce((a, b) => a + b, 0) };
    });
    // aggression by street and response to bet sizes, read from each decision's situation path
    const parts = (leaf) => d.tree.keys[leaf].split("|");
    const STREETS = ["preflop", "flop", "turn", "river"];
    const aggr = STREETS.map((sn) => {
        let k = 0, n = 0;
        decs.forEach((x) => {
            const legal = d.tree.legal[x.family];
            if (parts(x.leaf)[1] !== sn || !(legal[3] || legal[4] || legal[5]))
                return;
            n += 1;
            if (x.action >= 3)
                k += 1;
        });
        const [lo, hi] = (0, beta_1.betaInterval)({ a: 1 + k, b: 1 + n - k }, 0.9);
        return { street: sn, k, n, mean: (1 + k) / (2 + n), lo, hi };
    });
    const SIZES = ["small", "medium", "large", "over"];
    const sizeRows = SIZES.map((sz) => {
        const c = [0, 0, 0];
        decs.forEach((x) => {
            if (x.family !== 4)
                return;
            const pr = parts(x.leaf)[2] ?? "";
            if (!pr.endsWith(`_${sz}`))
                return;
            c[x.action === 0 ? 0 : x.action === 2 ? 1 : 2] += 1;
        });
        return { size: sz, n: c[0] + c[1] + c[2], ...(0, beta_1.dirichletSummary)(c.map((v) => v + 1), 0.9) };
    });
    return (react_1.default.createElement("div", null,
        react_1.default.createElement("h2", null, "Opponent lab: watch the model read a simulated opponent"),
        react_1.default.createElement("p", { className: "lede" }, "A synthetic opponent switches between behavioural states (or never does). Each hand is drawn from that state's library of hands played on the card-level table, so the hidden state behind every action is known. The filter below updates the probability of eight named hypotheses after every action and every showdown; the race compares how well each model predicts the next action."),
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Select, { label: "Opponent", value: profile, options: profileOptions, onChange: setProfile }),
            profile === "custom" && (react_1.default.createElement("div", { className: "ctl" },
                react_1.default.createElement("label", null, "States"),
                react_1.default.createElement("div", { className: "chips" }, theme_1.STATE_LABELS.slice(0, K).map((s, i) => (react_1.default.createElement("span", { key: s, className: "chip" + (custom.includes(i) ? " on" : ""), onClick: () => setCustom(custom.includes(i) ? custom.filter((x) => x !== i) : [...custom, i].slice(-3)) }, s)))))),
            profile === "custom" && react_1.default.createElement(ui_1.Slider, { label: "Regime length", min: 1, max: 3.5, step: 0.05, value: durLog, onChange: setDurLog, show: (v) => (v >= 3.45 ? "never switches" : `${Math.round(Math.pow(10, v))} hands`) }),
            react_1.default.createElement(ui_1.Slider, { label: "Hands", min: 100, max: 2000, step: 50, value: hands, onChange: (v) => { setHands(v); setCursor(v - 1); } }),
            react_1.default.createElement(ui_1.Slider, { label: "Seed", min: 1, max: 99, step: 1, value: seed, onChange: setSeed }),
            react_1.default.createElement(ui_1.Select, { label: "Strength revealed", value: reveal ? "all" : "showdown", options: [["showdown", "at showdown (real HUD)"], ["all", "always (Pluribus logs)"]], onChange: (v) => setReveal(v === "all") })),
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Slider, { label: "Filter's belief: regimes last", min: 1, max: 3.5, step: 0.05, value: beliefLog, onChange: setBeliefLog, show: (v) => (v >= 3.45 ? "forever (no switching)" : `${Math.round(Math.pow(10, v))} hands`) }),
            react_1.default.createElement(ui_1.Slider, { label: "Static prior strength \u03BA", min: 1, max: 64, step: 1, value: kappa, onChange: setKappa }),
            react_1.default.createElement(ui_1.Slider, { label: "Forgetting \u03BB per hand", min: 0.8, max: 0.999, step: 0.001, value: lambda, onChange: setLambda, show: (v) => `${v.toFixed(3)} (memory ≈ ${Math.round(1 / (1 - v))} hands)` })),
        react_1.default.createElement("div", { className: "grid g4" },
            react_1.default.createElement("div", { className: "panel kpi" },
                react_1.default.createElement("span", { className: "l" }, "Hands, decisions"),
                react_1.default.createElement("span", { className: "v" },
                    hands,
                    " \u00B7 ",
                    decs.length)),
            react_1.default.createElement("div", { className: "panel kpi" },
                react_1.default.createElement("span", { className: "l" }, "Most likely state = truth"),
                react_1.default.createElement("span", { className: "v" }, (0, data_1.pct)(hits / stepsH.length)),
                react_1.default.createElement("span", { className: "ps" }, "after each hand, 8 hypotheses")),
            react_1.default.createElement("div", { className: "panel kpi" },
                react_1.default.createElement("span", { className: "l" }, "Mean probability on truth"),
                react_1.default.createElement("span", { className: "v" }, (0, data_1.pct)(onTruth / stepsH.length)),
                react_1.default.createElement("span", { className: "ps" },
                    "chance level ",
                    (0, data_1.pct)(1 / K))),
            react_1.default.createElement("div", { className: "panel kpi" },
                react_1.default.createElement("span", { className: "l" }, "Log-loss at the end"),
                react_1.default.createElement("span", { className: "v" }, (0, data_1.fmt)(race[4][1][hands - 1], 3)),
                react_1.default.createElement("span", { className: "ps" },
                    "filter \u00B7 static ",
                    (0, data_1.fmt)(race[1][1][hands - 1], 3),
                    " \u00B7 oracle ",
                    (0, data_1.fmt)(race[5][1][hands - 1], 3)))),
        react_1.default.createElement("div", { className: "panel", style: { marginTop: 14 } },
            react_1.default.createElement("div", { className: "ph" },
                react_1.default.createElement("span", { className: "pt" }, "Hidden-state probability timeline"),
                react_1.default.createElement("div", { className: "chips" },
                    react_1.default.createElement("span", { className: "chip" + (view === "hypotheses" ? " on" : ""), onClick: () => setView("hypotheses") }, "8 named hypotheses"),
                    react_1.default.createElement("span", { className: "chip" + (view === "learned" ? " on" : ""), onClick: () => setView("learned") }, "learned 6-state HMM"))),
            react_1.default.createElement("div", { className: "ps" }, "Top strip: the true state of each hand. Below: the model's probability of each state after the hand (filtered, using only what was seen so far)."),
            react_1.default.createElement(ui_1.Plot, { height: 46, deps: [session], data: (c) => [{
                        type: "heatmap", z: [truthByHand], x: truthByHand.map((_, i) => i + 1), zmin: -0.5, zmax: K - 0.5, showscale: false,
                        colorscale: Array.from({ length: K }, (_, i) => [[i / K, c.series[i]], [(i + 1) / K, c.series[i]]]).flat(),
                        text: [truthByHand.map((s) => theme_1.STATE_LABELS[s])], hovertemplate: "hand %{x}: %{text}<extra></extra>",
                    }], layout: () => ({ margin: { l: 52, r: 14, t: 0, b: 0 }, xaxis: { visible: false }, yaxis: { visible: false } }) }),
            react_1.default.createElement(ui_1.Plot, { height: 280, deps: [session, beliefDur, view], data: (c) => labels.map((lab, k) => ({
                    type: "scatter", mode: "lines", stackgroup: "one", name: lab, x: shown.map((s) => s.hand + 1), y: shown.map((s) => s.post[k]),
                    line: { width: 0.5, color: c.series[k % 8] }, fillcolor: c.series[k % 8], hovertemplate: `${lab}: %{y:.2f}<extra></extra>`,
                })), layout: () => ({ yaxis: { range: [0, 1], title: { text: "P(state | actions so far)" } }, xaxis: { title: { text: "hand" } }, hovermode: "x unified" }) }),
            react_1.default.createElement(ui_1.Legend, { items: labels.map((l, k) => [l, `var(--s${(k % 8) + 1})`]) })),
        react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Panel, { title: "Which model predicts the next action best?", sub: "Cumulative mean log-loss (nats per decision, lower is better). The oracle knows the true state but not the cards." },
                react_1.default.createElement(ui_1.Plot, { height: 300, deps: [session, kappa, lambda, beliefDur], data: (c) => race.map(([name, ys], i) => ({
                        type: "scatter", mode: "lines", name, x: ys.map((_, h) => h + 1), y: ys, line: { width: 2, color: c.series[i], dash: i === 5 ? "dot" : "solid" },
                        hovertemplate: `${name}: %{y:.3f}<extra></extra>`,
                    })), layout: () => ({ yaxis: { title: { text: "mean log-loss so far" } }, xaxis: { title: { text: "hand" }, range: [Math.min(20, hands), hands] }, hovermode: "x unified" }) }),
                react_1.default.createElement(ui_1.Legend, { items: race.map(([name], i) => [name, `var(--s${i + 1})`]) }),
                react_1.default.createElement(ui_1.TableView, { rows: race.map(([name, ys]) => ({ model: name, after_50: ys[Math.min(49, hands - 1)], after_200: ys[Math.min(199, hands - 1)], final: ys[hands - 1] })), cols: [{ key: "model", label: "model" }, { key: "after_50", label: "after 50 hands", num: true }, { key: "after_200", label: "after 200", num: true }, { key: "final", label: "final", num: true }] })),
            react_1.default.createElement(ui_1.Panel, { title: "Posterior of one tendency", sub: "Beta posterior from the static model's counts at this situation (all finer situations included), prior = pool \u00D7 \u03BA." },
                react_1.default.createElement("div", { className: "controls", style: { paddingTop: 0 } },
                    react_1.default.createElement(ui_1.Select, { label: "Tendency", value: String(tend), options: TENDENCIES.map((t, i) => [String(i), t.label]), onChange: (v) => setTend(Number(v)) }),
                    react_1.default.createElement(ui_1.Slider, { label: "After hand", min: 0, max: hands - 1, step: 1, value: cur, onChange: setCursor, show: (v) => `${v + 1} (${tot} opportunities, ${yes} yes)` })),
                react_1.default.createElement(ui_1.Plot, { height: 240, deps: [session, tend, cur, kappa], data: (c) => [
                        { type: "scatter", mode: "lines", name: "prior (pool)", x: prior.x, y: prior.y, line: { color: c.muted, dash: "dot", width: 1.5 } },
                        { type: "scatter", mode: "lines", name: "posterior", x: grid.x, y: grid.y, line: { color: c.accent, width: 2 }, fill: "tozeroy", fillcolor: c.accent + "22" },
                        ...statesInSession.map((s) => {
                            const v = cell >= 0 ? T.actions.reduce((acc, a) => acc + d.theta_true[s][cell][a], 0) : NaN;
                            return { type: "scatter", mode: "lines", name: `truth if ${theme_1.STATE_LABELS[s]}`, x: [v, v], y: [0, Math.max(...grid.y) * 1.05], line: { color: c.series[s], width: 2, dash: "dash" } };
                        }),
                    ], layout: () => ({ xaxis: { range: [0, 1], title: { text: `P(${T.label.toLowerCase()})` } }, yaxis: { title: { text: "density" } },
                        shapes: [{ type: "rect", x0: ci[0], x1: ci[1], y0: 0, y1: 1, yref: "paper", fillcolor: "rgba(127,127,127,0.10)", line: { width: 0 } }] }) }),
                react_1.default.createElement(ui_1.Legend, { items: [["prior (pool)", "var(--muted)"], ["posterior", "var(--accent)"],
                        ...statesInSession.map((s) => [`truth if ${theme_1.STATE_LABELS[s]}`, `var(--s${s + 1})`])] }),
                react_1.default.createElement("p", { className: "note" },
                    "90% credible interval ",
                    (0, data_1.fmt)(ci[0], 3),
                    " \u2013 ",
                    (0, data_1.fmt)(ci[1], 3),
                    "; dashed lines are the true values of the states this opponent visits (they differ by state, which is why a static average can miss)."))),
        react_1.default.createElement("div", { className: "grid g2", style: { margin: "14px 0" } },
            react_1.default.createElement(ui_1.Panel, { title: "Aggression by street", sub: "Share of bets and raises where one was allowed, with a 90% Beta(1,1) credible interval." },
                react_1.default.createElement(ui_1.Plot, { height: 220, deps: [session], data: (c) => [{
                            type: "bar", x: aggr.map((r) => `${r.street} (n=${r.n})`), y: aggr.map((r) => r.mean), marker: { color: c.series[2] },
                            error_y: { type: "data", symmetric: false, array: aggr.map((r) => r.hi - r.mean), arrayminus: aggr.map((r) => r.mean - r.lo), color: c.ink2, thickness: 1 },
                            hovertemplate: "%{x}: %{y:.2f}<extra></extra>",
                        }], layout: () => ({ yaxis: { range: [0, 1], title: { text: "P(bet or raise)" } }, margin: { l: 48, r: 8, t: 6, b: 40 } }) })),
            react_1.default.createElement(ui_1.Panel, { title: "Response to bet sizes", sub: "Facing a postflop bet or raise, by the price of the call (small < 0.22 \u2264 medium < 0.30 \u2264 large < 0.36 \u2264 over), 90% Dirichlet intervals." },
                react_1.default.createElement(ui_1.Plot, { height: 220, deps: [session], data: (c) => ["fold", "call", "raise"].map((a, j) => ({
                        type: "bar", name: a, x: sizeRows.map((r) => `${r.size} (n=${r.n})`), y: sizeRows.map((r) => r.mean[j]), marker: { color: c.series[j] },
                        error_y: { type: "data", symmetric: false, array: sizeRows.map((r) => r.hi[j] - r.mean[j]), arrayminus: sizeRows.map((r) => r.mean[j] - r.lo[j]), color: c.ink2, thickness: 1 },
                        hovertemplate: `${a}: %{y:.2f}<extra>%{x}</extra>`,
                    })), layout: () => ({ barmode: "group", yaxis: { range: [0, 1] }, margin: { l: 36, r: 8, t: 6, b: 40 } }) }),
                react_1.default.createElement(ui_1.Legend, { items: [["fold", "var(--s1)"], ["call", "var(--s2)"], ["raise", "var(--s3)"]] }))),
        react_1.default.createElement(ui_1.Panel, { title: "Action frequencies by decision family", sub: "Observed shares in this session with 90% Dirichlet credible intervals (uniform prior over legal actions)." },
            react_1.default.createElement("div", { className: "grid g3" }, famRows.filter((r) => r.n > 0).map((r) => (react_1.default.createElement("div", { key: r.name },
                react_1.default.createElement("div", { className: "ps", style: { fontFamily: "var(--mono)" } },
                    r.name,
                    " \u00B7 n = ",
                    r.n),
                react_1.default.createElement(ui_1.Plot, { height: 180, deps: [session], data: (c) => [{
                            type: "bar", x: r.acts, y: r.mean, marker: { color: c.series[0] },
                            error_y: { type: "data", symmetric: false, array: r.hi.map((h, i) => h - r.mean[i]), arrayminus: r.mean.map((m, i) => m - r.lo[i]), color: c.ink2, thickness: 1 },
                            hovertemplate: "%{x}: %{y:.2f}<extra></extra>",
                        }], layout: () => ({ yaxis: { range: [0, 1] }, margin: { l: 36, r: 6, t: 4, b: 30 }, showlegend: false }) }))))))));
}

},
"src/views/mathlab": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MathLab = MathLab;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const beta_1 = require("../engine/beta");
const hmm_1 = require("../engine/hmm");
const sampler_1 = require("../engine/sampler");
const SYM = ["fold", "call", "raise"];
const REPO = "https://github.com/RasmusCodes/poker-opponent-mind-reader/blob/main/tutorials/";
function MathLab() {
    return (react_1.default.createElement("div", null,
        react_1.default.createElement("h2", null, "Mathematics, interactively"),
        react_1.default.createElement("p", { className: "lede" },
            "Each widget runs the same algorithm as the Python package (the TypeScript port is checked against Python's numbers in the test suite). Derivations step by step are in the ",
            react_1.default.createElement("a", { href: REPO, target: "_blank", rel: "noreferrer" }, "tutorials"),
            "."),
        react_1.default.createElement(BetaUpdater, null),
        react_1.default.createElement(Trellis, null),
        react_1.default.createElement(BaumWelch, null),
        react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(Forgetting, null),
            react_1.default.createElement(Simplex, null))));
}
function BetaUpdater() {
    const [a, setA] = react_1.default.useState(2);
    const [b, setB] = react_1.default.useState(6);
    const [obs, setObs] = react_1.default.useState([1, 0, 0, 1, 0]);
    const k = obs.reduce((s, x) => s + x, 0), n = obs.length;
    const post = { a: a + k, b: b + n - k };
    const g = (0, beta_1.betaPdfGrid)(post, 301), pr = (0, beta_1.betaPdfGrid)({ a, b }, 301);
    const lik = pr.x.map((x) => Math.pow(x, k) * Math.pow(1 - x, n - k));
    const lmax = Math.max(...lik) || 1, gmax = Math.max(...g.y);
    const hist = obs.map((_, i) => {
        const kk = obs.slice(0, i + 1).reduce((s, x) => s + x, 0);
        const p = { a: a + kk, b: b + i + 1 - kk };
        const ci = (0, beta_1.betaInterval)(p, 0.9);
        return { m: p.a / (p.a + p.b), lo: ci[0], hi: ci[1] };
    });
    const w = n / (a + b + n);
    return (react_1.default.createElement(ui_1.Panel, { title: "1 \u00B7 Bayes' rule for one tendency (Beta-Binomial)", sub: "Each observation: did the opponent bluff when they bet into you (shown at showdown)? Click to add evidence." },
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Slider, { label: "Prior a (pseudo-bluffs)", min: 0.5, max: 20, step: 0.5, value: a, onChange: setA }),
            react_1.default.createElement(ui_1.Slider, { label: "Prior b (pseudo-value bets)", min: 0.5, max: 20, step: 0.5, value: b, onChange: setB }),
            react_1.default.createElement("button", { className: "btn", onClick: () => setObs([...obs, 1]) }, "+ bluff"),
            react_1.default.createElement("button", { className: "btn ghost", onClick: () => setObs([...obs, 0]) }, "+ value"),
            react_1.default.createElement("button", { className: "btn ghost", onClick: () => setObs([]) }, "reset")),
        react_1.default.createElement("div", { className: "eq" }, `prior Beta(${a}, ${b})  ×  likelihood p^${k}(1−p)^${n - k}  ∝  posterior Beta(${(0, data_1.fmt)(post.a, 1)}, ${(0, data_1.fmt)(post.b, 1)})
posterior mean = (a + k)/(a + b + n) = ${(0, data_1.fmt)(post.a / (post.a + post.b), 3)} = w·(k/n) + (1 − w)·a/(a + b),  w = n/(a + b + n) = ${(0, data_1.fmt)(w, 3)}`),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Plot, { height: 240, deps: [a, b, obs.length, k], data: (c) => [
                    { type: "scatter", mode: "lines", name: "prior", x: pr.x, y: pr.y, line: { color: c.muted, dash: "dot", width: 1.5 } },
                    { type: "scatter", mode: "lines", name: "likelihood (scaled)", x: pr.x, y: lik.map((v) => (v / lmax) * gmax), line: { color: c.series[1], dash: "dash", width: 1.5 } },
                    { type: "scatter", mode: "lines", name: "posterior", x: g.x, y: g.y, line: { color: c.accent, width: 2 }, fill: "tozeroy", fillcolor: c.accent + "22" },
                ], layout: () => ({ xaxis: { range: [0, 1], title: { text: "bluff share p" } }, yaxis: { title: { text: "density" } } }) }),
            react_1.default.createElement(ui_1.Plot, { height: 240, deps: [a, b, obs.length, k], data: (c) => [
                    { type: "scatter", mode: "lines", name: "90% interval", x: [...hist.map((_, i) => i + 1), ...hist.map((_, i) => i + 1).reverse()], y: [...hist.map((h) => h.hi), ...hist.map((h) => h.lo).reverse()], fill: "toself", fillcolor: c.series[0] + "22", line: { width: 0 }, hoverinfo: "skip" },
                    { type: "scatter", mode: "lines+markers", name: "posterior mean", x: hist.map((_, i) => i + 1), y: hist.map((h) => h.m), line: { color: c.series[0], width: 2 }, marker: { size: 8 } },
                ], layout: () => ({ xaxis: { title: { text: "observations" } }, yaxis: { range: [0, 1], title: { text: "estimate" } } }) })),
        react_1.default.createElement(ui_1.Legend, { items: [["prior", "var(--muted)"], ["likelihood", "var(--s2)"], ["posterior", "var(--accent)"], ["posterior mean ± 90%", "var(--s1)"]] })));
}
function hmmParams(stay, eT, eL) {
    const pi = [0.5, 0.5];
    const A = [[stay, 1 - stay], [1 - stay, stay]];
    return { pi, A, E: [eT, eL] };
}
function Trellis() {
    const [stay, setStay] = react_1.default.useState(0.9);
    const [tightFold, setTightFold] = react_1.default.useState(0.7);
    const [looseFold, setLooseFold] = react_1.default.useState(0.25);
    const [obs, setObs] = react_1.default.useState([0, 0, 1, 0, 2, 1, 1, 2, 1, 0]);
    const eT = [tightFold, (1 - tightFold) * 0.65, (1 - tightFold) * 0.35];
    const eL = [looseFold, (1 - looseFold) * 0.6, (1 - looseFold) * 0.4];
    const { pi, A, E } = hmmParams(stay, eT, eL);
    const B = obs.map((o) => [E[0][o], E[1][o]]);
    const P = (0, hmm_1.posteriors)(pi, A, B);
    const V = (0, hmm_1.viterbi)(pi, A, B);
    const T = obs.length;
    const ts = obs.map((_, t) => t + 1);
    const heat = (z, title) => (react_1.default.createElement(ui_1.Plot, { height: 130, deps: [stay, tightFold, looseFold, obs.join("")], data: (c) => [{
                type: "heatmap", z: [z.map((r) => r[0]), z.map((r) => r[1])], x: ts, y: ["Tight", "Loose"], zmin: 0, zmax: 1,
                colorscale: [[0, c.surface2], [1, c.series[0]]], showscale: false, texttemplate: "%{z:.2f}", textfont: { size: 10, color: c.ink },
                hovertemplate: `${title} t=%{x} %{y}: %{z:.3f}<extra></extra>`,
            }], layout: () => ({ margin: { l: 52, r: 8, t: 18, b: 22 }, title: { text: title, font: { size: 11 }, x: 0.01, y: 0.98 } }) }));
    return (react_1.default.createElement(ui_1.Panel, { title: "2 \u00B7 Forward-backward and Viterbi on a two-state opponent", sub: "Click an action to cycle it (fold \u2192 call \u2192 raise). Tight folds more; the opponent switches state with probability 1 \u2212 stay per hand." },
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Slider, { label: "Stay probability", min: 0.5, max: 0.99, step: 0.01, value: stay, onChange: setStay }),
            react_1.default.createElement(ui_1.Slider, { label: "P(fold | tight)", min: 0.05, max: 0.95, step: 0.01, value: tightFold, onChange: setTightFold }),
            react_1.default.createElement(ui_1.Slider, { label: "P(fold | loose)", min: 0.05, max: 0.95, step: 0.01, value: looseFold, onChange: setLooseFold }),
            react_1.default.createElement("button", { className: "btn ghost", onClick: () => setObs([...obs, 1].slice(0, 24)) }, "+ hand"),
            react_1.default.createElement("button", { className: "btn ghost", onClick: () => setObs(obs.slice(0, Math.max(2, obs.length - 1))) }, "\u2212 hand")),
        react_1.default.createElement("div", { className: "chips", style: { margin: "4px 0 8px" } }, obs.map((o, t) => react_1.default.createElement("span", { key: t, className: "chip", onClick: () => setObs(obs.map((x, i) => (i === t ? (x + 1) % 3 : x))) },
            t + 1,
            ": ",
            SYM[o]))),
        react_1.default.createElement("div", { className: "eq" }, `α̂_t = (α̂_{t−1} A) ⊙ b_t / c_t     β̂_t = A (b_{t+1} ⊙ β̂_{t+1}) / c_{t+1}     γ_t = α̂_t ⊙ β̂_t     log P(o) = Σ log c_t = ${(0, data_1.fmt)(P.loglik, 4)}
δ_t(j) = max_i [δ_{t−1}(i) + log A_ij] + log b_t(j)     best path: ${V.path.map((s) => (s === 0 ? "T" : "L")).join(" ")}  (log joint ${(0, data_1.fmt)(V.logprob, 3)})`),
        react_1.default.createElement("div", { className: "grid g3" },
            heat(P.alpha, "α̂ forward: P(state | o_1..o_t)"),
            heat(P.beta.map((r) => { const m = Math.max(...r); return r.map((v) => v / m); }), "β̂ backward (scaled per t)"),
            heat(P.gamma, "γ smoothed: P(state | all o)")),
        react_1.default.createElement(ui_1.Plot, { height: 190, deps: [stay, tightFold, looseFold, obs.join("")], data: (c) => {
                const edges = [];
                for (let t = 1; t < T; t++)
                    for (let j = 0; j < 2; j++) {
                        const i = V.psi[t][j];
                        const onPath = V.path[t] === j && V.path[t - 1] === i;
                        edges.push({ type: "scatter", mode: "lines", x: [t, t + 1], y: [i, j], line: { color: onPath ? c.accent : c.rule, width: onPath ? 3 : 1 }, hoverinfo: "skip", showlegend: false });
                    }
                const nodes = { type: "scatter", mode: "markers+text", x: ts.flatMap((t) => [t, t]), y: ts.flatMap(() => [0, 1]),
                    text: V.delta.flatMap((r) => r.map((v) => v.toFixed(1))), textposition: "top center", textfont: { size: 9, color: c.muted },
                    marker: { size: 12, color: ts.flatMap((_, t) => [V.path[t] === 0 ? c.accent : c.surface2, V.path[t] === 1 ? c.accent : c.surface2]), line: { color: c.ink2, width: 1 } },
                    hovertemplate: "t=%{x} δ=%{text}<extra></extra>", showlegend: false };
                return [...edges, nodes];
            }, layout: () => ({ yaxis: { tickvals: [0, 1], ticktext: ["Tight", "Loose"], range: [-0.5, 1.6] }, xaxis: { title: { text: "Viterbi trellis: back-pointers ψ (lines), log δ (labels), best path highlighted" } }, margin: { l: 52, r: 8, t: 6, b: 40 } }) })));
}
function BaumWelch() {
    const truth = { pi: [0.5, 0.5], A: [[0.95, 0.05], [0.08, 0.92]], E: [[0.7, 0.2, 0.1], [0.2, 0.4, 0.4]] };
    const data = react_1.default.useMemo(() => {
        const r = (0, sampler_1.rng)(11);
        let s = 0;
        const o = [];
        for (let t = 0; t < 300; t++) {
            if (t > 0 && r() > truth.A[s][s])
                s = 1 - s;
            const u = r();
            o.push(u < truth.E[s][0] ? 0 : u < truth.E[s][0] + truth.E[s][1] ? 1 : 2);
        }
        return o;
    }, []);
    const init = { pi: [0.5, 0.5], A: [[0.7, 0.3], [0.3, 0.7]], E: [[0.4, 0.35, 0.25], [0.3, 0.33, 0.37]] };
    const [par, setPar] = react_1.default.useState(init);
    const [hist, setHist] = react_1.default.useState([]);
    const step = (times) => {
        let p = par;
        const h = hist.slice();
        for (let i = 0; i < times; i++) {
            const r = (0, hmm_1.baumWelchStep)(p.pi, p.A, p.E, data);
            h.push(r.loglik);
            p = { pi: r.pi, A: r.A, E: r.E };
        }
        setPar(p);
        setHist(h);
    };
    const rows = [0, 1].map((k) => ({ state: k, fold: par.E[k][0], call: par.E[k][1], raise: par.E[k][2], stay: par.A[k][k] }));
    return (react_1.default.createElement(ui_1.Panel, { title: "3 \u00B7 Learning the parameters: Baum-Welch (EM)", sub: "300 simulated hands from a known 2-state model. Each EM step can only increase the likelihood." },
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement("button", { className: "btn", onClick: () => step(1) }, "EM step"),
            react_1.default.createElement("button", { className: "btn ghost", onClick: () => step(20) }, "20 steps"),
            react_1.default.createElement("button", { className: "btn ghost", onClick: () => { setPar(init); setHist([]); } }, "reset")),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Plot, { height: 220, deps: [hist.length], data: (c) => [{ type: "scatter", mode: "lines+markers", x: hist.map((_, i) => i + 1), y: hist, line: { color: c.series[0], width: 2 }, marker: { size: 6 }, hovertemplate: "iteration %{x}: %{y:.3f}<extra></extra>" }], layout: () => ({ xaxis: { title: { text: "EM iteration" } }, yaxis: { title: { text: "log-likelihood (before the update)" } }, showlegend: false,
                    annotations: hist.length ? [] : [{ text: "Press “EM step” to start from a deliberately poor guess", showarrow: false, xref: "paper", yref: "paper", x: 0.5, y: 0.5 }] }) }),
            react_1.default.createElement("div", { className: "scroll" },
                react_1.default.createElement("table", { className: "t" },
                    react_1.default.createElement("thead", null,
                        react_1.default.createElement("tr", null,
                            react_1.default.createElement("th", null, "state"),
                            react_1.default.createElement("th", { className: "n" }, "P(fold)"),
                            react_1.default.createElement("th", { className: "n" }, "P(call)"),
                            react_1.default.createElement("th", { className: "n" }, "P(raise)"),
                            react_1.default.createElement("th", { className: "n" }, "stay"))),
                    react_1.default.createElement("tbody", null,
                        rows.map((r) => react_1.default.createElement("tr", { key: r.state },
                            react_1.default.createElement("td", null, r.state),
                            react_1.default.createElement("td", { className: "n" }, (0, data_1.fmt)(r.fold)),
                            react_1.default.createElement("td", { className: "n" }, (0, data_1.fmt)(r.call)),
                            react_1.default.createElement("td", { className: "n" }, (0, data_1.fmt)(r.raise)),
                            react_1.default.createElement("td", { className: "n" }, (0, data_1.fmt)(r.stay)))),
                        react_1.default.createElement("tr", null,
                            react_1.default.createElement("td", { className: "ps" }, "truth A"),
                            react_1.default.createElement("td", { className: "n" }, "0.700"),
                            react_1.default.createElement("td", { className: "n" }, "0.200"),
                            react_1.default.createElement("td", { className: "n" }, "0.100"),
                            react_1.default.createElement("td", { className: "n" }, "0.950")),
                        react_1.default.createElement("tr", null,
                            react_1.default.createElement("td", { className: "ps" }, "truth B"),
                            react_1.default.createElement("td", { className: "n" }, "0.200"),
                            react_1.default.createElement("td", { className: "n" }, "0.400"),
                            react_1.default.createElement("td", { className: "n" }, "0.400"),
                            react_1.default.createElement("td", { className: "n" }, "0.920")))),
                react_1.default.createElement("p", { className: "note" }, "Labels can come out swapped (state 0 \u2194 1): the likelihood does not care which state is called which.")))));
}
function Forgetting() {
    const [D, setD] = react_1.default.useState(100);
    const [delta, setDelta] = react_1.default.useState(0.25);
    const [sigma2, setSigma2] = react_1.default.useState(0.2);
    const lams = [];
    for (let l = 0.5; l < 0.9995; l += 0.0025)
        lams.push(l);
    const h = 1 / D;
    const vari = lams.map((l) => sigma2 * (1 - l) / (1 + l));
    const bias = lams.map((l) => delta * delta * h / (1 - (1 - h) * l * l));
    const tot = vari.map((v, i) => v + bias[i]);
    const best = tot.indexOf(Math.min(...tot));
    return (react_1.default.createElement(ui_1.Panel, { title: "4 \u00B7 How fast to forget: bias against variance", sub: "Exponential forgetting with weight \u03BB per hand: noise shrinks with memory, staleness grows with it." },
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Slider, { label: "Regime length D", min: 10, max: 1000, step: 10, value: D, onChange: setD, show: (v) => `${v} hands` }),
            react_1.default.createElement(ui_1.Slider, { label: "Jump \u0394", min: 0.02, max: 0.5, step: 0.01, value: delta, onChange: setDelta }),
            react_1.default.createElement(ui_1.Slider, { label: "Noise \u03C3\u00B2", min: 0.02, max: 0.25, step: 0.01, value: sigma2, onChange: setSigma2 })),
        react_1.default.createElement("div", { className: "eq" }, `MSE(λ) ≈ σ²(1 − λ)/(1 + λ)  +  Δ²·h/(1 − (1 − h)λ²),   h = 1/D
best λ ≈ ${(0, data_1.fmt)(lams[best], 3)}  (memory ≈ ${Math.round(1 / (1 - lams[best]))} hands)`),
        react_1.default.createElement(ui_1.Plot, { height: 220, deps: [D, delta, sigma2], data: (c) => [
                { type: "scatter", mode: "lines", name: "variance", x: lams, y: vari, line: { color: c.series[0], width: 2 } },
                { type: "scatter", mode: "lines", name: "bias²", x: lams, y: bias, line: { color: c.series[1], width: 2 } },
                { type: "scatter", mode: "lines", name: "total", x: lams, y: tot, line: { color: c.ink, width: 2 } },
                { type: "scatter", mode: "markers", name: "best λ", x: [lams[best]], y: [tot[best]], marker: { color: c.accent, size: 10 } },
            ], layout: () => ({ xaxis: { title: { text: "λ" } }, yaxis: { title: { text: "mean squared error" }, type: "log" } }) }),
        react_1.default.createElement(ui_1.Legend, { items: [["variance", "var(--s1)"], ["bias²", "var(--s2)"], ["total", "var(--ink)"]] })));
}
function gammaSample(r, shape) {
    // Marsaglia-Tsang; boost shapes below 1
    if (shape < 1)
        return gammaSample(r, shape + 1) * Math.pow(r(), 1 / shape);
    const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
        let x = 0, v = 0;
        do {
            const u1 = r(), u2 = r();
            x = Math.sqrt(-2 * Math.log(u1 || 1e-12)) * Math.cos(2 * Math.PI * u2);
            v = 1 + c * x;
        } while (v <= 0);
        v = v * v * v;
        const u = r();
        if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v)))
            return d * v;
    }
}
function Simplex() {
    const [cf, setCf] = react_1.default.useState(6);
    const [cc, setCc] = react_1.default.useState(3);
    const [cr, setCr] = react_1.default.useState(1);
    const [alpha0, setAlpha0] = react_1.default.useState(1);
    const alpha = [cf + alpha0, cc + alpha0, cr + alpha0];
    const pts = react_1.default.useMemo(() => {
        const r = (0, sampler_1.rng)(5);
        const out = [];
        for (let i = 0; i < 1200; i++) {
            const g = alpha.map((a) => gammaSample(r, a));
            const s = g[0] + g[1] + g[2];
            out.push(g.map((v) => v / s));
        }
        return out;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cf, cc, cr, alpha0]);
    const xy = (p) => [p[1] + p[2] / 2, (p[2] * Math.sqrt(3)) / 2];
    const a0 = alpha[0] + alpha[1] + alpha[2];
    const mean = alpha.map((a) => a / a0);
    return (react_1.default.createElement(ui_1.Panel, { title: "5 \u00B7 Three actions at once: the Dirichlet posterior", sub: "Each point is one plausible (fold, call, raise) distribution given the counts. Corners: always fold / call / raise." },
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Slider, { label: "Folds seen", min: 0, max: 60, step: 1, value: cf, onChange: setCf }),
            react_1.default.createElement(ui_1.Slider, { label: "Calls seen", min: 0, max: 60, step: 1, value: cc, onChange: setCc }),
            react_1.default.createElement(ui_1.Slider, { label: "Raises seen", min: 0, max: 60, step: 1, value: cr, onChange: setCr }),
            react_1.default.createElement(ui_1.Slider, { label: "Prior \u03B1 each", min: 0.2, max: 10, step: 0.1, value: alpha0, onChange: setAlpha0 })),
        react_1.default.createElement("div", { className: "eq" }, `posterior Dirichlet(${alpha.map((a) => (0, data_1.fmt)(a, 1)).join(", ")}),  mean = (${mean.map((m) => (0, data_1.fmt)(m, 2)).join(", ")})`),
        react_1.default.createElement(ui_1.Plot, { height: 260, deps: [cf, cc, cr, alpha0], data: (c) => [
                { type: "scatter", mode: "lines", x: [0, 1, 0.5, 0], y: [0, 0, Math.sqrt(3) / 2, 0], line: { color: c.axis, width: 1 }, hoverinfo: "skip", showlegend: false },
                { type: "scatter", mode: "markers", x: pts.map((p) => xy(p)[0]), y: pts.map((p) => xy(p)[1]), marker: { color: c.series[0], size: 3, opacity: 0.35 }, hoverinfo: "skip", showlegend: false },
                { type: "scatter", mode: "markers", x: [xy(mean)[0]], y: [xy(mean)[1]], marker: { color: c.series[1], size: 11, line: { color: c.surface, width: 2 } }, name: "posterior mean", hovertemplate: "mean<extra></extra>" },
                { type: "scatter", mode: "text", x: [-0.02, 1.02, 0.5], y: [-0.05, -0.05, Math.sqrt(3) / 2 + 0.05], text: ["fold", "call", "raise"], textfont: { color: c.ink2 }, hoverinfo: "skip", showlegend: false },
            ], layout: () => ({ xaxis: { visible: false, range: [-0.1, 1.1] }, yaxis: { visible: false, range: [-0.1, 0.95], scaleanchor: "x" }, margin: { l: 8, r: 8, t: 8, b: 8 } }) })));
}

},
"src/views/overview": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Overview = Overview;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const QUESTIONS = [
    { id: "RQ1", q: "How many observations are needed to identify a tendency?", exps: ["RQ1-REAL", "RQ1-SYN"], tab: "real" },
    { id: "RQ2", q: "When does a hidden-Markov model beat static opponent statistics?", exps: ["RQ2-REAL", "RQ2-SYN", "EXP-HYBRID", "REP-HYBRID-50NL", "REP-DECOMP-50NL", "EXP-FIXED-SHARE", "REP-FIXED-200NL"], tab: "lab" },
    { id: "RQ3", q: "How quickly should an opponent model adapt?", exps: ["RQ3-REAL", "RQ3-SYN", "EXP-TILT"], tab: "lab" },
    { id: "RQ4", q: "How do we avoid over-fitting to small samples?", exps: ["RQ4-REAL", "RQ4-SYN", "PLU-SHOWDOWN"], tab: "real" },
    { id: "RQ5", q: "Can exploitative strategies earn more than a baseline against simulated opponents?", exps: ["RQ5-SYN"], tab: "strategy" },
];
function Overview({ meta, go }) {
    const byId = new Map(meta.experiments.map((e) => [e.experiment_id, e]));
    const hq = meta.provenance.handhq?.stats ?? {};
    const plu = meta.provenance.pluribus?.stats ?? {};
    return (react_1.default.createElement("div", null,
        react_1.default.createElement("h2", null, "Reading an opponent from the actions they take"),
        react_1.default.createElement("p", { className: "lede" }, "Every action is evidence about how an opponent plays, but only together with its situation: a raise first in from the button and a check-raise on the river say different things. This lab encodes each decision with its situation, keeps Bayesian estimates of what the opponent does in each one, lets hidden behavioural states switch over time (a hidden-Markov model), and asks when that machinery predicts real players better and what acting on it is worth."),
        react_1.default.createElement("div", { className: "grid g4", style: { marginTop: 12 } },
            react_1.default.createElement(ui_1.Kpi, { label: "Real hands (HandHQ 25NL)", value: (0, data_1.fmt)(hq.hands_kept ?? null, 0), note: "6-max, 1-6 July 2009" }),
            react_1.default.createElement(ui_1.Kpi, { label: "Real decisions", value: (0, data_1.fmt)(hq.decisions ?? null, 0), note: "each with its full situation" }),
            react_1.default.createElement(ui_1.Kpi, { label: "Pluribus hands", value: (0, data_1.fmt)(plu.hands_kept ?? null, 0), note: "every hole card known" }),
            react_1.default.createElement(ui_1.Kpi, { label: "Experiments", value: meta.experiments.length, note: "all results downloadable" })),
        react_1.default.createElement("h2", null, "Research questions and what the data said"),
        react_1.default.createElement("div", { className: "panel" }, QUESTIONS.map((rq) => (react_1.default.createElement("div", { className: "rq", key: rq.id },
            react_1.default.createElement("div", { className: "id" }, rq.id),
            react_1.default.createElement("div", null,
                react_1.default.createElement("div", { className: "q" }, rq.q),
                rq.exps.map((id) => {
                    const e = byId.get(id);
                    if (!e)
                        return null;
                    return (react_1.default.createElement("div", { key: id, style: { marginTop: 6 } },
                        react_1.default.createElement("div", { className: "a" }, e.headline),
                        react_1.default.createElement("div", { className: "tags" },
                            react_1.default.createElement("span", { className: "badge" }, id),
                            react_1.default.createElement(ui_1.KindBadge, { kind: e.data_kind }),
                            react_1.default.createElement(ui_1.Verdict, { v: e.verdict }))));
                }),
                react_1.default.createElement("div", { style: { marginTop: 6 } },
                    react_1.default.createElement("a", { href: `#${rq.tab}`, onClick: (ev) => { ev.preventDefault(); go(rq.tab); } }, "Explore \u2192"))))))),
        react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Panel, { title: "How to read the labels" },
                react_1.default.createElement("p", { className: "note", style: { fontSize: 13, color: "var(--ink-2)" } },
                    react_1.default.createElement("b", null, "Synthetic"),
                    ": simulated opponents whose hidden states and true action probabilities are known.",
                    " ",
                    react_1.default.createElement("b", null, "Historical \u00B7 out of sample"),
                    ": real HandHQ hands, parameters fitted on 1-3 July, choices made on 4 July, scored once on 5-6 July as fixed in the pre-registration. ",
                    react_1.default.createElement("b", null, "Historical"),
                    ": descriptive analysis of real hands. Verdicts refer to the pre-registered hypotheses; anything marked exploratory was added after the results were known.")),
            react_1.default.createElement(ui_1.Panel, { title: "What this is not" },
                react_1.default.createElement("p", { className: "note", style: { fontSize: 13, color: "var(--ink-2)" } }, "Not a solver (the sibling project poker-ecosystem computes equilibria) and not an investment signal. The strategy results are a simulation with a simplified bet menu against synthetic opponents: they show what an opponent model can be worth under these assumptions, not a win rate at a real table.")))));
}

},
"src/views/real": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RealData = RealData;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const beta_1 = require("../engine/beta");
const STAT_LABEL = {
    vpip: "VPIP (plays the hand)", pfr: "PFR (raises preflop)", three_bet: "3-bet vs an open", fold_to_three_bet: "folds to a 3-bet",
    flop_cbet: "flop c-bet", fold_to_flop_bet: "folds to a flop bet", raise_flop_bet: "raises a flop bet", river_bet_checked_to: "bets the river when checked to",
};
const FAMILY_ORDER = ["population", "frequency", "leaf_frequency", "static", "forgetting", "mixture", "hmm", "logistic"];
const VARIANT_LABEL = {
    switching: "earlier hands + this hand so far (as tested)",
    across_hands_only: "earlier hands only",
    within_hand_only: "this hand only (resets each hand)",
    fixed_type: "no switching (one state per player)",
};
const withCi = (v, c) => v === null || v === undefined ? "–" : (react_1.default.createElement("span", null,
    (0, data_1.signed)(v, 4),
    c && react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("br", null),
        react_1.default.createElement("span", { style: { fontSize: 11, color: "var(--muted)" } },
            (0, data_1.signed)(c[0], 4),
            " to ",
            (0, data_1.signed)(c[1], 4)))));
// share of the hybrid's gain kept by a restricted variant (the full hybrid is the reference, 100% by definition)
const withShare = (v, c) => v === null || v === undefined ? "–" : (react_1.default.createElement("span", null,
    (0, data_1.pct)(v, 0),
    react_1.default.createElement("br", null),
    react_1.default.createElement("span", { style: { fontSize: 11, color: "var(--muted)" } }, v === 1 ? "reference" : c ? `${(0, data_1.pct)(c[0], 0)} to ${(0, data_1.pct)(c[1], 0)}` : "")));
function RealData() {
    const { data, error } = (0, ui_1.useData)(() => (0, data_1.load)("real.json"));
    const plu = (0, ui_1.useData)(() => (0, data_1.load)("pluribus.json"));
    if (!data)
        return react_1.default.createElement(ui_1.Loading, { error: error });
    return react_1.default.createElement(RealInner, { d: data, plu: plu.data });
}
function ProfileCard({ d, player }) {
    const prof = d.player_profiles?.find((p) => p.player === player);
    if (!prof)
        return null;
    const rows = d.stabilisation.map((s) => {
        const per = prof.stats[s.statistic] ?? {};
        const k = Object.values(per).reduce((acc, v) => acc + v[0], 0);
        const n = Object.values(per).reduce((acc, v) => acc + v[1], 0);
        const prior = { a: s.prior_mean * s.n_star, b: (1 - s.prior_mean) * s.n_star };
        const post = { a: prior.a + k, b: prior.b + n - k };
        const [lo, hi] = (0, beta_1.betaInterval)(post, 0.9);
        return { statistic: STAT_LABEL[s.statistic] ?? s.statistic, k, n, raw: n ? k / n : null, mean: post.a / (post.a + post.b), lo, hi,
            pool: s.prior_mean, weight: n / (n + s.n_star) };
    });
    return (react_1.default.createElement(ui_1.Panel, { title: `Profile of the selected player (${prof.player.slice(0, 10)}…), all six days`, sub: "Posterior mean and 90% interval with the pool's empirical-Bayes prior (strength n*); weight = share of the estimate that comes from the player's own data." },
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Plot, { height: 300, deps: [player], data: (c) => [
                    { type: "scatter", mode: "markers", name: "pool mean", y: rows.map((r) => r.statistic), x: rows.map((r) => r.pool), marker: { color: c.muted, symbol: "line-ns-open", size: 14, line: { width: 2 } }, hovertemplate: "pool %{x:.3f}<extra></extra>" },
                    { type: "scatter", mode: "markers", name: "player", y: rows.map((r) => r.statistic), x: rows.map((r) => r.mean),
                        error_x: { type: "data", symmetric: false, array: rows.map((r) => r.hi - r.mean), arrayminus: rows.map((r) => r.mean - r.lo), color: c.series[0], thickness: 1.5 },
                        marker: { color: c.series[0], size: 9 }, hovertemplate: "%{y}: %{x:.3f}<extra></extra>" },
                ], layout: () => ({ xaxis: { range: [0, 1], title: { text: "frequency" }, tickformat: ".0%" }, margin: { l: 190, r: 14, t: 6, b: 40 } }) }),
            react_1.default.createElement(ui_1.Table, { rows: rows, cols: [{ key: "statistic", label: "statistic" }, { key: "k", label: "yes", num: true, digits: 0 }, { key: "n", label: "opps", num: true, digits: 0 },
                    { key: "raw", label: "raw", num: true, render: (r) => (0, data_1.pct)(r.raw) }, { key: "mean", label: "posterior", num: true, render: (r) => (0, data_1.pct)(r.mean) },
                    { key: "ci", label: "90% interval", num: true, render: (r) => `${(0, data_1.pct)(r.lo)} – ${(0, data_1.pct)(r.hi)}` }, { key: "weight", label: "own weight", num: true, render: (r) => (0, data_1.pct)(r.weight, 0) }] })),
        react_1.default.createElement(ui_1.Legend, { items: [["player (posterior, 90% interval)", "var(--s1)"], ["pool mean", "var(--muted)"]] })));
}
// EXP-FIXED-SHARE: the checks drawn in the chart (the rest are in the tables)
const FS_DRAWN = ["as tested", "HMMs swapped", "thinned histories", "states fitted as fixed types"];
const shareCi = (v, c) => v === null || v === undefined ? "–" : (react_1.default.createElement("span", null,
    (0, data_1.pct)(v, 0),
    c && react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("br", null),
        react_1.default.createElement("span", { style: { fontSize: 11, color: "var(--muted)" } },
            (0, data_1.pct)(c[0], 0),
            " to ",
            (0, data_1.pct)(c[1], 0)))));
const fsLow = (r) => String(r.players_from).startsWith("$0.10");
const fsLabel = (r) => {
    const who = fsLow(r) ? "$0.10/$0.25" : String(r.players_from).replace(", ", " ");
    if (r.group === "as tested")
        return `as tested · ${who}`;
    if (r.group === "HMMs swapped")
        return `other stake's states · ${who}`;
    if (r.group === "states fitted as fixed types")
        return `states fitted as types · ${who}`;
    if (r.group === "thinned histories")
        return `${String(r.detail).split(" ")[0]} of hands kept · ${String(r.detail).split(", ")[1] ?? ""}`;
    return `${r.group} · ${who} · ${r.detail}`;
};
const FS_COLS = [
    { key: "group", label: "check" },
    { key: "players_from", label: "players scored" },
    { key: "hmm_from", label: "states from" },
    { key: "detail", label: "detail" },
    { key: "hybrid_minus_static", label: "hybrid minus static", num: true, render: (r) => withCi(r.hybrid_minus_static, r.hybrid_ci95) },
    { key: "fixed_minus_static", label: "fixed type minus static", num: true, render: (r) => withCi(r.fixed_minus_static, r.fixed_ci95) },
    { key: "switching_minus_fixed", label: "switching minus fixed type", num: true, render: (r) => withCi(r.switching_minus_fixed, r.switching_minus_fixed_ci95) },
    { key: "share_fixed", label: "share kept by the fixed type", num: true, render: (r) => shareCi(r.share_fixed, r.share_ci95) },
];
function FixedSharePanel({ d }) {
    const fs = d.fixed_share;
    const rec = d.records["EXP-FIXED-SHARE"];
    if (!fs || fs.shares.length === 0 || !rec)
        return null;
    const listed = fs.shares.filter((r) => FS_DRAWN.includes(r.group) && (r.group !== "states fitted as fixed types" || String(r.detail).startsWith("rho 0.5")));
    // a share means nothing where the fixed type is worse than static: such rows stay in the table only
    const drawn = listed.filter((r) => r.fixed_minus_static < 0);
    const left = listed.filter((r) => !(r.fixed_minus_static < 0));
    const labels = drawn.map(fsLabel);
    const m = (rec.metrics ?? {});
    const p = (v) => (typeof v === "number" ? (0, data_1.pct)(v, 0) : "–");
    const n4 = (v) => (typeof v === "number" ? Math.abs(v).toFixed(4) : "–");
    const pts = (k) => (typeof m[k] === "number" ? (0, data_1.signed)(100 * m[k], 0) : "–");
    const xlo = Math.min(0, ...drawn.map((r) => r.share_ci95[0])) - 0.05;
    const xhi = Math.max(1, ...drawn.map((r) => r.share_ci95[1])) + 0.05;
    const trace = (c, low) => {
        const rows = drawn.filter((r) => fsLow(r) === low);
        const color = low ? c.series[0] : c.series[1];
        return {
            type: "scatter", mode: "markers", name: low ? "$0.10/$0.25 players" : "$0.25/$0.50 players",
            x: rows.map((r) => r.share_fixed), y: rows.map(fsLabel),
            error_x: { type: "data", symmetric: false, array: rows.map((r) => r.share_ci95[1] - r.share_fixed),
                arrayminus: rows.map((r) => r.share_fixed - r.share_ci95[0]), color, thickness: 2, width: 0 },
            marker: { size: 10, color, line: { color: c.surface, width: 2 } },
            text: rows.map((r) => `95% CI ${(0, data_1.pct)(r.share_ci95[0], 0)} to ${(0, data_1.pct)(r.share_ci95[1], 0)}; ${r.players} players, ${Number(r.test_decisions).toLocaleString()} test decisions`),
            hovertemplate: "%{y}: %{x:.0%}<br>%{text}<extra></extra>",
        };
    };
    return (react_1.default.createElement("div", { style: { marginTop: 14 } },
        react_1.default.createElement(ui_1.Panel, { title: "Why one fixed state kept less of the gain at $0.10/$0.25", sub: react_1.default.createElement("span", null,
                "Exploratory: designed after the H7-H9 result, not pre-registered. Share of the hybrid's gain over the static model that one fixed state per player keeps, with 95% intervals that resample players. ",
                react_1.default.createElement(ui_1.KindBadge, { kind: "historical-oos" })) },
            react_1.default.createElement("p", { className: "ps", style: { margin: "2px 0 8px" } }, rec.headline),
            react_1.default.createElement(ui_1.Plot, { height: 70 + drawn.length * 28, deps: [d], data: (c) => [trace(c, true), trace(c, false)], layout: (c) => ({
                    xaxis: { range: [xlo, xhi], tickformat: ".0%", title: { text: "share of the hybrid's gain kept by one fixed state per player" }, zeroline: false },
                    yaxis: { type: "category", categoryorder: "array", categoryarray: labels, autorange: "reversed", automargin: true },
                    shapes: [0, 1].map((x) => ({ type: "line", x0: x, x1: x, yref: "paper", y0: 0, y1: 1, line: { color: c.axis, width: 1 } })),
                    margin: { l: 10, r: 18, t: 6, b: 44 }, showlegend: false, hovermode: "closest",
                }) }),
            react_1.default.createElement(ui_1.Legend, { items: [["$0.10/$0.25 players", "var(--s1)"], ["$0.25/$0.50 players", "var(--s2)"]] }),
            left.length > 0 && (react_1.default.createElement("p", { className: "note" },
                "Not drawn: ",
                left.map(fsLabel).join("; "),
                ". There the fixed type was worse than the static model, so a share of the gain means nothing; the table has the differences.")),
            react_1.default.createElement("p", { className: "ps", style: { margin: "6px 0 8px" } },
                "Reading (exploratory). Against 7-18 July the gap is clear: ",
                pts("share_diff_25_minus_w23"),
                " points (95% CI",
                " ",
                pts("share_diff_25_minus_w23_ci_lo"),
                " to ",
                pts("share_diff_25_minus_w23_ci_hi"),
                "). Against 1-6 July, with 33 players, it is not: ",
                pts("share_diff_25_minus_w1"),
                " points (",
                pts("share_diff_25_minus_w1_ci_lo"),
                " to ",
                pts("share_diff_25_minus_w1_ci_hi"),
                "). The gap is in the pooling part: one fixed state gains ",
                n4(m.pooling_25),
                " nats per decision over static at $0.10/$0.25 against",
                " ",
                n4(m.pooling_w23),
                " on 7-18 July, while switching adds about the same at both (",
                n4(m.switching_25),
                " and ",
                n4(m.switching_w23),
                "). Two things go with a small pooling part. Long histories: $0.10/$0.25 players have about twice as many decisions each before the test days. Keeping 40% of their hands raises the share to ",
                p(m.thin40_share_mean),
                ", keeping 20% to ",
                p(m.thin20_share_mean),
                ", and within each stake the players with the longest histories gain least from the fixed type. A likely reason, not tested directly: one fixed state shifts every decision the same way, and a long history already shows that shift in the player's own statistics. The tilt: \u03C1 = 0.5 was chosen on validation for the switching hybrid. Chosen for the fixed type it is 0.25 at both stakes, and one fixed state then keeps ",
                p(m.rho_share_25),
                " of the gain at $0.10/$0.25 and ",
                p(m.rho_share_w23),
                " on 7-18 July. The ",
                p(m.share_fixed_25),
                " itself is fragile: with the HMM refitted from two other EM seeds it was ",
                p(m.seed_share_25_min),
                " and ",
                p(m.seed_share_25_max),
                "."),
            react_1.default.createElement(ui_1.Table, { rows: listed, cols: FS_COLS }),
            react_1.default.createElement(ui_1.TableView, { rows: fs.shares, cols: FS_COLS, label: "Every check, including other EM seeds and rho chosen on validation" }),
            react_1.default.createElement(ui_1.TableView, { rows: fs.history, label: "Players split into thirds by their decisions before the test days", cols: [
                    { key: "stake", label: "players" }, { key: "third", label: "third", num: true, digits: 0 },
                    { key: "players", label: "players", num: true, digits: 0 },
                    { key: "pre_test_decisions_median", label: "decisions before the test days (median)", num: true, digits: 0 },
                    { key: "fixed_minus_static", label: "fixed type minus static", num: true, render: (r) => withCi(r.fixed_minus_static, r.fixed_ci95) },
                    { key: "switching_minus_fixed", label: "switching minus fixed type", num: true, render: (r) => withCi(r.switching_minus_fixed, r.switching_minus_fixed_ci95) },
                    { key: "share_fixed", label: "share kept by the fixed type", num: true, render: (r) => shareCi(r.share_fixed, r.share_ci95) }
                ] }),
            react_1.default.createElement(ui_1.TableView, { rows: fs.differences, label: "Differences between the stakes", cols: [
                    { key: "comparison", label: "comparison" },
                    { key: "share_fixed", label: "share kept", num: true, render: (r) => react_1.default.createElement("span", null,
                            (0, data_1.signed)(100 * r.share_fixed, 0),
                            " points",
                            react_1.default.createElement("br", null),
                            react_1.default.createElement("span", { style: { fontSize: 11, color: "var(--muted)" } },
                                (0, data_1.signed)(100 * r.share_fixed_ci95[0], 0),
                                " to ",
                                (0, data_1.signed)(100 * r.share_fixed_ci95[1], 0))) },
                    { key: "fixed_minus_static", label: "fixed type minus static", num: true, render: (r) => withCi(r.fixed_minus_static, r.fixed_minus_static_ci95) },
                    { key: "switching_minus_fixed", label: "switching minus fixed type", num: true, render: (r) => withCi(r.switching_minus_fixed, r.switching_minus_fixed_ci95) }
                ] }),
            react_1.default.createElement(ui_1.TableView, { rows: fs.structure, label: "How much of each HMM's state signal lies between players", cols: [
                    { key: "hmm", label: "HMM" }, { key: "players", label: "players", num: true, digits: 0 },
                    { key: "between_player_share", label: "between-player share", num: true, render: (r) => (0, data_1.pct)(r.between_player_share, 0) },
                    { key: "modal_state_share", label: "time in a player's main state", num: true, render: (r) => (0, data_1.pct)(r.modal_state_share, 0) },
                    { key: "median_expected_duration_hands", label: "median state duration (hands)", num: true, digits: 0 }
                ] }))));
}
// REP-FIXED-200NL (H10-H13): the fixed type with its own tilt on a third stake, next to the exploratory values it tests
const FT_MODEL = {
    switching: "switching hybrid, ρ 0.5 (H10)",
    "fixed_0.25": "one fixed state per player, ρ 0.25 (H11)",
    fixed_type: "one fixed state per player, ρ 0.5",
    across_hands_only: "earlier hands only, ρ 0.5",
    within_hand_only: "this hand only, ρ 0.5",
    hmm: "HMM alone",
};
const FT_RULES = [
    ["H10", "the hybrid beats the static model (interval below zero, at least 0.002)"],
    ["H11", "with ρ 0.25 one fixed state keeps at least 75% of the gain (lower end of the interval at least 50%)"],
    ["H12", "for the fixed type, ρ 0.25 predicts better than ρ 0.5 (interval below zero)"],
    ["H13", "players with the longest histories gain less from pooling than those with the shortest (interval above zero)"],
];
function FixedTypePanel({ d }) {
    const rec = d.records["REP-FIXED-200NL"];
    const ft = d.fixed_type;
    if (!rec || !ft)
        return null;
    const m = (rec.metrics ?? {});
    const gain = typeof m.ci_hi === "number" && m.ci_hi < 0;
    const fsr = d.fixed_share?.shares ?? [];
    const pick = (group, from) => fsr.find((r) => r.group === group && r.players_from === from);
    const settings = [
        ["$0.10/$0.25, 5-6 July", "$0.10/$0.25, 5-6 July"], ["$0.25/$0.50, 5-6 July", "$0.25/$0.50, 5-6 July"],
        ["$0.25/$0.50, 7-18 July", "$0.25/$0.50, 7-18 July"]
    ].map(([label, from]) => ({
        label: `${label} (exploratory)`, r25: pick("rho chosen on validation", from), r50: pick("as tested", from)
    }));
    const rows = settings.map((s) => ({
        label: s.label, v25: s.r25?.share_fixed ?? null, c25: s.r25?.share_ci95 ?? null, v50: s.r50?.share_fixed ?? null, c50: s.r50?.share_ci95 ?? null
    }));
    if (gain)
        rows.push({ label: "$1/$2, 1-18 July (pre-registered)", v25: m.share_fixed_rho025, c25: [m.share_ci_lo, m.share_ci_hi],
            v50: m.share_fixed_rho05, c50: [m.share_fixed_rho05_ci_lo, m.share_fixed_rho05_ci_hi] });
    const shown = rows.filter((r) => r.v25 !== null && r.c25);
    const lows = shown.flatMap((r) => [r.c25?.[0] ?? 0, r.c50?.[0] ?? 0]);
    const highs = shown.flatMap((r) => [r.c25?.[1] ?? 1, r.c50?.[1] ?? 1]);
    const xlo = Math.max(-0.6, Math.min(0, ...lows)) - 0.05;
    const xhi = Math.min(1.6, Math.max(1, ...highs)) + 0.05;
    const trace = (c, which) => {
        const color = which === 25 ? c.series[0] : c.series[1];
        const v = shown.map((r) => (which === 25 ? r.v25 : r.v50));
        const ci = shown.map((r) => (which === 25 ? r.c25 : r.c50) ?? [NaN, NaN]);
        return {
            type: "scatter", mode: "markers", name: which === 25 ? "ρ 0.25" : "ρ 0.5", y: shown.map((r) => r.label), x: v,
            error_x: { type: "data", symmetric: false, array: v.map((x, i) => (x === null ? 0 : ci[i][1] - x)),
                arrayminus: v.map((x, i) => (x === null ? 0 : x - ci[i][0])), color, thickness: 2, width: 0 },
            marker: { size: 10, color, symbol: which === 25 ? "circle" : "diamond", line: { color: c.surface, width: 2 } },
            text: ci.map((c2) => `95% CI ${(0, data_1.pct)(c2[0], 0)} to ${(0, data_1.pct)(c2[1], 0)}`),
            hovertemplate: `%{y}, ρ ${which === 25 ? "0.25" : "0.5"}: %{x:.0%}<br>%{text}<extra></extra>`,
        };
    };
    return (react_1.default.createElement("div", { style: { marginTop: 14 } },
        react_1.default.createElement(ui_1.Panel, { title: "The fixed type with its own tilt, on a third stake ($1/$2)", sub: react_1.default.createElement("span", null,
                "Pre-registered (H10-H13) before the $1/$2 hands were downloaded; it tests what the exploratory analysis above suggested. ",
                react_1.default.createElement(ui_1.KindBadge, { kind: "historical-oos" })) },
            react_1.default.createElement("p", { className: "ps", style: { margin: "2px 0 6px" } }, rec.headline),
            react_1.default.createElement("div", { className: "tags", style: { margin: "4px 0 8px", display: "flex", flexWrap: "wrap", gap: 8 } }, FT_RULES.map(([h]) => react_1.default.createElement("span", { key: h },
                react_1.default.createElement("span", { className: "badge" }, h),
                " ",
                react_1.default.createElement(ui_1.Verdict, { v: m[h] })))),
            react_1.default.createElement("ul", { className: "ps", style: { margin: "0 0 8px 18px", padding: 0 } }, FT_RULES.map(([h, rule]) => react_1.default.createElement("li", { key: h },
                react_1.default.createElement("b", null, h),
                ": ",
                rule,
                "."))),
            shown.length > 0 && (react_1.default.createElement(react_1.default.Fragment, null,
                react_1.default.createElement(ui_1.Plot, { height: 70 + shown.length * 34, deps: [d], data: (c) => [trace(c, 25), trace(c, 50)], layout: (c) => ({
                        xaxis: { range: [xlo, xhi], tickformat: ".0%", title: { text: "share of the hybrid's gain kept by one fixed state per player" }, zeroline: false },
                        yaxis: { type: "category", categoryorder: "array", categoryarray: shown.map((r) => r.label), autorange: "reversed", automargin: true },
                        shapes: [
                            ...[0, 1].map((x) => ({ type: "line", x0: x, x1: x, yref: "paper", y0: 0, y1: 1, line: { color: c.axis, width: 1 } })),
                            { type: "line", x0: 0.75, x1: 0.75, yref: "paper", y0: 0, y1: 1, line: { color: c.axis, width: 1, dash: "dot" } },
                        ],
                        margin: { l: 10, r: 18, t: 6, b: 44 }, showlegend: false, hovermode: "closest",
                    }) }),
                react_1.default.createElement(ui_1.Legend, { items: [["ρ 0.25, the fixed type's own tilt (circle)", "var(--s1)"], ["ρ 0.5, borrowed from the switching hybrid (diamond)", "var(--s2)"]] }),
                react_1.default.createElement("p", { className: "note" },
                    "Dotted line: H11's 75% threshold. The exploratory rows chose \u03C1 0.25 on the same data they score; the $1/$2 row fixed it in advance.",
                    gain ? "" : " The $1/$2 row is not drawn: without a clear gain over static, a share of it means nothing."))),
            react_1.default.createElement(ui_1.Table, { rows: ft.models, cols: [
                    { key: "model", label: "model", render: (r) => FT_MODEL[r.model] ?? r.model },
                    { key: "test_log_loss", label: "test log-loss", num: true, digits: 4 },
                    { key: "mean_diff", label: "minus static", num: true, render: (r) => withCi(r.mean_diff, r.ci95) },
                    { key: "share_of_gain", label: "share of the gain kept", num: true, render: (r) => (r.share_of_gain === null || r.share_of_gain === undefined ? "–" : withShare(r.share_of_gain, r.share_ci95)) }
                ] }),
            react_1.default.createElement(ui_1.TableView, { rows: ft.history, label: "Players split into thirds by history (decisions in the window's training and validation days)", cols: [
                    { key: "rho", label: "fixed type ρ", num: true, digits: 2 }, { key: "third", label: "third", num: true, digits: 0 },
                    { key: "units", label: "player-windows", num: true, digits: 0 },
                    { key: "history_median", label: "history (median decisions)", num: true, digits: 0 },
                    { key: "pooling", label: "pooling: fixed type minus static", num: true, render: (r) => (0, data_1.signed)(r.pooling, 4) }
                ] }),
            react_1.default.createElement(ui_1.TableView, { rows: ft.windows, label: "Windows and cohorts", cols: [
                    { key: "window", label: "window" }, { key: "days", label: "days" },
                    { key: "eligible", label: "eligible warm players", num: true, digits: 0 },
                    { key: "warm_players", label: "warm cohort", num: true, digits: 0 },
                    { key: "hmm_players", label: "HMM training players", num: true, digits: 0 },
                    { key: "test_decisions", label: "test decisions", num: true, digits: 0 }
                ] }),
            react_1.default.createElement(ui_1.TableView, { rows: ft.rho_grid, label: "The tilt \u03C1 on the validation and test days (secondary)", cols: [
                    { key: "model", label: "model" }, { key: "rho", label: "ρ", num: true, digits: 2 },
                    { key: "val_log_loss", label: "validation", num: true, digits: 5 }, { key: "test_log_loss", label: "test", num: true, digits: 5 }
                ] }),
            react_1.default.createElement(ui_1.TableView, { rows: ft.by_window, label: "Each window on its own (secondary)", cols: [
                    { key: "window", label: "window" }, { key: "model", label: "model", render: (r) => FT_MODEL[r.model] ?? r.model },
                    { key: "mean_diff", label: "minus static", num: true, render: (r) => withCi(r.mean_diff, r.ci95) },
                    { key: "share_of_gain", label: "share of the gain kept", num: true, render: (r) => (r.share_of_gain === null || r.share_of_gain === undefined ? "–" : withShare(r.share_of_gain, r.share_ci95)) },
                    { key: "players", label: "players", num: true, digits: 0 }
                ] }),
            react_1.default.createElement(ui_1.TableView, { rows: ft.structure, label: "How much of each window's state signal lies between players", cols: [
                    { key: "window", label: "window" }, { key: "players", label: "players", num: true, digits: 0 },
                    { key: "between_player_share", label: "between-player share", num: true, render: (r) => (0, data_1.pct)(r.between_player_share, 0) },
                    { key: "modal_state_share", label: "time in a player's main state", num: true, render: (r) => (0, data_1.pct)(r.modal_state_share, 0) },
                    { key: "median_expected_duration_hands", label: "median state duration (hands)", num: true, digits: 0 }
                ] }))));
}
function RealInner({ d, plu }) {
    const [stat, setStat] = react_1.default.useState("vpip");
    const [player, setPlayer] = react_1.default.useState(0);
    const sel = (d.records["RQ2-REAL"]?.config?.selected ?? {});
    const scores = d.model_scores.slice().sort((a, b) => FAMILY_ORDER.indexOf(a.family) - FAMILY_ORDER.indexOf(b.family));
    const chosen = scores.filter((r) => ["population", "frequency", "leaf_frequency", "logistic"].includes(r.model) || Object.values(sel).includes(r.model));
    const curves = d.reliability_curves.filter((r) => r.statistic === stat);
    const st = d.stabilisation.find((r) => r.statistic === stat);
    const tl = d.timelines;
    const profs = tl?.profiles ?? [];
    const line = tl?.timelines[player];
    const rep = d.records["REP-HYBRID-50NL"];
    const dec = d.records["REP-DECOMP-50NL"];
    const vOrder = Object.keys(VARIANT_LABEL);
    const decomp = (d.hybrid_decomposition ?? []).slice().sort((a, b) => vOrder.indexOf(a.variant) - vOrder.indexOf(b.variant));
    const hasJul = decomp.some((r) => r.jul_diff !== undefined && r.jul_diff !== null);
    return (react_1.default.createElement("div", null,
        react_1.default.createElement("h2", null, "Real players: HandHQ PokerStars $0.10/$0.25, 6-max, July 2009"),
        react_1.default.createElement("p", { className: "lede" }, "Parameters were fitted on 1-3 July, hyper-parameters chosen on 4 July and every model scored once on 5-6 July, as fixed in the pre-registration. Warm cohort: 300 players with at least 300 hands in both the training and the test period. Cold cohort: 300 players never seen before the test period."),
        react_1.default.createElement("h3", null, "RQ2-RQ4 \u00B7 which model predicts a real player's next action best?"),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Panel, { title: "Test-period log-loss (nats per decision)", sub: "Lower is better. Selected configurations of each family plus the fixed baselines." },
                react_1.default.createElement(ui_1.Plot, { height: 300, deps: [d], data: (c) => [
                        { type: "bar", orientation: "h", name: "warm cohort", y: chosen.map((r) => r.model), x: chosen.map((r) => r.test_log_loss), marker: { color: c.series[0] }, hovertemplate: "%{y}: %{x:.4f}<extra>warm</extra>" },
                        { type: "bar", orientation: "h", name: "cold cohort (new players)", y: chosen.map((r) => r.model), x: chosen.map((r) => r.cold_test_log_loss), marker: { color: c.series[1] }, hovertemplate: "%{y}: %{x:.4f}<extra>cold</extra>" },
                    ], layout: () => ({ barmode: "group", xaxis: { range: [0.55, 0.86], title: { text: "log-loss" } }, margin: { l: 140, r: 14, t: 6, b: 40 } }) }),
                react_1.default.createElement(ui_1.Legend, { items: [["warm cohort", "var(--s1)"], ["cold cohort", "var(--s2)"]] }),
                react_1.default.createElement(ui_1.TableView, { rows: scores, cols: [{ key: "model", label: "model" }, { key: "val_log_loss", label: "validation", num: true, digits: 4 },
                        { key: "test_log_loss", label: "test (warm)", num: true, digits: 4 }, { key: "cold_test_log_loss", label: "test (cold)", num: true, digits: 4 },
                        { key: "test_accuracy", label: "top-1 acc.", num: true, digits: 3 }], label: "All configurations" })),
            react_1.default.createElement(ui_1.Panel, { title: "Pre-registered comparisons", sub: "Mean difference in log-loss (negative = first model better), 95% cluster-bootstrap interval over players, Holm-adjusted p." },
                react_1.default.createElement(ui_1.Table, { rows: d.comparisons, cols: [
                        { key: "comparison", label: "comparison" },
                        { key: "mean_diff", label: "Δ", num: true, render: (r) => (0, data_1.signed)(r.mean_diff) },
                        { key: "ci", label: "95% CI", num: true, render: (r) => { const c = typeof r.ci95 === "string" ? JSON.parse(r.ci95) : r.ci95; return `${(0, data_1.signed)(c[0])} … ${(0, data_1.signed)(c[1])}`; } },
                        { key: "p_holm", label: "p (Holm)", num: true, render: (r) => (r.p_holm === null || r.p_holm === undefined ? "–" : (0, data_1.fmt)(r.p_holm, 4)) },
                        { key: "verdict", label: "verdict", render: (r) => (r.verdict ? react_1.default.createElement(ui_1.Verdict, { v: r.verdict }) : react_1.default.createElement("span", { className: "ps" }, "extra")) },
                    ] }),
                react_1.default.createElement("p", { className: "note" }, "Rows without a verdict are supplementary comparisons, not part of the pre-registered family."))),
        react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Panel, { title: "Diagnostics: calibration on the test days", sub: "Every (decision, action) pair binned by its predicted probability; a calibrated model follows the diagonal." },
                react_1.default.createElement(ui_1.Plot, { height: 280, deps: [d], data: (c) => {
                        const models = Array.from(new Set(d.calibration.map((r) => r.model)));
                        return [
                            { type: "scatter", mode: "lines", x: [0, 1], y: [0, 1], line: { color: c.muted, dash: "dot", width: 1 }, hoverinfo: "skip" },
                            ...models.map((m, i) => {
                                const rows = d.calibration.filter((r) => r.model === m);
                                return { type: "scatter", mode: "lines+markers", name: m, x: rows.map((r) => r.mean_pred), y: rows.map((r) => r.observed),
                                    line: { color: c.series[i], width: 2 }, marker: { size: 7 }, text: rows.map((r) => `${r.n.toLocaleString()} pairs`),
                                    hovertemplate: `${m}: predicted %{x:.2f}, observed %{y:.2f} (%{text})<extra></extra>` };
                            }),
                        ];
                    }, layout: () => ({ xaxis: { range: [0, 1], title: { text: "predicted probability" } }, yaxis: { range: [0, 1], title: { text: "observed frequency" } } }) }),
                react_1.default.createElement(ui_1.Legend, { items: Array.from(new Set(d.calibration.map((r) => r.model))).map((m, i) => [m, `var(--s${i + 1})`]) })),
            react_1.default.createElement(ui_1.Panel, { title: "RQ3 \u00B7 how much memory?", sub: "Static model with counts decaying by \u03BB per hand: validation and test log-loss. \u03BB = 1 is no forgetting." },
                react_1.default.createElement(ui_1.Plot, { height: 260, deps: [d], data: (c) => {
                        const rows = d.lambda_curve.map((r) => ({ ...r, lam: r.lambda === null || r.lambda === undefined ? 1 : r.lambda })).filter((r) => r.family === "forgetting" || r.model === sel.static);
                        rows.sort((a, b) => a.lam - b.lam);
                        return [
                            { type: "scatter", mode: "lines+markers", name: "validation", x: rows.map((r) => r.lam), y: rows.map((r) => r.val_log_loss), line: { color: c.series[0], width: 2 }, marker: { size: 8 } },
                            { type: "scatter", mode: "lines+markers", name: "test", x: rows.map((r) => r.lam), y: rows.map((r) => r.test_log_loss), line: { color: c.series[1], width: 2 }, marker: { size: 8 } },
                        ];
                    }, layout: () => ({ xaxis: { title: { text: "λ (memory ≈ 1/(1−λ) hands)" } }, yaxis: { title: { text: "log-loss" } } }) }),
                react_1.default.createElement(ui_1.Legend, { items: [["validation (4 July)", "var(--s1)"], ["test (5-6 July)", "var(--s2)"]] })),
            react_1.default.createElement(ui_1.Panel, { title: "Exploratory follow-ups", sub: react_1.default.createElement("span", null,
                    "Not pre-registered. ",
                    react_1.default.createElement(ui_1.KindBadge, { kind: "historical-oos" })) },
                react_1.default.createElement("p", { className: "ps", style: { margin: "2px 0 6px" } }, d.records["EXP-HYBRID"]?.headline),
                react_1.default.createElement(ui_1.Table, { rows: d.hybrid, cols: [{ key: "rho", label: "ρ (state tilt)", num: true, digits: 2 }, { key: "val_log_loss", label: "validation", num: true, digits: 5 }, { key: "test_log_loss", label: "test", num: true, digits: 5 }] }),
                react_1.default.createElement("p", { className: "ps", style: { margin: "10px 0 6px" } }, d.records["EXP-TILT"]?.headline),
                react_1.default.createElement(ui_1.Table, { rows: d.tilt, cols: [{ key: "condition", label: "previous hand" }, { key: "decisions", label: "decisions", num: true, digits: 0 },
                        { key: "observed_aggression", label: "bet/raise rate", num: true, render: (r) => (0, data_1.pct)(r.observed_aggression) },
                        { key: "predicted_aggression", label: "predicted", num: true, render: (r) => (0, data_1.pct)(r.predicted_aggression) },
                        { key: "mean_residual_aggression", label: "residual", num: true, render: (r) => (0, data_1.signed)(r.mean_residual_aggression, 3) }] })),
            (rep || dec) && (react_1.default.createElement(ui_1.Panel, { title: "The hybrid, tested again under its own plans", sub: react_1.default.createElement("span", null,
                    "Pre-registered; each on hands no earlier analysis had used ($0.25/$0.50, then $1/$2). ",
                    react_1.default.createElement(ui_1.KindBadge, { kind: "historical-oos" })) },
                rep && (react_1.default.createElement("div", { style: { margin: "2px 0 4px", padding: "8px 10px", border: "1px solid var(--rule)", borderRadius: 8 } },
                    react_1.default.createElement("div", { className: "ps", style: { fontFamily: "var(--mono)", marginBottom: 4 } },
                        "Pre-registered replication on an untouched stake ($0.25/$0.50, 1-6 July) ",
                        react_1.default.createElement(ui_1.Verdict, { v: rep.verdict })),
                    react_1.default.createElement("div", { style: { fontSize: 12.5 } }, rep.headline),
                    rep.metrics?.posthoc_players_better !== undefined && (react_1.default.createElement("div", { className: "ps", style: { marginTop: 4 } },
                        "Only ",
                        rep.metrics.warm_players,
                        " players met the pre-registered rule (300+ hands in training and in test), so the interval is wide. Post-hoc: ",
                        rep.metrics.posthoc_players_better,
                        " of ",
                        rep.metrics.warm_players,
                        " players were predicted better (sign test p = ",
                        (0, data_1.fmt)(rep.metrics.posthoc_sign_test_p, 4),
                        "), and leaving out any one player keeps the difference between ",
                        (0, data_1.signed)(rep.metrics.posthoc_leave_one_out_min, 4),
                        " and ",
                        (0, data_1.signed)(rep.metrics.posthoc_leave_one_out_max, 4),
                        ".")))),
                dec && (react_1.default.createElement("div", { style: { margin: "10px 0 4px", padding: "8px 10px", border: "1px solid var(--rule)", borderRadius: 8 } },
                    react_1.default.createElement("div", { className: "ps", style: { fontFamily: "var(--mono)", marginBottom: 4 } }, "Pre-registered test of where the gain comes from ($0.25/$0.50, 7-18 July)"),
                    react_1.default.createElement("div", { style: { fontSize: 12.5 } }, dec.headline),
                    react_1.default.createElement("div", { className: "tags", style: { marginTop: 6, display: "flex", flexWrap: "wrap", gap: 8 } }, ["H7", "H8", "H9"].map((h) => react_1.default.createElement("span", { key: h },
                        react_1.default.createElement("span", { className: "badge" }, h),
                        " ",
                        react_1.default.createElement(ui_1.Verdict, { v: dec.metrics?.[h] })))),
                    react_1.default.createElement("div", { className: "ps", style: { marginTop: 4 } },
                        "H7: the hybrid beats the static model again (interval below zero, at least 0.002). H8: earlier hands alone keep at least three quarters of the gain (lower end of the 95% interval). H9: switching beats one fixed state per player, and at least half of the gain needs it. Two 6-day windows with the H6 rules: ",
                        dec.metrics?.players,
                        " players (",
                        dec.metrics?.players_in_both_windows,
                        " in both), ",
                        (0, data_1.fmt)(dec.metrics?.test_decisions ?? null, 0),
                        " test decisions."),
                    react_1.default.createElement("div", { className: "ps", style: { marginTop: 4 } },
                        "Reading: the gain comes from the player's earlier hands, not the cards of the current hand. Switching adds a real but smaller part (",
                        typeof dec.metrics?.switching_minus_fixed === "number" ? (0, data_1.signed)(dec.metrics.switching_minus_fixed, 4) : "–",
                        "); ",
                        (0, data_1.pct)(dec.metrics?.share_fixed_type ?? null, 0),
                        " of the gain remains with one fixed state per player, so most of it is a better estimate of how each player plays across situations, not a state that comes and goes. That overturned my post-hoc reading of the table below."))),
                d.records["REP-FIXED-200NL"] && (react_1.default.createElement("div", { style: { margin: "10px 0 4px", padding: "8px 10px", border: "1px solid var(--rule)", borderRadius: 8 } },
                    react_1.default.createElement("div", { className: "ps", style: { fontFamily: "var(--mono)", marginBottom: 4 } }, "Pre-registered test on a third stake ($1/$2, 1-18 July)"),
                    react_1.default.createElement("div", { className: "tags", style: { display: "flex", flexWrap: "wrap", gap: 8 } }, ["H10", "H11", "H12", "H13"].map((h) => react_1.default.createElement("span", { key: h },
                        react_1.default.createElement("span", { className: "badge" }, h),
                        " ",
                        react_1.default.createElement(ui_1.Verdict, { v: d.records["REP-FIXED-200NL"]?.metrics?.[h] })))),
                    react_1.default.createElement("div", { className: "ps", style: { marginTop: 4 } }, "The hybrid on a third stake, and the fixed type with its own tilt: details in the panel below the exploratory analysis.")))))),
        decomp.length > 0 && (react_1.default.createElement("div", { style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Panel, { title: "Where the hybrid's gain comes from", sub: react_1.default.createElement("span", null,
                    "The same hybrid with the state belief restricted. Difference from the static model in nats per decision, 95% cluster-bootstrap interval; negative is better. The first two columns (test days 5-6 July) were computed after the H6 result was known",
                    hasJul ? "; the third is their pre-registered re-test on later hands of the second stake (H8, H9)" : "",
                    ".") },
                react_1.default.createElement(ui_1.Table, { rows: decomp, cols: [{ key: "variant", label: "the state belief uses", render: (r) => VARIANT_LABEL[r.variant] ?? r.variant },
                        { key: "nl25_diff", label: "$0.10/$0.25, 5-6 July", num: true, render: (r) => withCi(r.nl25_diff, r.nl25_ci) },
                        { key: "nl50_diff", label: "$0.25/$0.50, 5-6 July", num: true, render: (r) => withCi(r.nl50_diff, r.nl50_ci) },
                        ...(hasJul ? [{ key: "jul_diff", label: "$0.25/$0.50, 7-18 July", num: true, render: (r) => withCi(r.jul_diff, r.jul_ci) },
                            { key: "jul_share", label: "share of the gain kept, 7-18 July", num: true, render: (r) => withShare(r.jul_share, r.jul_share_ci) }] : [])] }),
                (d.decomposition_windows ?? []).length > 0 && (react_1.default.createElement(ui_1.TableView, { rows: d.decomposition_windows ?? [], label: "Each window on its own, and one long 7-20 July window (secondary)", cols: [
                        { key: "window", label: "window" },
                        { key: "variant", label: "the state belief uses", render: (r) => VARIANT_LABEL[r.variant] ?? r.variant },
                        { key: "mean_diff", label: "minus static", num: true, render: (r) => withCi(r.mean_diff, r.ci95) },
                        { key: "share_of_gain", label: "share of the gain kept", num: true, render: (r) => withShare(r.share_of_gain, r.share_ci95) },
                        { key: "players", label: "players", num: true, digits: 0 }
                    ] }))))),
        react_1.default.createElement(FixedSharePanel, { d: d }),
        react_1.default.createElement(FixedTypePanel, { d: d }),
        react_1.default.createElement("h3", null, "The hidden states the HMM found in real players"),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Panel, { title: `States of the selected model (${tl?.model ?? ""})`, sub: "Family-level frequencies of each state and how long it lasts once entered. Labels are relative to the pool and describe behaviour, not people." },
                react_1.default.createElement(ui_1.Table, { rows: profs, cols: [{ key: "state", label: "#", num: true, digits: 0 }, { key: "label", label: "label" },
                        { key: "open_or_limp", label: "plays first in", num: true, render: (r) => (0, data_1.pct)(r.open_or_limp) },
                        { key: "raise_first_in", label: "raises first in", num: true, render: (r) => (0, data_1.pct)(r.raise_first_in) },
                        { key: "bet_when_checked_to", label: "bets when checked to", num: true, render: (r) => (0, data_1.pct)(r.bet_when_checked_to) },
                        { key: "fold_vs_bet", label: "folds to a bet", num: true, render: (r) => (0, data_1.pct)(r.fold_vs_bet) },
                        { key: "bluff_share", label: "weak share of bets", num: true, render: (r) => (0, data_1.pct)(r.bluff_share) },
                        { key: "expected_duration_hands", label: "lasts (hands)", num: true, digits: 0 },
                        { key: "stationary_share", label: "time share", num: true, render: (r) => (0, data_1.pct)(r.stationary_share) }] })),
            react_1.default.createElement(ui_1.Panel, { title: "Hidden-state timeline of one real player", sub: "Filtered state probabilities after each test-period hand (anonymised HandHQ id)." }, tl ? (react_1.default.createElement(react_1.default.Fragment, null,
                react_1.default.createElement(ui_1.Select, { label: "Player", value: String(player), options: tl.timelines.map((x, i) => [String(i), `${x.player.slice(0, 10)}… (${x.hands} hands)`]), onChange: (v) => setPlayer(Number(v)) }),
                line && react_1.default.createElement(ui_1.Plot, { height: 240, deps: [player], data: (c) => profs.map((p, k) => ({
                        type: "scatter", mode: "lines", stackgroup: "one", name: `${k}: ${p.label}`, x: line.post.map((_, i) => i + 1), y: line.post.map((r) => r[k]),
                        line: { width: 0.5, color: c.series[k % 8] }, fillcolor: c.series[k % 8], hovertemplate: `${k}: %{y:.2f}<extra></extra>`,
                    })), layout: () => ({ yaxis: { range: [0, 1], title: { text: "P(state)" } }, xaxis: { title: { text: "test-period hand" } }, hovermode: "x unified", showlegend: false }) }),
                react_1.default.createElement(ui_1.Legend, { items: profs.map((p, k) => [`${k}: ${p.label}`, `var(--s${(k % 8) + 1})`]) }))) : react_1.default.createElement("p", { className: "ps" }, "No timelines exported."))),
        d.player_profiles && d.player_profiles.length > 0 && tl && (react_1.default.createElement(ProfileCard, { d: d, player: tl.timelines[player]?.player })),
        react_1.default.createElement("h3", null, "RQ1 \u00B7 how many hands until a statistic means something?"),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Panel, { title: "Stabilisation points", sub: "n* = a + b of the Beta prior fitted to all training players by maximum marginal likelihood: after n* opportunities a player's own frequency gets half the weight." },
                react_1.default.createElement(ui_1.Table, { rows: d.stabilisation, cols: [{ key: "statistic", label: "statistic", render: (r) => STAT_LABEL[r.statistic] ?? r.statistic },
                        { key: "prior_mean", label: "pool mean", num: true, render: (r) => (0, data_1.pct)(r.prior_mean) }, { key: "n_star", label: "n*", num: true, digits: 1 },
                        { key: "train_players", label: "players", num: true, digits: 0 }], onRow: (r) => setStat(r.statistic), selected: d.stabilisation.findIndex((r) => r.statistic === stat) }),
                react_1.default.createElement("p", { className: "note" },
                    "Click a row to see its reliability curve. ",
                    d.records["RQ1-REAL"]?.headline)),
            react_1.default.createElement(ui_1.Panel, { title: `Split-half reliability: ${STAT_LABEL[stat] ?? stat}`, sub: "Correlation between two disjoint samples of n opportunities per test-period player, against the prediction n / (n + n*)." },
                react_1.default.createElement(ui_1.Plot, { height: 260, deps: [stat], data: (c) => {
                        const ns = [];
                        for (let n = 1; n <= 400; n *= 1.15)
                            ns.push(n);
                        return [
                            { type: "scatter", mode: "lines", name: "predicted n/(n+n*)", x: ns, y: ns.map((n) => n / (n + (st?.n_star ?? 1))), line: { color: c.muted, dash: "dot", width: 2 } },
                            { type: "scatter", mode: "markers", name: "observed", x: curves.map((r) => r.n), y: curves.map((r) => r.observed), marker: { color: c.series[0], size: 9 },
                                text: curves.map((r) => `${r.players} players`), hovertemplate: "n=%{x}: r=%{y:.3f} (%{text})<extra></extra>" },
                        ];
                    }, layout: () => ({ xaxis: { type: "log", title: { text: "opportunities per player (n)" } }, yaxis: { range: [0, 1], title: { text: "reliability" } } }) }))),
        plu && (react_1.default.createElement(react_1.default.Fragment, null,
            react_1.default.createElement("h3", null, "What showdowns hide: bluff shares with every card known (Pluribus hands)"),
            react_1.default.createElement("div", { className: "grid g2" },
                react_1.default.createElement(ui_1.Panel, { title: "Weak-hand share of postflop bets and raises", sub: "True share (all hole cards known) with 95% bootstrap interval, against the share among bets that reached showdown, which is all a HUD sees." },
                    react_1.default.createElement(ui_1.Plot, { height: 320, deps: [plu], data: (c) => {
                            const rows = plu.players.slice().sort((a, b) => a.true_bluff_share - b.true_bluff_share);
                            return [
                                { type: "scatter", mode: "markers", name: "true (all cards)", y: rows.map((r) => r.player), x: rows.map((r) => r.true_bluff_share),
                                    error_x: { type: "data", symmetric: false, array: rows.map((r) => r.true_bluff_ci_hi - r.true_bluff_share), arrayminus: rows.map((r) => r.true_bluff_share - r.true_bluff_ci_lo), color: c.series[0], thickness: 1 },
                                    marker: { color: c.series[0], size: 9 } },
                                { type: "scatter", mode: "markers", name: "showdowns only", y: rows.map((r) => r.player), x: rows.map((r) => r.showdown_bluff_share), marker: { color: c.series[1], size: 9, symbol: "diamond" } },
                            ];
                        }, layout: () => ({ xaxis: { title: { text: "share of bets made with weak hands" }, tickformat: ".0%" }, margin: { l: 90, r: 14, t: 6, b: 40 } }) }),
                    react_1.default.createElement(ui_1.Legend, { items: [["true (all cards)", "var(--s1)"], ["showdowns only", "var(--s2)"]] })),
                react_1.default.createElement(ui_1.Panel, { title: "By street", sub: plu.record?.headline },
                    react_1.default.createElement(ui_1.Table, { rows: plu.by_street, cols: [{ key: "street", label: "street", render: (r) => ["preflop", "flop", "turn", "river"][r.street] },
                            { key: "aggressive_actions", label: "bets+raises", num: true, digits: 0 }, { key: "shown", label: "shown", num: true, digits: 0 },
                            { key: "true_bluff_share", label: "weak, true", num: true, render: (r) => (0, data_1.pct)(r.true_bluff_share) },
                            { key: "showdown_bluff_share", label: "weak, shown", num: true, render: (r) => (0, data_1.pct)(r.showdown_bluff_share) },
                            { key: "true_value_share", label: "strong, true", num: true, render: (r) => (0, data_1.pct)(r.true_value_share) },
                            { key: "showdown_value_share", label: "strong, shown", num: true, render: (r) => (0, data_1.pct)(r.showdown_value_share) }] }),
                    react_1.default.createElement(ui_1.TableView, { rows: plu.players, cols: [{ key: "player", label: "player" }, { key: "aggressive_actions", label: "bets+raises", num: true, digits: 0 },
                            { key: "true_bluff_share", label: "weak, true", num: true, render: (r) => (0, data_1.pct)(r.true_bluff_share) },
                            { key: "eb_bluff_share", label: "weak, shrunk (EB)", num: true, render: (r) => (0, data_1.pct)(r.eb_bluff_share) },
                            { key: "showdown_bluff_share", label: "weak, shown", num: true, render: (r) => (0, data_1.pct)(r.showdown_bluff_share) },
                            { key: "share_of_bets_shown", label: "bets shown", num: true, render: (r) => (0, data_1.pct)(r.share_of_bets_shown) }], label: "Per-player table" })))))));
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
const contextual_1 = require("../engine/contextual");
const hmm_1 = require("../engine/hmm");
const STREETS = ["Preflop", "Flop", "Turn", "River"];
const BUCKET = ["weak", "medium", "strong"];
function Replay() {
    const r = (0, ui_1.useData)(() => (0, data_1.load)("replay.json"));
    const lab = (0, ui_1.useData)(() => (0, data_1.load)("lab.json"));
    if (!r.data || !lab.data)
        return react_1.default.createElement(ui_1.Loading, { error: r.error ?? lab.error });
    return react_1.default.createElement(ReplayInner, { d: r.data, lab: lab.data });
}
function ReplayInner({ d, lab }) {
    const sources = [...Object.keys(d.synthetic).map((k) => [k, `Synthetic: baseline hero vs ${k.replace(/_/g, " ")}`]),
        ["pluribus", "Pluribus vs professionals (all cards known)"]];
    const [src, setSrc] = react_1.default.useState(sources[0][0]);
    const [hi, setHi] = react_1.default.useState(0);
    const [step, setStep] = react_1.default.useState(0);
    const hands = src === "pluribus" ? d.pluribus : d.synthetic[src];
    const hand = hands[Math.min(hi, hands.length - 1)];
    const K = lab.states.length;
    // filter the whole synthetic session (villain decisions only) once per source
    const session = react_1.default.useMemo(() => {
        if (src === "pluribus")
            return null;
        const decs = [];
        const index = [];
        hands.forEach((h, k) => {
            const ids = [];
            h.decisions.forEach((x) => {
                if (x.player !== "villain") {
                    ids.push(-1);
                    return;
                }
                ids.push(decs.length);
                decs.push({ hand: k, leaf: x.leaf, action: x.action, family: x.family, bucket: h.events.some((e) => e[0] === "show") ? x.bucket : -1, state: x.state });
            });
            index.push(ids);
        });
        const out = (0, contextual_1.filterHMM)({ pi: new Array(K).fill(1 / K), A: (0, hmm_1.stickyMatrix)(K, 150), theta: lab.theta_true, phi: lab.phi_true }, lab.tree, decs);
        const stepOfHand = new Map();
        out.steps.forEach((s, i) => stepOfHand.set(s.hand, i));
        return { out, index, stepOfHand };
    }, [src]);
    // reconstruct the table up to `step` events
    const ev = hand.events;
    const n = hand.players.length;
    const contrib = new Array(n).fill(0);
    const streetC = new Array(n).fill(0);
    if (n === 2) {
        streetC[0] = 0.5;
        streetC[1] = 1;
    }
    else {
        streetC[0] = 0.5;
        streetC[1] = 1;
    }
    const folded = new Set();
    let board = [];
    let street = 0;
    let actIdx = -1;
    let current = -1;
    const lines = [];
    let decCounter = -1;
    for (let i = 0; i < Math.min(step, ev.length); i++) {
        const e = ev[i];
        if (e[0] === "board") {
            board = board.concat(e[1]);
            for (let k = 0; k < n; k++) {
                contrib[k] += streetC[k];
                streetC[k] = 0;
            }
            street += 1;
            lines.push({ text: `— ${STREETS[Math.min(street, 3)]}: ${e[1].join(" ")}`, dec: -1 });
        }
        else if (e[0] === "act") {
            const seat = e[1], kind = e[2], to = e[3];
            decCounter += 1;
            const dd = hand.decisions[decCounter];
            const name = hand.players[seat];
            let text = "";
            if (kind === "f") {
                folded.add(seat);
                text = `${name} folds`;
            }
            else if (kind === "cc") {
                const need = Math.max(...streetC) - streetC[seat];
                text = need > 1e-9 ? `${name} calls ${need.toFixed(1)}` : `${name} checks`;
                streetC[seat] += need;
            }
            else {
                text = `${name} ${Math.max(...streetC) > 1e-9 ? "raises" : "bets"} to ${to.toFixed(1)}`;
                streetC[seat] = to;
            }
            lines.push({ text, dec: decCounter });
            actIdx = seat;
            current = decCounter;
            void dd;
        }
        else if (e[0] === "show") {
            lines.push({ text: `${hand.players[e[1]]} shows ${e[2].join(" ")}`, dec: -1 });
        }
    }
    const pot = contrib.reduce((a, b) => a + b, 0) + streetC.reduce((a, b) => a + b, 0);
    const dec = current >= 0 ? hand.decisions[current] : null;
    const fIdx = session && current >= 0 ? session.index[hi][current] : -1;
    const pred = session && fIdx >= 0 ? session.out.pred[fIdx] : null;
    const stepNo = session ? session.stepOfHand.get(hi) : undefined;
    const prior = session && stepNo !== undefined ? session.out.steps[stepNo].prior : null;
    const trueState = dec && dec.state !== undefined && dec.state !== null ? dec.state : null;
    react_1.default.useEffect(() => { setStep(0); }, [hi, src]);
    return (react_1.default.createElement("div", null,
        react_1.default.createElement("h2", null, "Hand replay"),
        react_1.default.createElement("p", { className: "lede" }, "Step through a hand. In synthetic sessions the filter's belief about the opponent's hidden state is shown before each hand, with its predicted distribution for each opponent action next to the true one. In Pluribus hands every hole card is known, so each bet can be labelled by the strength of the hand behind it."),
        react_1.default.createElement("div", { className: "controls" },
            react_1.default.createElement(ui_1.Select, { label: "Source", value: src, options: sources, onChange: (v) => { setSrc(v); setHi(0); } }),
            react_1.default.createElement(ui_1.Slider, { label: "Hand", min: 0, max: hands.length - 1, step: 1, value: Math.min(hi, hands.length - 1), onChange: setHi, show: (v) => `${v + 1} of ${hands.length}` }),
            react_1.default.createElement(ui_1.Slider, { label: "Step", min: 0, max: ev.length, step: 1, value: step, onChange: setStep, show: (v) => `${v} of ${ev.length} events` }),
            react_1.default.createElement("button", { className: "btn ghost", onClick: () => setStep(Math.max(0, step - 1)) }, "\u25C0 back"),
            react_1.default.createElement("button", { className: "btn", onClick: () => setStep(Math.min(ev.length, step + 1)) }, "next \u25B6")),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement("div", { className: "felt" },
                react_1.default.createElement("div", { className: "seats" }, hand.players.map((p, k) => (react_1.default.createElement("div", { key: k, className: "seat" + (actIdx === k ? " act" : "") + (folded.has(k) ? " out" : "") },
                    react_1.default.createElement("div", { className: "nm" },
                        p,
                        n === 2 ? (k === 0 ? " · BTN/SB" : " · BB") : ""),
                    react_1.default.createElement("div", { className: "cards", style: { margin: "4px 0" } }, (hand.hole[String(k)] ?? [null, null]).map((c, j) => react_1.default.createElement(ui_1.Card, { key: j, c: c }))),
                    react_1.default.createElement("div", { className: "ps" },
                        "stack ",
                        hand.stacks[k].toFixed(1),
                        " bb \u00B7 in ",
                        (contrib[k] + streetC[k]).toFixed(1)))))),
                react_1.default.createElement("div", { style: { display: "flex", alignItems: "center", gap: 12 } },
                    react_1.default.createElement("div", { className: "cards" }, [0, 1, 2, 3, 4].map((i) => react_1.default.createElement(ui_1.Card, { key: i, c: board[i] ?? null }))),
                    react_1.default.createElement("div", { className: "kpi" },
                        react_1.default.createElement("span", { className: "l" }, "pot"),
                        react_1.default.createElement("span", { className: "v" },
                            pot.toFixed(1),
                            " bb"))),
                hand.net && step >= ev.length && react_1.default.createElement("div", { className: "ps" },
                    "Result: ",
                    hand.players.map((p, k) => `${p} ${hand.net[k] >= 0 ? "+" : ""}${hand.net[k].toFixed(1)} bb`).join(" · "))),
            react_1.default.createElement("div", { className: "log" },
                lines.length === 0 && react_1.default.createElement("div", { className: "ps" }, "Press next \u25B6 to deal."),
                lines.map((l, i) => react_1.default.createElement("div", { key: i, className: l.dec === current && l.dec >= 0 ? "cur" : "" }, l.text)))),
        dec && (react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Panel, { title: `Decision: ${dec.player} · ${STREETS[dec.street]} · ${contextual_1.ACTIONS[dec.action]}`, sub: `Situation: ${dec.path}` },
                src === "pluribus" ? (react_1.default.createElement("div", null,
                    react_1.default.createElement("p", null,
                        "Hand strength at this point (made-hand percentile vs random holdings): ",
                        react_1.default.createElement("b", null, (0, data_1.pct)(dec.pct)),
                        " \u2192 ",
                        react_1.default.createElement("b", null, dec.bucket >= 0 ? BUCKET[dec.bucket] : "unknown"),
                        "."),
                    [3, 4, 5].includes(dec.action) && dec.street > 0 && react_1.default.createElement("p", null,
                        "This ",
                        contextual_1.ACTIONS[dec.action],
                        " is a ",
                        react_1.default.createElement("b", null, dec.bucket === 0 ? "bluff or semi-bluff (weak made hand)" : dec.bucket === 2 ? "value bet (strong hand)" : "medium-strength bet"),
                        "."))) : dec.player === "villain" && pred ? (react_1.default.createElement(ui_1.Plot, { height: 220, deps: [hi, current], data: (c) => [
                        { type: "bar", name: "model predicted", x: contextual_1.ACTIONS, y: pred, marker: { color: c.series[0] } },
                        { type: "bar", name: "true probability", x: contextual_1.ACTIONS, y: dec.truth ?? [], marker: { color: c.series[1] } },
                    ], layout: (c) => ({ barmode: "group", yaxis: { range: [0, 1] }, margin: { l: 36, r: 8, t: 6, b: 30 },
                        annotations: [{ x: contextual_1.ACTIONS[dec.action], y: 1, yref: "paper", text: "taken", showarrow: true, arrowhead: 2, ax: 0, ay: -18, font: { color: c.ink } }] }) })) : react_1.default.createElement("p", { className: "ps" }, "The hero's own decision (baseline strategy). Opponent decisions show the model's prediction."),
                src !== "pluribus" && dec.player === "villain" && react_1.default.createElement(ui_1.Legend, { items: [["model predicted", "var(--s1)"], ["true probability", "var(--s2)"]] })),
            prior && (react_1.default.createElement(ui_1.Panel, { title: "Belief about the opponent before this hand", sub: trueState !== null ? `True hidden state this hand: ${theme_1.STATE_LABELS[trueState]}` : "" },
                react_1.default.createElement(ui_1.Plot, { height: 220, deps: [hi, src], data: (c) => [{ type: "bar", x: theme_1.STATE_LABELS.slice(0, K), y: prior, marker: { color: theme_1.STATE_LABELS.slice(0, K).map((_, k) => c.series[k]) },
                            hovertemplate: "%{x}: %{y:.2f}<extra></extra>" }], layout: () => ({ yaxis: { range: [0, 1], title: { text: "probability" } }, margin: { l: 44, r: 8, t: 6, b: 60 } }) }))))),
        react_1.default.createElement("p", { className: "note" },
            d.note,
            hand.file ? ` Source file: ${hand.file}.` : "")));
}

},
"src/views/strategy": function(require, module, exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Strategy = Strategy;
const react_1 = __importDefault(require("react"));
const data_1 = require("../data");
const ui_1 = require("../components/ui");
const beta_1 = require("../engine/beta");
const river_1 = require("../engine/river");
const HEROES = ["baseline", "exploit_population", "exploit_static", "exploit_hmm", "exploit_oracle"];
const HERO_LABEL = { baseline: "Baseline (no model)", exploit_population: "Exploit: pool only", exploit_static: "Exploit: static model",
    exploit_hmm: "Exploit: HMM", exploit_oracle: "Exploit: oracle (true state)" };
function Strategy() {
    const { data, error } = (0, ui_1.useData)(() => (0, data_1.load)("strategy.json"));
    return (react_1.default.createElement("div", null,
        react_1.default.createElement("h2", null, "Strategy: what is exploiting the model worth?"),
        react_1.default.createElement("p", { className: "lede" }, "Five heroes play heads-up against simulated opponents with the same decks (common random numbers). They share one decision skeleton and differ only in where their beliefs come from: none, the pool, a per-opponent static model, the HMM, or the true hidden state. 8 seeds \u00D7 3,000 hands per opponent profile. A simulation with a simplified bet menu, not a real-table win rate."),
        data ? react_1.default.createElement(Results, { d: data }) : react_1.default.createElement(ui_1.Loading, { error: error }),
        react_1.default.createElement(RiverGame, null)));
}
function Results({ d }) {
    const profiles = Array.from(new Set(d.bb100.map((r) => r.profile)));
    const pooled = d.paired.filter((r) => String(r.profile).startsWith("ALL"));
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("div", { className: "panel", style: { marginTop: 10 } },
            react_1.default.createElement("div", { className: "ph" },
                react_1.default.createElement("span", { className: "pt" }, "Win rate by opponent profile (bb/100, 95% interval over seeds)"),
                react_1.default.createElement(ui_1.Verdict, { v: d.record?.verdict })),
            react_1.default.createElement("div", { className: "ps" }, d.record?.headline),
            react_1.default.createElement(ui_1.Plot, { height: 560, deps: [d], data: (c) => HEROES.map((h, i) => {
                    const rows = profiles.map((p) => d.bb100.find((r) => r.profile === p && r.hero === h));
                    return {
                        type: "scatter", mode: "markers", name: HERO_LABEL[h], y: profiles.map((_, k) => k + (i - 2) * 0.16), x: rows.map((r) => r.bb100),
                        error_x: { type: "data", symmetric: false, array: rows.map((r) => r.ci_hi - r.bb100), arrayminus: rows.map((r) => r.bb100 - r.ci_lo), color: c.series[i], thickness: 1.2, width: 0 },
                        marker: { color: c.series[i], size: 8 }, text: profiles.map((p) => p.replace(/_/g, " ")),
                        hovertemplate: `${HERO_LABEL[h]}: %{x:.1f} bb/100<extra>%{text}</extra>`,
                    };
                }), layout: () => ({ xaxis: { title: { text: "hero win rate (bb/100)" } }, margin: { l: 150, r: 14, t: 6, b: 40 },
                    yaxis: { tickvals: profiles.map((_, k) => k), ticktext: profiles.map((p) => p.replace(/_/g, " ")), range: [-0.6, profiles.length - 0.4], zeroline: false } }) }),
            react_1.default.createElement(ui_1.Legend, { items: HEROES.map((h, i) => [HERO_LABEL[h], `var(--s${i + 1})`]) }),
            react_1.default.createElement(ui_1.TableView, { rows: d.bb100, cols: [{ key: "profile", label: "opponent" }, { key: "hero", label: "hero", render: (r) => HERO_LABEL[r.hero] ?? r.hero },
                    { key: "bb100", label: "bb/100", num: true, digits: 1 }, { key: "ci_lo", label: "95% lo", num: true, digits: 1 }, { key: "ci_hi", label: "95% hi", num: true, digits: 1 }] })),
        react_1.default.createElement("div", { className: "grid g2", style: { marginTop: 14 } },
            react_1.default.createElement(ui_1.Panel, { title: "Paired differences vs the baseline", sub: "Same decks, same opponent seed: the difference removes most card luck. Intervals over 8 seeds." },
                react_1.default.createElement(ui_1.Table, { rows: d.paired.filter((r) => !String(r.profile).startsWith("ALL")), max: 60, cols: [{ key: "profile", label: "opponent" }, { key: "comparison", label: "comparison" },
                        { key: "mean", label: "Δ bb/100", num: true, digits: 1 }, { key: "ci", label: "95% CI", num: true, render: (r) => `${(0, data_1.fmt)(r.ci_lo, 1)} … ${(0, data_1.fmt)(r.ci_hi, 1)}` }] })),
            react_1.default.createElement(ui_1.Panel, { title: "Pooled over all profiles (supplementary)", sub: "Not a pre-registered test: every (profile, seed) match counts once." },
                react_1.default.createElement(ui_1.Table, { rows: pooled, cols: [{ key: "comparison", label: "comparison" }, { key: "mean", label: "Δ bb/100", num: true, digits: 1 },
                        { key: "ci", label: "95% CI", num: true, render: (r) => `${(0, data_1.fmt)(r.ci_lo, 1)} … ${(0, data_1.fmt)(r.ci_hi, 1)}` }] }),
                react_1.default.createElement("h3", null, "States the exploiters learned from the training pool"),
                react_1.default.createElement(ui_1.Table, { rows: d.hmm_states, cols: [{ key: "label", label: "state" }, { key: "open_or_limp", label: "plays first in", num: true, render: (r) => (0, data_1.pct)(r.open_or_limp) },
                        { key: "bet_when_checked_to", label: "bets when checked to", num: true, render: (r) => (0, data_1.pct)(r.bet_when_checked_to) },
                        { key: "fold_vs_bet", label: "folds to bet", num: true, render: (r) => (0, data_1.pct)(r.fold_vs_bet) }, { key: "bluff_share", label: "weak share of bets", num: true, render: (r) => (0, data_1.pct)(r.bluff_share) }] })))));
}
function RiverGame() {
    const [pot, setPot] = react_1.default.useState(10);
    const [bet, setBet] = react_1.default.useState(7.5);
    const [k, setK] = react_1.default.useState(3);
    const [n, setN] = react_1.default.useState(10);
    const [a, setA] = react_1.default.useState(2);
    const [b, setB] = react_1.default.useState(5);
    const [trueBeta, setTrueBeta] = react_1.default.useState(0.35);
    const kk = Math.min(k, n);
    const post = { a: a + kk, b: b + n - kk };
    const r = (0, river_1.bayesCall)(post, pot, bet);
    const ci = (0, beta_1.betaInterval)(post, 0.9);
    const g = (0, beta_1.betaPdfGrid)(post, 301);
    const info = (0, river_1.evpi)(post, pot, bet);
    const regret = react_1.default.useMemo(() => (0, river_1.regretCurve)(trueBeta, pot, bet, [0, 2, 5, 10, 20, 40, 80, 160], { a, b }, 2500, 3), [trueBeta, pot, bet, a, b]);
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("h2", null, "The river bluff-catcher, exactly"),
        react_1.default.createElement("div", { className: "grid g2" },
            react_1.default.createElement(ui_1.Panel, { title: "Call or fold against a polarised bet?", sub: "The opponent bets with value hands (we lose) or bluffs (we win). \u03B2 = bluff share of their betting range." },
                react_1.default.createElement("div", { className: "eq" }, `EV(call) = β·(P + B) − (1 − β)·B = β·(P + 2B) − B
call  ⇔  β > α = B / (P + 2B) = ${(0, data_1.fmt)((0, river_1.price)(pot, bet), 3)}      (equilibrium bluff share; MDF = P/(P+B) = ${(0, data_1.fmt)((0, river_1.mdf)(pot, bet), 3)})
posterior β | ${kk} bluffs in ${n} shown bets ~ Beta(${(0, data_1.fmt)(post.a, 1)}, ${(0, data_1.fmt)(post.b, 1)})`),
                react_1.default.createElement("div", { className: "controls" },
                    react_1.default.createElement(ui_1.Slider, { label: "Pot P (bb)", min: 2, max: 40, step: 0.5, value: pot, onChange: setPot }),
                    react_1.default.createElement(ui_1.Slider, { label: "Bet B (bb)", min: 1, max: 40, step: 0.5, value: bet, onChange: setBet }),
                    react_1.default.createElement(ui_1.Slider, { label: "Bluffs seen k", min: 0, max: n, step: 1, value: kk, onChange: setK }),
                    react_1.default.createElement(ui_1.Slider, { label: "Shown bets n", min: 0, max: 60, step: 1, value: n, onChange: setN }),
                    react_1.default.createElement(ui_1.Slider, { label: "Prior a (bluffs)", min: 0.5, max: 20, step: 0.5, value: a, onChange: setA }),
                    react_1.default.createElement(ui_1.Slider, { label: "Prior b (value)", min: 0.5, max: 20, step: 0.5, value: b, onChange: setB })),
                react_1.default.createElement(ui_1.Plot, { height: 230, deps: [pot, bet, kk, n, a, b], data: (c) => [
                        { type: "scatter", mode: "lines", name: "posterior of β", x: g.x, y: g.y, line: { color: c.accent, width: 2 }, fill: "tozeroy", fillcolor: c.accent + "22" },
                        { type: "scatter", mode: "lines", name: "break-even α", x: [r.threshold, r.threshold], y: [0, Math.max(...g.y) * 1.05], line: { color: c.bad, dash: "dash", width: 2 } },
                    ], layout: () => ({ xaxis: { range: [0, 1], title: { text: "β (bluff share)" } }, yaxis: { title: { text: "density" } },
                        shapes: [{ type: "rect", x0: ci[0], x1: ci[1], y0: 0, y1: 1, yref: "paper", fillcolor: "rgba(127,127,127,0.10)", line: { width: 0 } }] }) }),
                react_1.default.createElement(ui_1.Legend, { items: [["posterior of β (shaded: 90% interval)", "var(--accent)"], ["break-even α", "var(--bad)"]] }),
                react_1.default.createElement("p", null,
                    react_1.default.createElement("b", null, r.call ? "Call" : "Fold"),
                    ": posterior mean \u03B2 = ",
                    (0, data_1.fmt)(r.mean, 3),
                    " vs \u03B1 = ",
                    (0, data_1.fmt)(r.threshold, 3),
                    "; EV(call) at the mean = ",
                    (0, data_1.fmt)(r.ev, 2),
                    " bb; P(\u03B2 > \u03B1) = ",
                    (0, data_1.pct)(r.pAbove),
                    ". Value of knowing \u03B2 exactly (EVPI) = ",
                    (0, data_1.fmt)(info, 3),
                    " bb."),
                react_1.default.createElement("p", { className: "note" }, "EV is linear in \u03B2, so the Bayes decision needs only the posterior mean; the uncertainty prices the value of more information.")),
            react_1.default.createElement(ui_1.Panel, { title: "Bayes rule vs raw frequency: expected loss after n showdowns", sub: "Loss relative to knowing \u03B2, averaged over 2,500 simulated samples (seeded)." },
                react_1.default.createElement(ui_1.Slider, { label: "True bluff share \u03B2", min: 0.05, max: 0.8, step: 0.01, value: trueBeta, onChange: setTrueBeta }),
                react_1.default.createElement(ui_1.Plot, { height: 260, deps: [regret], data: (c) => [
                        { type: "scatter", mode: "lines+markers", name: "Bayes (posterior mean)", x: regret.map((x) => x.n), y: regret.map((x) => x.bayes), line: { color: c.series[0], width: 2 }, marker: { size: 8 } },
                        { type: "scatter", mode: "lines+markers", name: "raw frequency (MLE)", x: regret.map((x) => x.n), y: regret.map((x) => x.mle), line: { color: c.series[1], width: 2 }, marker: { size: 8 } },
                    ], layout: () => ({ xaxis: { title: { text: "shown bets observed (n)" } }, yaxis: { title: { text: "expected loss (bb per decision)" } } }) }),
                react_1.default.createElement(ui_1.Legend, { items: [["Bayes (posterior mean)", "var(--s1)"], ["raw frequency (MLE)", "var(--s2)"]] })))));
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
load("src/main");
})();
