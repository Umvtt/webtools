// Everything that moves: the dust, the letters and the light on the buttons. Drawing only.
import { Sound } from "./sound.js?v=7";
import { Soft } from "./soft.js?v=7";

const hash = (x, y) => {
	const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return s - Math.floor(s);
};
const noise = (x, y) => {
	const i = Math.floor(x),
		j = Math.floor(y),
		f = x - i,
		g = y - j,
		u = f * f * (3 - 2 * f),
		v = g * g * (3 - 2 * g);
	return (
		(hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) +
		(hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
	);
};
const gauss = () => Math.random() + Math.random() + Math.random() + Math.random() - 2;
// The same address always gives the same print.
const traits = (seed) => {
	let h = 2166136261;
	for (const c of String(seed || "")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
	const r = () => {
		h = Math.imul(h ^ (h >>> 15), 2246822507);
		h ^= h >>> 13;
		return ((h >>> 0) % 10000) / 10000;
	};
	return {
		o: r() * 80,
		lean: (r() - 0.5) * 0.5,
		cx: (r() - 0.5) * 0.2,
		cy: 0.04 + r() * 0.24,
		f: 10.5 + r() * 5,
		loop: 0.3 + r() * 0.5,
		wave: 1.4 + r() * 1.8,
		sx: 0.7 + r() * 0.5,
		sy: 0.6 + r() * 0.5,
		off: Math.floor(r() * 7) - 3,
		scar: (r() - 0.5) * 1.1,
		cut: r() > 0.5,
	};
};
function skin(u, v, t) {
	if (Math.hypot(u / 0.72, v) > 0.9 + 0.1 * noise(u * 7 + t.o, v * 7)) return false;
	if (t.cut && Math.abs(u * 0.8 + v * 0.6 - t.scar) < 0.012) return false;
	if (noise(u * 10 + t.o, v * 10 + 3) > 0.77 && Math.random() < 0.85) return false;
	const x =
			u -
			t.cx +
			t.lean * (v + 0.1) * 0.5 +
			0.09 * Math.sin(v * t.wave + t.o) +
			0.07 * (noise(u * 3 + t.o, v * 3) - 0.5),
		y = v + t.cy;
	const d =
		(y < 0 ? Math.hypot(x, y * 0.94) : Math.hypot(x * (1 + 0.2 * y), y * t.loop)) +
		0.055 * (noise(u * 4 + t.o, v * 4 + 3) - 0.5);
	return Math.abs(Math.sin(Math.PI * d * t.f)) > 0.66;
}
const CELL = 0.043;
function machine(u, v, t) {
	const a = Math.round(u / CELL),
		b = Math.round(v / CELL);
	if (Math.hypot((a * CELL) / 0.72, b * CELL) > 0.95 || hash(a + t.o, b + 90) < 0.07) return false;
	return (
		Math.max(Math.round(Math.abs(a - t.off) * t.sx), Math.round(Math.abs(b + 3 + t.off) * t.sy)) %
			2 ===
		0
	);
}
const snap = (t) => {
	const c = Math.round(t / CELL) * CELL,
		q = CELL / 4;
	return c + Math.round((t - c) / q) * q;
};
const SIN = Float32Array.from({ length: 1024 }, (_, i) => Math.sin((i / 1024) * Math.PI * 2));
const SHAPES = new Map();
const HALF = new Map();
const store = (key, o) => {
	if (SHAPES.size > 80) SHAPES.delete(SHAPES.keys().next().value);
	SHAPES.set(key, o);
	return o;
};
// Returns x, y and depth for n grains. Prints are 2 units tall; words are 2 units wide.
// A big shape takes longer than one frame. Out of time, it returns null and goes on where it was at the next call.
function shape(kind, seed, n, until = Infinity) {
	const key = kind + "|" + seed + "|" + n;
	if (SHAPES.has(key)) return SHAPES.get(key);
	if (HALF.has(key)) return grains(key, HALF.get(key), until);
	const o = new Float32Array(n * 3),
		t = traits(seed);
	if (kind === "text" || kind === "neat") {
		const c = document.createElement("canvas"),
			g = c.getContext("2d", { willReadFrequently: true }),
			parts = String(seed).match(/[.\-]?[^.\-\s]+|\s+/g) || ["?"],
			lines = [""];
		for (const p of parts) {
			const l = lines.length - 1;
			if (lines[l].trim() && ((lines[l] + p).trim().length > 8 || p[0] === "."))
				lines.push(p.trim());
			else lines[l] += p;
		}
		const face = (s) => "800 " + s + "px Archivo, Arial, sans-serif";
		g.font = face(100);
		const wide = Math.max(...lines.map((l) => g.measureText(l).width), 60),
			size = Math.min(92000 / wide, 560);
		c.width = 960;
		c.height = Math.ceil(lines.length * size * 0.98 + size * 0.3);
		g.font = face(size);
		g.textAlign = "center";
		g.textBaseline = "middle";
		lines.forEach((l, i) => g.fillText(l, 480, size * 0.62 + i * size * 0.98));
		const d = g.getImageData(0, 0, c.width, c.height).data,
			hit = [];
		for (let y = 0; y < c.height; y += 2)
			for (let x = 0; x < 960; x += 2) if (d[(y * 960 + x) * 4 + 3] > 120) hit.push(x, y);
		for (let i = 0; i < n; i++) {
			const k = hit.length ? Math.floor((Math.random() * hit.length) / 2) * 2 : 0;
			o[i * 3] = ((hit[k] || 480) + Math.random() * 2 - 480) / 480;
			o[i * 3 + 1] = ((hit[k + 1] || 0) + Math.random() * 2 - c.height / 2) / 480;
			o[i * 3 + 2] = gauss() * 0.1;
			const w = kind === "neat" ? 0 : Math.random();
			if (w > 0.62) {
				const e = w > 0.9 ? 0.34 : 0.028;
				o[i * 3] += gauss() * e;
				o[i * 3 + 1] += gauss() * e;
			}
		}
		return store(key, o);
	}
	if (kind === "count") {
		const [hit, all] = String(seed).split("/").map(Number),
			R = 0.5 * Math.sqrt((Math.PI * 0.72) / all);
		for (let i = 0; i < n; i++) {
			const c = i % all,
				q = Math.sqrt((c + 0.5) / all) * 0.96,
				a = c * 2.399963,
				r = (c < hit ? Math.sqrt(Math.random()) * 0.64 : Math.random() * 0.2) * R,
				b = Math.random() * 6.283;
			o[i * 3] = Math.cos(a) * q * 0.72 + Math.cos(b) * r;
			o[i * 3 + 1] = Math.sin(a) * q + Math.sin(b) * r;
			o[i * 3 + 2] = 0;
		}
		return store(key, o);
	}
	const job = { kind, t, o, n, i: 0 };
	HALF.set(key, job);
	return grains(key, job, until);
}
function grains(key, job, until) {
	const { kind, t, o, n } = job;
	for (; job.i < n; job.i++) {
		const i = job.i;
		if (i % 128 === 0 && performance.now() > until) return null;
		let u = 0,
			v = 0;
		if (kind === "smudge") {
			const g = gauss(),
				h = gauss();
			u = g * 0.42 + h * 0.34;
			v = h * 0.46 - g * 0.1;
		} else if (kind === "floor") {
			u = gauss() * 0.5;
			v = -Math.abs(gauss()) * (0.02 + 0.34 * Math.exp(-Math.pow(u * 1.7, 2)));
		} else {
			for (let k = 0; k < 120; k++) {
				u = Math.random() * 1.5 - 0.75;
				v = Math.random() * 2 - 1;
				const m =
					kind === "machine" || (kind === "mixed" && u > -0.04 + 0.22 * (noise(v * 4, 2) - 0.5));
				if (m ? machine(u, v, t) : skin(u, v, t)) {
					if (m) {
						u = snap(u);
						v = snap(v);
					}
					break;
				}
			}
		}
		o[i * 3] = u;
		o[i * 3 + 1] = v;
		o[i * 3 + 2] = Math.sqrt(Math.max(0, 1 - (u * u) / 0.53 - v * v)) * 0.34 + gauss() * 0.05;
	}
	HALF.delete(key);
	return store(key, o);
}
// What the big print on the home screen turns into, one after the other.
const CYCLE = [
	["print", "dustprint", "255,186,104"],
	["text", "AI?", "255,128,64"],
	["machine", "orchard", "255,128,64"],
	["text", "Or not?", "120,196,255"],
	["print", "mosswork", "120,196,255"],
];
// The print a click leaves: real ridges, pressed harder in some places than others, with pores and a worn edge.
const PRESSED = [];
function pressed(k) {
	if (PRESSED[k]) return PRESSED[k];
	const n = 1500,
		o = new Float32Array(n * 6),
		t = traits("press" + Math.random());
	Object.assign(t, {
		f: 6.4 + Math.random() * 1.8,
		cx: 0,
		cy: 0.1,
		lean: t.lean * 0.5,
		cut: false,
	});
	for (let i = 0; i < n; i++) {
		let u = 0,
			v = 0,
			push = 0;
		for (let q = 0; q < 160; q++) {
			u = Math.random() * 1.44 - 0.72;
			v = Math.random() * 2 - 1;
			push = 0.3 + 0.7 * noise(u * 2.6 + t.o, v * 2.6 + 9);
			const rim = 1 - Math.hypot(u / 0.72, v);
			if (
				Math.random() < Math.min(1, rim * 3.2 + 0.12) * (0.35 + push * 0.65) &&
				noise(u * 34 + t.o, v * 34) < 0.7 &&
				skin(u, v, t)
			)
				break;
		}
		const r = Math.hypot(u / 0.72, v);
		o.set(
			[
				u,
				v,
				push * (0.45 + Math.random() * 0.55),
				r * 0.09 + Math.random() * 0.04,
				0.55 + Math.random() ** 2 * 0.95,
				0.34 + noise(u * 3 + 40, v * 3 + t.o) * 0.5 + Math.random() * 0.22,
			],
			i * 6,
		);
	}
	return (PRESSED[k] = o);
}
// A point part of the way round a rounded box.
function rim(r, rad, s) {
	const w = r.w - 2 * rad,
		h = r.h - 2 * rad,
		q = (Math.PI * rad) / 2,
		L = 2 * (w + h) + 4 * q;
	let d = s * L;
	const arc = (cx, cy, a) => [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
	if (d < w) return [r.x + rad + d, r.y];
	d -= w;
	if (d < q) return arc(r.x + r.w - rad, r.y + rad, -Math.PI / 2 + d / rad);
	d -= q;
	if (d < h) return [r.x + r.w, r.y + rad + d];
	d -= h;
	if (d < q) return arc(r.x + r.w - rad, r.y + r.h - rad, d / rad);
	d -= q;
	if (d < w) return [r.x + r.w - rad - d, r.y + r.h];
	d -= w;
	if (d < q) return arc(r.x + rad, r.y + r.h - rad, Math.PI / 2 + d / rad);
	d -= q;
	if (d < h) return [r.x, r.y + r.h - rad - d];
	d -= h;
	return arc(r.x + rad, r.y + rad, Math.PI + d / rad);
}
// Grains move 60 times a second. A faster screen shows them on their way: q is how far back the last step still is.
const LIT =
	"uniform vec2 r;uniform vec3 m;uniform float d;varying vec4 k;varying float z;void grain(vec2 o,float s,vec4 c,float on){gl_Position=vec4(o.x/r.x*2.-1.,1.-o.y/r.y*2.,0.,1.);z=s*d;gl_PointSize=z*2.+2.;float l=(1.-smoothstep(0.,210.,distance(o,m.xy)))*m.z*on;k=vec4(mix(c.rgb,vec3(1.,.97,.9),l*.75),min(1.,c.a*(1.+l*.9)));}";
// A grain without light has its size below zero.
const VS = `attribute vec2 p;attribute vec2 v;attribute float s;attribute vec4 c;uniform float q;${LIT}void main(){grain(p-v*q,abs(s),c,step(0.,s));}`;
// The bed never moves by itself, so it is sent once. Rings from clicks run through it here.
const BED = `attribute vec3 p;uniform vec2 o;uniform vec4 w[4];${LIT}void main(){float h=0.;for(int i=0;i<4;i++){float e=abs(distance(p.xy,w[i].xy)-w[i].z*.75);if(e<60.)h=max(h,(1.-e/60.)*(1.-w[i].z/1500.)*w[i].w);}grain(p.xy+o,1.05+h*.9,vec4(.5+h*.5,.68+h*.14,.84-h*.3,p.z+h*.75),1.);}`;
const FS =
	"precision mediump float;varying vec4 k;varying float z;void main(){float d=length(gl_PointCoord-.5)*(z*2.+2.);float a=(1.-smoothstep(z*.5-.4,z*.5+.6,d))+exp(-d*d/(z*z+.6))*.3;a=min(1.,a)*k.a;gl_FragColor=vec4(k.rgb*a,a);}";
// The band along the bottom of the home screen: hand-drawn ridges on the left turn into a machine's grid on the right.
class Ribbon {
	constructor() {
		this.sig = "";
	}
	lay(w, h) {
		const sig = w + "x" + h;
		if (this.sig === sig) return;
		this.sig = sig;
		const n = (this.n = Math.round(Math.min(20000, Math.max(4200, (w * h) / 9))));
		for (const k of ["u", "v", "k", "x", "y", "vx", "vy", "cr", "cg", "cb", "edge"])
			this[k] = new Float32Array(n);
		const C = [
			[120, 196, 255],
			[200, 214, 224],
			[255, 196, 120],
			[255, 128, 64],
		];
		const g = Math.max(9, h / 9);
		for (let i = 0; i < n; i++) {
			let x = 0,
				y = 0,
				kind = 0;
			for (let t = 0; t < 60; t++) {
				x = Math.random() * w;
				y = Math.random() * h;
				const f = x / w,
					m = (f - 0.5) * 2.6 + (noise(x * 0.012, y * 0.03) - 0.5) * 1.1;
				if (m > 0) {
					const a = Math.floor(x / g),
						b = Math.floor(y / g);
					kind = 1;
					if (hash(a, b + 5) < 0.52 + Math.max(0, 0.5 - f) * 0.6) continue;
					const q = g / 5;
					x = (a + 0.12) * g + Math.floor(Math.random() * 4) * q + q * 0.4;
					y = (b + 0.12) * g + Math.floor(Math.random() * 4) * q + q * 0.4;
					break;
				}
				kind = 0;
				const lines =
						(y / h) * 7 +
						Math.sin(x * 0.009) * 1.1 +
						Math.sin(x * 0.021 + 2) * 0.5 +
						noise(x * 0.01, y * 0.02) * 1.2,
					mess = Math.max(0, 1 - Math.abs(f - 0.36) * 7);
				if (Math.random() < mess * 0.4 || Math.abs((((lines % 1) + 1) % 1) - 0.5) < 0.17) break;
			}
			this.u[i] = x;
			this.v[i] = y;
			this.k[i] = kind;
			const at = x / w,
				c = Math.min(2.999, Math.max(0, at * 4 - 0.5)),
				from = C[c | 0],
				to = C[(c | 0) + 1];
			["cr", "cg", "cb"].forEach((q, j) => {
				this[q][i] = (from[j] + (to[j] - from[j]) * (c % 1)) / 255;
			});
			this.edge[i] = Math.min(1, at * 26, (1 - at) * 26);
			this.x[i] = x + (Math.random() - 0.5) * w * 0.4;
			this.y[i] = y - Math.random() * h * 3;
			this.vx[i] = this.vy[i] = 0;
		}
	}
	draw(el, d, T, still, put) {
		const r = d.rect(el);
		if (r.width < 40 || r.height < 8) return;
		this.lay(Math.round(r.width), Math.round(r.height));
		const p = d.p,
			sp = Math.min(60, Math.hypot(p.vx, p.vy)),
			hot = el.dataset.hot === "" || el.dataset.hot === undefined ? -1 : Number(el.dataset.hot),
			n = Math.round(this.n * d.q),
			w = r.width,
			sweep = (((T * 0.13) % 1.5) - 0.25) * w,
			page = d.pages[d.pageOf(el)],
			big = Math.max(1, Math.min(1.4, r.height / 120)) / Math.sqrt(d.q),
			// Reading these once instead of for each of 20,000 grains is most of the speed here.
			{ u: U, v: V, k: M, x, y, vx, vy, cr, cg, cb, edge } = this,
			{ left, top } = r,
			tall = r.height * 0.055,
			steps = d.steps,
			px = p.x - left,
			py = p.y - top,
			pvx = p.vx,
			pvy = p.vy,
			stir = sp > 0.4,
			lo = page ? page.lo - left - 46 : 0,
			hi = page ? page.hi - left + 46 : 0;
		this.h = this.h || [0, 0, 0, 0];
		const h = this.h;
		for (let j = 0; j < 4; j++)
			h[j] += ((hot < 0 ? 0.55 : hot === j ? 1 : 0.16) - h[j]) * (still ? 1 : 1 - 0.88 ** steps);
		for (let i = 0; i < n; i++) {
			const gx = U[i],
				gy =
					still || M[i] ? V[i] : V[i] + SIN[(((T * 0.9 + gx * 0.013) * 162.97) | 0) & 1023] * tall;
			let xi = x[i],
				yi = y[i],
				vxi = vx[i],
				vyi = vy[i];
			if (still) {
				xi = gx;
				yi = gy;
			} else
				for (let s = 0; s < steps; s++) {
					let ax = (gx - xi) * 0.016,
						ay = (gy - yi) * 0.016;
					if (stir) {
						const dx = xi - px,
							dy = yi - py,
							e = dx * dx + dy * dy;
						if (e < 19600) {
							const w = Math.sqrt(e) + 0.01,
								q = (1 - w / 140) * (1 - w / 140) * (0.6 + 0.8 * (((i * 37) % 100) / 100));
							ax += (dx / w) * q * sp * 0.19 + pvx * q * 0.19;
							ay += (dy / w) * q * sp * 0.19 + pvy * q * 0.19;
						}
					}
					vxi = (vxi + ax) * 0.89;
					vyi = (vyi + ay) * 0.89;
					xi += vxi;
					yi += vyi;
				}
			x[i] = xi;
			y[i] = yi;
			vx[i] = vxi;
			vy[i] = vyi;
			const lit = still ? 0 : Math.max(0, 1 - Math.abs(gx - sweep) / 90),
				seen = page ? Math.max(0, Math.min(1, (gx - lo) / 92, (hi - gx) / 92)) : 1,
				on = h[Math.min(3, ((gx / w) * 4) | 0)],
				e = i % 5;
			put(
				left + xi,
				top + yi,
				vxi,
				vyi,
				(0.95 + e * 0.15) * (1 + on * 0.15) * big,
				cr[i] + lit * 0.25,
				cg[i] + lit * 0.25,
				cb[i] + lit * 0.25,
				Math.min(1, (0.28 + e * 0.13) * (0.75 + on * 0.6) + lit * 0.35) * edge[i] * seen,
			);
		}
	}
	push(x, y, pow, el) {
		const { left, top } = el.getBoundingClientRect();
		for (let i = 0; i < this.n; i++) {
			const dx = left + this.x[i] - x,
				dy = top + this.y[i] - y,
				d = Math.hypot(dx, dy) + 0.5,
				f = pow * Math.exp((-d * d) / (90 + pow * 9) ** 2) * (0.35 + 0.65 * (((i * 53) % 97) / 97));
			this.vx[i] += (dx / d) * f;
			this.vy[i] += (dy / d) * f;
		}
	}
}
const STEP = 1000 / 60;
// Six numbers for each grain: place, speed, size and colour.
const SIZE = 6;
const PRETEND = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const cardName = (g) => {
	const e = g.getExtension("WEBGL_debug_renderer_info");
	return String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER));
};
class Dust {
	constructor(root, canvas, glow, off) {
		Object.assign(this, {
			root,
			cv: canvas,
			glow,
			off,
			sw: [],
			puffs: [],
			pages: [],
			prints: [],
			top: 2,
			q: 1,
			fall: 1,
			tx: 0,
			ty: 0,
			t0: performance.now(),
			sound: new Sound(),
			p: { x: -999, y: -999, vx: 0, vy: 0, mx: 0, my: 0, idle: 0, on: 0, hold: 0 },
		});
		// Only a truly weak machine starts with less. All others start with everything.
		if ((navigator.hardwareConcurrency || 8) <= 2 && (navigator.deviceMemory || 8) <= 2) {
			this.top = 1;
			this.q = 0.7;
		}
		this.lost = (e) => {
			e.preventDefault();
			// A graphics driver can restart. If the picture isn't given back, start a new one.
			setTimeout(() => this.gl?.isContextLost() && !this.dead && this.renew(), 1500);
		};
		this.back = () => {
			this.initGL();
			this.wake();
		};
		this.paper(canvas);
		this.halo = Array.from({ length: innerWidth < 700 ? 800 : 1800 }, () => ({
			a: Math.random() * 6.283,
			r: 1 + gauss() * 0.09,
			s: 0.5 + Math.random() * 0.7,
			h: gauss() * 0.05,
		}));
		this.hc = null;
		this.wind = Array.from({ length: innerWidth < 700 ? 130 : 380 }, () => ({
			x: Math.random() * innerWidth,
			y: Math.random() * innerHeight,
			h: new Float32Array(22),
			n: 0,
			l: Math.random() * 200,
			c: Math.floor(Math.random() * 3),
		}));
		this.L = new Map();
		this.motes = Array.from({ length: 240 }, () => ({
			x: Math.random(),
			y: Math.random(),
			a: Math.random() * 6.3,
			s: 0.8 + Math.random() * 1.4,
			dx: 0,
			dy: 0,
			vx: 0,
			vy: 0,
		}));
		this.cl = 0;
		this.rip = [];
		this.band = new Ribbon();
		const on = (o, n, f, x) => {
			o.addEventListener(n, f, x);
			this.offs.push(() => o.removeEventListener(n, f, x));
		};
		this.offs = [];
		this.wake = () => {
			// With movement on, it never stops by itself. The browser pauses it while the tab is hidden.
			this.till = this.tall || this.off ? performance.now() + 6000 : Infinity;
			if (!this.raf) this.raf = requestAnimationFrame(this.tick);
		};
		this.tick = (now) => {
			this.raf = 0;
			const gap = now - (this.last || now);
			this.last = now;
			this.acc = Math.min(50, (this.acc || 0) + (gap || 16.7));
			this.steps = 0;
			while (this.acc >= STEP) {
				this.acc -= STEP;
				this.steps++;
			}
			this.beat = Math.min(3, (gap || STEP) / STEP);
			this.pace();
			if (!this.off && gap > 0 && gap < 1000) this.watch(gap);
			try {
				this.frame(now);
			} catch (e) {
				// One bad frame must not end all movement.
				if (!this.hurt) console.error(e);
				this.hurt = true;
			}
			// The frame itself may have asked for the next one already. A second loop would never end.
			if (!this.raf && performance.now() < this.till) this.raf = requestAnimationFrame(this.tick);
		};
		on(document, "pointermove", (e) => this.move(e), { passive: true });
		on(document, "pointerdown", (e) => {
			this.move(e);
			if (
				this.tall ||
				this.off ||
				e.target.closest("input,textarea,label:not(.lit)") ||
				(e.target.closest(".pan") && !e.target.closest(".lit:not(.pan)"))
			)
				return;
			if (e.pointerType === "mouse" && e.target.closest("[data-stage]")) {
				e.preventDefault();
				if (document.activeElement) document.activeElement.blur();
				this.p.hold = performance.now();
			} else {
				const b = e.target.closest(".lit:not(.pan)");
				this.blast(e.clientX, e.clientY, b ? 8 : 12, b && (b.closest(".box") || b));
			}
		});
		const up = () => {
			const h = this.p.hold;
			if (h) {
				this.p.hold = 0;
				this.blast(this.p.x, this.p.y, 12 + Math.min(26, (performance.now() - h) / 55));
			}
		};
		on(document, "pointerup", up);
		on(document, "pointercancel", up);
		on(document, "click", (e) => {
			const b = e.target.closest(".box");
			if (b && !e.target.closest("button,input,label")) b.querySelector("input").focus();
		});
		on(document.documentElement, "pointerleave", () => {
			this.p.on = 0;
			this.p.hold = 0;
			this.p.vx = this.p.vy = 0;
			this.sound.brush(0);
			this.p.x = this.p.y = -999;
			this.lock = null;
			this.wake();
		});
		on(window, "resize", () => {
			this.bw = 0;
			this.sync();
		});
		if (document.fonts && document.fonts.ready)
			document.fonts.ready.then(() => {
				if (!this.dead) {
					for (const k of SHAPES.keys()) if (/^(text|neat)/.test(k)) SHAPES.delete(k);
					this.sw.forEach((s) => {
						s.sig = "";
					});
					this.sync();
				}
			});
		this.sync();
	}
	paper(canvas, flat) {
		this.gl =
			!flat &&
			canvas.getContext("webgl", {
				alpha: true,
				premultipliedAlpha: true,
				antialias: false,
				depth: false,
				powerPreference: "high-performance",
				failIfMajorPerformanceCaveat: true,
			});
		// Some browsers pretend to have a graphics card. Drawing for one that isn't there is what makes a page crawl.
		if (this.gl && PRETEND.test(cardName(this.gl))) {
			const c = canvas.cloneNode();
			canvas.replaceWith(c);
			return this.paper(c, true);
		}
		this.cv = canvas;
		canvas.addEventListener("webglcontextlost", this.lost);
		canvas.addEventListener("webglcontextrestored", this.back);
		this.soft = this.gl ? null : new Soft(canvas);
		if (this.gl) this.initGL();
		this.wake?.();
	}
	renew() {
		this.renewed = (this.renewed || 0) + 1;
		const c = this.cv.cloneNode();
		this.cv.replaceWith(c);
		this.paper(c, this.renewed > 2);
		this.wake();
	}
	// Draws less only if this machine really can't keep up AND drawing less really helps.
	// A browser that saves energy at 30 frames a second is slow too, but not because of us.
	watch(gap) {
		const w = (this.w ??= { n: -90, sum: 0, good: 0, dead: {}, back: {} });
		if (++w.n <= 0) return;
		w.sum += gap;
		if (w.sum < 4000) return;
		const mid = w.sum / w.n,
			STEPS = { top: [2, 1.5, 1], q: [1, 0.7, 0.5] };
		w.n = -10;
		w.sum = 0;
		if (w.trial) {
			const { k, was, before } = w.trial;
			w.trial = null;
			if (mid > before * 0.87) {
				this[k] = was;
				w.dead[k] = true;
			}
			return;
		}
		const less = (k) => STEPS[k].find((v) => v < this[k]),
			sharp = (devicePixelRatio || 1) > 1,
			k =
				mid > 34 && sharp && !w.dead.top && less("top")
					? "top"
					: mid > 55 && !w.dead.q && less("q")
						? "q"
						: "";
		if (k) {
			w.trial = { k, was: this[k], before: mid };
			this[k] = less(k);
			w.good = 0;
		} else if (mid < 22 && ++w.good > 6) {
			// Whatever kept the machine busy is over: bring it back, twice at most.
			w.good = 0;
			for (const b of ["q", "top"]) {
				const more = STEPS[b].findLast((v) => v > this[b]);
				if (more && (w.back[b] = (w.back[b] || 0) + 1) < 3) {
					this[b] = more;
					break;
				}
			}
		}
	}
	stop() {
		this.dead = 1;
		cancelAnimationFrame(this.raf);
		this.offs.forEach((f) => f());
		this.sound.stop();
	}
	initGL() {
		const g = this.gl,
			mk = (t, s) => {
				const o = g.createShader(t);
				g.shaderSource(o, s);
				g.compileShader(o);
				return o;
			},
			build = (vs, at, names) => {
				const P = g.createProgram();
				g.attachShader(P, mk(g.VERTEX_SHADER, vs));
				g.attachShader(P, mk(g.FRAGMENT_SHADER, FS));
				at.forEach((n, i) => g.bindAttribLocation(P, i, n));
				g.linkProgram(P);
				const u = {};
				for (const n of names) u[n] = g.getUniformLocation(P, n);
				return { P, u, b: g.createBuffer() };
			};
		this.dyn = build(VS, ["p", "v", "s", "c"], ["r", "m", "d", "q"]);
		this.low = build(BED, ["p"], ["r", "m", "d", "o", "w"]);
		this.bw = this.k = 0;
		g.enableVertexAttribArray(0);
		g.enable(g.BLEND);
		g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
	}
	// One look at each element per frame, before anything is written: asking again later would lay the page out again.
	rect(e) {
		let r = this.seen.get(e);
		if (!r) this.seen.set(e, (r = e.getBoundingClientRect()));
		return r;
	}
	move(e) {
		const p = this.p;
		if (p.on && !this.off) {
			p.mx += e.clientX - p.x;
			p.my += e.clientY - p.y;
			const sp = Math.hypot(p.vx, p.vy);
			this.sound.brush(sp, e.clientX);
			const from = this.p,
				n = this.cl ? Math.min(6, Math.hypot(e.clientX - p.x, e.clientY - p.y) / 5) : 0;
			for (let i = 0; i < n && this.puffs.length < 420; i++) {
				const f = Math.random(),
					o = 2 + Math.random() * 7,
					v = 0.3 + Math.random() * 1.1,
					s = 0.9 + Math.random() * 1.3,
					nx = -p.vy / (sp + 0.01),
					ny = p.vx / (sp + 0.01);
				for (const k of [-1, 1])
					this.puffs.push({
						x: from.x + (e.clientX - from.x) * f + nx * o * k,
						y: from.y + (e.clientY - from.y) * f + ny * o * k,
						vx: p.vx * 0.09 + nx * v * k,
						vy: p.vy * 0.09 + ny * v * k,
						l: 1,
						s,
					});
			}
		}
		p.x = e.clientX;
		p.y = e.clientY;
		p.on = 1;
		const b =
			(e.pointerType !== "touch" && e.target.closest && e.target.closest(".lit:not(.box),.big")) ||
			null;
		if (b !== this.lock) {
			this.lock = b;
			if (b) {
				const r = b.getBoundingClientRect();
				this.sound.hover(r.left + r.width / 2);
				this.hop(b);
			}
		}
		this.wake();
	}
	// The pointer's speed in dots per 1/60 second. Per frame would push less the faster a screen is.
	pace() {
		const p = this.p,
			b = this.beat;
		p.idle += b;
		p.vx *= 0.8 ** b;
		p.vy *= 0.8 ** b;
		if (!p.mx && !p.my) return;
		const n = Math.min(2, p.idle),
			k = 1 - 0.5 ** n;
		p.vx += (p.mx / n - p.vx) * k;
		p.vy += (p.my / n - p.vy) * k;
		p.mx = p.my = p.idle = 0;
	}
	// The letters of a label lift once, and always finish, even if the pointer leaves early.
	hop(b) {
		if (this.off || this.tall || performance.now() < (b.busy || 0)) return;
		if (b.twin) this.hop(b.twin);
		const l = b.querySelectorAll("[data-b]");
		b.busy = performance.now() + l.length * 16 + 380;
		l.forEach((e, i) =>
			e.animate(
				[
					{ transform: "none" },
					{ transform: "translateY(-14%)", offset: 0.4 },
					{ transform: "none" },
				],
				{ duration: 380, delay: i * 16, easing: "ease-in-out" },
			),
		);
	}
	// How far the pointer is from the nearest solid thing. Dust behind it would look cut off there.
	clear(x, y) {
		let m = 999;
		for (const e of this.X.so) {
			const r = e.getBoundingClientRect();
			if (r.width)
				m = Math.min(
					m,
					Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)),
				);
		}
		return m;
	}
	blast(x, y, pow, btn, loud = true) {
		if (this.off) return;
		if (this.X.rb) this.band.push(x, y, pow, this.X.rb);
		for (const s of this.sw)
			for (let i = 0; i < s.n; i++) {
				const dx = s.x[i] - x,
					dy = s.y[i] - y,
					d2 = dx * dx + dy * dy,
					f = pow * Math.exp(-d2 / (90 + pow * 9) ** 2) * (0.35 + 0.65 * (((i * 53) % 97) / 97)),
					d = Math.sqrt(d2) + 0.5;
				s.vx[i] += (dx / d) * f;
				s.vy[i] += (dy / d) * f;
			}
		for (const m of this.motes) {
			const dx = m.x * innerWidth + m.dx - x,
				dy = m.y * innerHeight + m.dy - y,
				d = Math.hypot(dx, dy) + 1,
				f = pow * 0.7 * Math.exp((-d * d) / 90000);
			m.vx += (dx / d) * f;
			m.vy += (dy / d) * f;
		}
		if (btn) {
			const r = btn.getBoundingClientRect(),
				q = { x: r.left, y: r.top, w: r.width, h: r.height },
				rad = Math.min(parseFloat(getComputedStyle(btn).borderTopLeftRadius) || 0, r.height / 2),
				n = Math.min(260, Math.round((r.width + r.height) / 2.6)),
				cx = r.left + r.width / 2,
				cy = r.top + r.height / 2;
			for (let i = 0; i < n; i++) {
				const [a, b] = rim(q, rad, (i + 0.5) / n),
					ex = Math.max(-1, Math.min(1, (a - cx) / (r.width / 2))),
					ey = Math.max(-1, Math.min(1, (b - cy) / (r.height / 2))),
					nx = Math.abs(ex) > 0.98 ? ex : ex * 0.35,
					ny = Math.abs(ey) > 0.9 ? ey : ey * 0.35,
					h = hash(Math.round(Math.abs(a - cx)), Math.round(Math.abs(b - cy)) + 7),
					v = 0.4 + h * h * 4.2;
				this.puffs.push({
					x: a,
					y: b,
					vx: nx * v,
					vy: ny * v,
					l: 0.75 + h * 0.3,
					s: 0.7 + h * 1.2,
				});
			}
		} else
			for (let r = 1; r <= 3; r++) {
				const n = 12 + r * 8,
					v = pow * 0.17 * r;
				for (let i = 0; i < n / 2; i++) {
					const a = ((i + Math.random()) / n) * 6.2832,
						f = v * (0.55 + Math.random() * 0.6),
						s = (2.1 - r * 0.4) * (0.6 + Math.random() * 0.7);
					// Always two, opposite each other: uneven like dust, but never lopsided.
					for (const k of [-1, 1])
						this.puffs.push({ x, y, vx: Math.cos(a) * f * k, vy: Math.sin(a) * f * k, l: 1, s });
				}
			}
		this.rip.push({ x, y, t: performance.now(), p: Math.min(1, pow / 16) });
		if (this.rip.length > 4) this.rip.shift();
		for (const s of this.L.values())
			for (const o of s.l) {
				const dx = o.px - x,
					dy = o.py - y,
					d = Math.hypot(dx, dy) + 1,
					f = pow * 1.5 * Math.exp((-d * d) / (110 + pow * 7) ** 2);
				o.vx += (dx / d) * f;
				o.vy += (dy / d) * f;
				o.vr += (dx > 0 ? 1 : -1) * f * 0.012;
			}
		if (pow < 14 && !btn && this.clear(x, y) > 34) {
			this.turnOf = ((this.turnOf || 0) + 1) % 6;
			this.prints.push({
				x,
				y,
				o: pressed(this.turnOf),
				a: (Math.random() - 0.5) * 0.7,
				age: 0,
			});
			if (this.prints.length > 5) this.prints.shift();
		}
		if (loud) this.sound.press(pow, x, Boolean(btn));
		this.wake();
	}
	// One page wipes the other away, like a brush over dust. Text, buttons and dust share one edge.
	// A new click never cuts a wipe short: the next one starts on top, and going back turns it around.
	wipe(from, to, way) {
		if (!this.pages.length) this.pages = [{ el: from }];
		const at = this.pages.findIndex((p) => p.el === to);
		this.pages.forEach((p, i) => (p.dir = at >= 0 && i > at ? -1 : 1));
		if (at < 0) {
			this.brushed ??= Array.from({ length: 3600 }, () => ({
				y: Math.random(),
				d: Math.random() ** 2.4,
				s: 0.7 + Math.random() ** 2 * 1.9,
				c: Math.random(),
				h: gauss() * 9,
			}));
			const key = Math.random() * 99;
			this.pages.push({
				el: to,
				way,
				dir: 1,
				f: 0,
				v: 1 / 640,
				torn: Float32Array.from(
					this.brushed,
					(o) => (noise(o.y * innerHeight * 0.012, key) - 0.5) * 90 + o.h,
				),
			});
		}
		for (const { el } of this.pages) {
			el.hidden = false;
			el.inert = el !== to;
			el.classList.toggle("leave", el !== to);
		}
		this.goal = to;
		this.wiped = performance.now();
		this.edge();
		this.wake();
	}
	edge() {
		if (!this.pages.length) return;
		const now = performance.now(),
			dt = Math.min(50, now - this.wiped),
			W = innerWidth,
			P = this.pages,
			turn = 1 - Math.exp(-dt / 60);
		this.wiped = now;
		for (const p of P.slice(1)) {
			p.v += (p.dir / 640 - p.v) * turn;
			p.f = Math.max(0, Math.min(1, p.f + p.v * dt));
			const e = p.f < 0.5 ? 2 * p.f * p.f : 1 - (2 - 2 * p.f) ** 2 / 2,
				x = p.way > 0 ? -90 + (W + 180) * e : W + 90 - (W + 180) * e;
			p.vx = p.x === undefined || !dt ? 0 : ((x - p.x) / dt) * STEP;
			p.x = x;
		}
		const done = P.findLastIndex((p) => p.f === 1 && p.dir > 0),
			keep = P.filter((p, i) => i >= done && !(p.f === 0 && p.dir < 0));
		for (const p of P) if (!keep.includes(p)) this.drop(p.el, true);
		if (keep.length < 2) return this.land();
		keep[0].x = undefined;
		this.pages = keep;
		keep.forEach((p, i) => {
			// Each page shows between its own edge and the edges of those above it.
			let lo = -1e4,
				hi = 1e4;
			const cut = (q, own) => {
				if (own === q.way > 0) hi = Math.min(hi, q.x);
				else lo = Math.max(lo, q.x);
			};
			if (i) cut(p, true);
			for (const q of keep.slice(i + 1)) cut(q, false);
			p.lo = lo;
			p.hi = hi;
			const s = p.el.style,
				[a, b, c, d] = [lo - 46, lo + 46, hi - 46, hi + 46].map((x) => `${x.toFixed(1)}px`);
			if (this.soft)
				s.clipPath =
					hi <= lo
						? "inset(50%)"
						: `inset(0 ${Math.max(0, W - hi).toFixed(1)}px 0 ${Math.max(0, lo).toFixed(1)}px)`;
			else
				s.maskImage =
					hi - lo < 92
						? `linear-gradient(transparent, transparent)`
						: `linear-gradient(90deg,transparent ${a},#000 ${b},#000 ${c},transparent ${d})`;
		});
	}
	drop(el, hide) {
		el.style.maskImage = el.style.clipPath = "";
		el.classList.remove("leave");
		el.inert = false;
		if (hide) el.hidden = true;
	}
	// Ends every wipe at once.
	land() {
		if (!this.pages.length) return;
		for (const { el } of this.pages) this.drop(el, el !== this.goal);
		this.pages = [];
		this.sync();
	}
	pageOf(e) {
		return this.pages.findIndex((p) => p.el.contains(e));
	}
	gather() {
		const Q = (q) => [...this.root.querySelectorAll(q)].filter((e) => e.offsetParent);
		this.X = {
			rb: Q("[data-ribbon]")[0],
			bx: Q(".box")[0],
			mi: Q("canvas[data-mini]"),
			li: Q("[data-lit]"),
			so: Q("[data-lit],[data-solid]"),
		};
		const live = new Set(Q("[data-live]"));
		for (const e of this.L.keys()) if (!live.has(e)) this.L.delete(e);
		for (const e of live) {
			let s = this.L.get(e);
			const n = [...e.querySelectorAll("[data-l]")];
			if (!s) {
				s = { l: [], born: 0, ph: Math.random() * 4 };
				this.L.set(e, s);
			}
			s.l = n.map((el, i) => {
				const o =
					s.l[i] && s.l[i].el === el
						? s.l[i]
						: { el, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, px: -9999, py: -9999 };
				o.ox = el.offsetLeft + el.offsetWidth / 2;
				o.oy = el.offsetTop + el.offsetHeight / 2;
				o.h = el.offsetHeight;
				return o;
			});
		}
	}
	letters(T, still, sp, q) {
		const H = innerHeight,
			moved = this.steps > 0;
		const p = this.p,
			P = [
				[255, 197, 107],
				[255, 141, 80],
				[131, 200, 255],
			];
		for (const [e, s] of this.L) {
			const R = this.rect(e);
			if (R.bottom < -60 || R.top > H + 60) {
				continue;
			}
			if (still) {
				if (!s.flat) for (const o of s.l) o.el.style.cssText = "";
				s.flat = 1;
				s.born = -9;
				for (const o of s.l) {
					o.px = -9999;
					o.tone = o.al = undefined;
				}
				continue;
			}
			s.flat = 0;
			const at = this.pageOf(e),
				own = at > 0 ? this.pages[at] : null,
				w = this.pages[at + 1],
				old = at >= 0 && w?.dir > 0;
			if (own && !s.born && (own.x - (own.way > 0 ? R.left : R.right)) * own.way < 0) {
				for (const o of s.l) o.el.style.opacity = o.al = 0;
				continue;
			}
			if (!s.born) {
				s.born = T;
				for (const o of s.l) {
					o.x = gauss() * 70;
					o.y = -50 - Math.random() * 130;
					o.r = gauss() * 0.9;
				}
			}
			if (moved) {
				const base = (e.dataset.base || "241,246,250").split(",").map(Number),
					quiet = e.dataset.quiet === "1",
					n = s.l.length,
					band = ((T * 0.2 + s.ph) % 1.9) * n - 0.2 * n,
					W = Math.max(2, n * 0.1);
				s.l.forEach((o, i) => {
					const X = R.left + o.ox,
						Y = R.top + o.oy;
					o.px = X + o.x;
					o.py = Y + o.y;
					const dx = X - p.x,
						dy = Y - p.y,
						d = Math.hypot(dx, dy) + 0.01,
						rad = o.h * 1.25,
						near = p.on && d < rad ? 1 - d / rad : 0;
					const gy =
							Math.sin(T * 1.7 + i * 0.5 + s.ph) * o.h * (quiet ? 0.006 : 0.015) -
							near * o.h * 0.17,
						gx = ((near * dx) / d) * o.h * 0.09;
					if (old && o.gone !== w && (w.x - X) * w.way > -50) {
						o.gone = w;
						o.vx += w.way * (9 + Math.random() * 9);
						o.vy += gauss() * 9;
						o.vr += w.way * Math.random() * 0.12;
					}
					if (near && sp > 1) {
						o.vx += p.vx * near * 0.05 * this.beat;
						o.vy += p.vy * near * 0.05 * this.beat;
						o.vr += p.vx * near * 0.0011 * this.beat;
					}
					for (let k = 0; k < this.steps; k++) {
						o.vx = (o.vx + (gx - o.x) * 0.055) * 0.84;
						o.vy = (o.vy + (gy - o.y) * 0.055) * 0.84;
						o.vr = (o.vr - o.r * 0.05) * 0.86;
						o.x += o.vx;
						o.y += o.vy;
						o.r += o.vr;
					}
					o.big = 1 + near * 0.16;
					const b = quiet ? 0 : Math.exp(-Math.pow((i - band) / W, 2)),
						// A new colour means painting the letter again, so only when the eye could see the difference.
						g = Math.round(Math.min(1, b * 0.95 + near) * 40) / 40,
						c = P[(i + Math.floor((T * 0.2 + s.ph) / 1.9)) % 3],
						hot = e.dataset.base && !quiet ? [255, 255, 255] : c,
						al = Math.max(0, Math.min(1, (T - s.born - i * 0.028) * 5)),
						tone = "rgb(" + base.map((v, j) => Math.round(v + (hot[j] - v) * g)).join(",") + ")";
					if (tone !== o.tone) o.el.style.color = o.tone = tone;
					if (al !== o.al) o.el.style.opacity = o.al = al;
				});
			}
			for (const o of s.l)
				o.el.style.transform =
					"translate(" +
					(o.x - o.vx * q).toFixed(2) +
					"px," +
					(o.y - o.vy * q).toFixed(2) +
					"px) rotate(" +
					(o.r - o.vr * q).toFixed(4) +
					"rad) scale(" +
					(o.big || 1).toFixed(3) +
					")";
		}
	}
	impact(verdict) {
		const s = this.sw[0];
		this.sync();
		if (this.off || this.tall) return this.sound.verdict(verdict);
		if (s) this.blast(s.cx || innerWidth * 0.75, s.cy || 300, 30, null, false);
		this.sound.verdict(verdict);
		const h = this.root.querySelector("[data-slam]");
		if (h && h.animate)
			h.animate(
				[
					{ transform: "scale(1.35)", opacity: 0, offset: 0 },
					{ transform: "scale(0.97)", opacity: 1, offset: 0.42 },
					{ transform: "translate(5px,-3px)", offset: 0.55 },
					{ transform: "translate(-4px,2px)", offset: 0.7 },
					{ transform: "translate(2px,-1px)", offset: 0.85 },
					{ transform: "none", offset: 1 },
				],
				{ duration: 520, easing: "cubic-bezier(.2,.9,.3,1)" },
			);
	}
	mini(e, m, T) {
		const r = e.clientWidth,
			h = e.clientHeight,
			D = Math.min(2, devicePixelRatio || 1);
		if (!r) return;
		const d = e.dataset,
			key = d.kind + d.seed + d.rgb + r + "x" + h;
		if (e.mk === key && !m) return;
		e.mk = m ? "" : key;
		if (e.width !== r * D || e.height !== h * D) {
			e.width = r * D;
			e.height = h * D;
		}
		const g = e.getContext("2d"),
			n = Number(d.n) || 700,
			o = shape(d.kind, d.seed, n),
			R = Math.min(h / 2, r / 1.46) * 0.96,
			z = Math.max(1, R / 52),
			low = d.kind === "floor" ? h * 0.36 : 0;
		g.setTransform(D, 0, 0, D, 0, 0);
		g.clearRect(0, 0, r, h);
		g.fillStyle = "rgb(" + d.rgb + ")";
		for (let c = 0; c < 3; c++) {
			g.globalAlpha = 0.55 + c * 0.2;
			for (let i = c; i < n; i += 3) {
				const u = o[i * 3],
					v = o[i * 3 + 1],
					q = Math.hypot(u, v) + 0.05,
					w = (m * 0.05 * Math.sin(T * 7 - q * 9)) / q;
				g.fillRect(r / 2 + (u + u * w) * R - z / 2, h / 2 + low + (v + v * w) * R - z / 2, z, z);
			}
		}
	}
	light(T) {
		const p = this.p,
			calm = this.off,
			K = calm ? 1 : 1 - 0.78 ** this.beat,
			G = calm ? 1 : 1 - 0.86 ** this.beat,
			I = 1 - 0.95 ** this.beat,
			keys = document.activeElement?.matches(".lit:focus-visible") && document.activeElement;
		for (const el of this.X.li) {
			const r = this.rect(el);
			if (!r.width || r.bottom < -40 || r.top > innerHeight + 40) continue;
			const d = Math.hypot(
					Math.max(r.left - p.x, 0, p.x - r.right),
					Math.max(r.top - p.y, 0, p.y - r.bottom),
				),
				close = p.on ? Math.max(0, 1 - d / 80) : 0,
				key = el === keys && close < 0.05,
				near = key ? 1 : close,
				idle = !calm && !key && el.classList.contains("go") && near < 0.05,
				want = idle ? 0.6 : near,
				x = key
					? r.width / 2
					: idle
						? r.width * (0.5 + 0.6 * Math.sin(T * 0.8 + r.top * 0.004))
						: p.x - r.left,
				y = key || idle ? r.height * 0.5 : p.y - r.top;
			if (el.lg === undefined) {
				el.lg = 0;
				el.lm = 0;
				el.lx = x;
				el.ly = y;
			}
			if (el.lg < 0.03 && want) {
				el.lx = x;
				el.ly = y;
			}
			if (want) {
				el.lx += (x - el.lx) * (idle ? I : K);
				el.ly += (y - el.ly) * (idle ? I : K);
			}
			el.lg += (want - el.lg) * G;
			if (el.lg < 0.004 && !want) el.lg = 0;
			el.lm += (near - el.lm) * G;
			if (el.lm < 0.004 && !near) el.lm = 0;
			const k =
				el.lx.toFixed(1) + "|" + el.ly.toFixed(1) + "|" + el.lg.toFixed(3) + "|" + el.lm.toFixed(3);
			if (k === el.lk) continue;
			el.lk = k;
			this.shine(el);
		}
		for (const e of this.X.mi) {
			const b = e.closest(".lit");
			this.mini(e, b && !calm ? b.lm || 0 : 0, T);
		}
		if (this.glow) {
			this.glow.style.opacity = p.on ? 1 : 0;
			if (p.on)
				this.glow.style.transform = "translate(" + (p.x - 300) + "px," + (p.y - 300) + "px)";
		}
	}
	// The light on a button is painted once. After that the graphics card only slides it along and fades it.
	shine(el) {
		const l = (el.shine ??= {
				soft: el.querySelectorAll(":scope > .hi, :scope > .sand"),
				ring: el.querySelectorAll(":scope > .er, :scope > .eg"),
				go: el.querySelectorAll(
					":scope > .hi > b, :scope > .sand > b, :scope > .er > b, :scope > .eg > b > u",
				),
				dots: el.querySelector(":scope > .sand u"),
			}),
			{ lx: x, ly: y } = el,
			at = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`,
			tile = (v) => ((((-1.1 * v) % 170) - 170) % 170).toFixed(1);
		for (const [list, a] of [
			[l.soft, el.lg],
			[l.ring, el.lm],
		])
			for (const e of list) {
				const on = a > 0;
				if (e.lit !== on) e.style.display = (e.lit = on) ? "block" : "none";
				if (on) e.style.opacity = a.toFixed(3);
			}
		for (const e of l.go) e.style.transform = at;
		// The grit stays on the button while the light passes over it.
		if (l.dots) l.dots.style.transform = `translate(${tile(x)}px,${tile(y)}px)`;
	}
	sync() {
		const tall = innerHeight > 2200;
		if (tall !== this.tall) {
			this.tall = tall;
			this.sw = [];
			if (!tall) this.fall = 1;
		}
		const all = [...this.root.querySelectorAll("[data-stage]")].filter(
			(e) => e.offsetParent && !e.closest(".leave"),
		);
		this.gather();
		this.stages = all;
		if (tall) this.sw = all.map((el) => this.sw.find((s) => s.el === el) || this.make(11000, el));
		else if (!this.sw.length) this.sw = [this.make(innerWidth < 600 ? 8500 : 16500, null)];
		this.wake();
	}
	make(n, el) {
		const s = { n, el, sig: "", a: 0, rgb: [255, 186, 104], goal: [255, 186, 104], cx: 0, cy: 0 };
		for (const k of ["x", "y", "vx", "vy", "tx", "ty", "z", "ox", "oy", "lag"])
			s[k] = new Float32Array(n);
		for (let i = 0; i < n; i++) {
			s.lag[i] = 0.55 + Math.random() * 0.42;
			s.x[i] = -99;
		}
		s.fresh = 1;
		return s;
	}
	aim(s) {
		let el = s.el,
			W = innerWidth,
			H = innerHeight;
		if (!this.tall) {
			let best = 0.2;
			el = null;
			for (const e of this.stages) {
				if (!e.isConnected) continue;
				const r = this.rect(e),
					v = (Math.min(H, r.bottom) - Math.max(0, r.top)) / Math.min(H, r.height || 1);
				if (v > best) {
					best = v;
					el = e;
				}
			}
		}
		if (!el) {
			const sig = "edge" + W + "x" + H;
			if (s.sig !== sig) {
				s.sig = sig;
				if (s.now) s.fly = performance.now();
				s.now = null;
				s.ga = 0.24;
				for (let i = 0; i < s.n; i++) {
					s.tx[i] =
						(Math.random() < 0.5 ? -1 : 1) * (W / 2 + 6 - Math.abs(gauss()) * (W < 700 ? 7 : 30));
					s.ty[i] = (Math.random() - 0.5) * H * 1.05;
					s.z[i] = gauss() * 20;
				}
			}
			s.gx = W / 2;
			s.gy = H / 2;
			s.goal = [150, 176, 196];
			return;
		}
		const r = this.rect(el),
			d = { ...el.dataset };
		if (d.cycle === "1" && !this.tall && !this.off) {
			const q = CYCLE[Math.floor((performance.now() - this.t0) / 4600) % CYCLE.length];
			[d.kind, d.seed, d.rgb] = q;
		}
		const scan = d.scan === "1";
		s.show = Number(d.show);
		const sig =
			d.kind +
			"|" +
			d.seed +
			"|" +
			(scan ? "scan" : d.show) +
			"|" +
			Math.round(r.width) +
			"|" +
			Math.round(r.height);
		s.gx = r.left + r.width / 2;
		s.gy = r.top + r.height / 2;
		s.goal = d.rgb.split(",").map(Number);
		s.ga = 1;
		if (s.sig === sig && s.now === el) return;
		// The old shape stays for the few frames it takes to work out a new one.
		const fall = d.kind === "fall",
			o = shape(
				fall ? "neat" : d.kind,
				d.seed,
				s.n,
				s.fresh || this.off || this.tall ? Infinity : performance.now() + 3,
			);
		if (!o) return;
		if (s.now !== el) {
			s.jump = 1;
			const far = !s.now && !s.fresh && !this.tall && s.sig;
			if (far) {
				s.a = 0;
				for (let i = 0; i < s.n; i++) {
					s.x[i] = s.gx + gauss() * r.width * 0.42;
					s.y[i] = s.gy + gauss() * r.height * 0.36;
					s.vx[i] = s.vy[i] = 0;
				}
			} else if (!s.fresh) s.fly = performance.now();
		}
		s.sig = sig;
		s.now = el;
		s.wave = d.kind;
		s.scan = scan;
		const id = d.kind + d.seed,
			again = s.id === id;
		s.id = id;
		if (!again && !this.tall && !this.off && !s.fresh)
			for (let i = 0; i < s.n; i++) {
				const f = 5 + Math.random() * 9,
					a = Math.atan2(s.ty[i], s.tx[i]) + 1.6;
				s.vx[i] += Math.cos(a) * f;
				s.vy[i] += Math.sin(a) * f;
			}
		const bx = (fall || d.kind === "floor") && this.X.bx,
			base = bx ? this.rect(bx).top - 1 - s.gy : r.height / 2;
		const heap = fall && shape("floor", "heap", s.n),
			text = d.kind === "text" || fall,
			R = text ? r.width / 2 : Math.min(r.height / 2, r.width / 1.46) * 0.97,
			show = Number(d.show);
		let k = 1;
		if (text) {
			let m = 0;
			for (let i = 1; i < o.length; i += 3) m += Math.abs(o[i]);
			m = (m / o.length) * 3 * 2.15;
			k = Math.min(1, (r.height * (fall ? 0.4 : 0.49)) / (m * R || 1));
		}
		s.R = R;
		s.fb = base;
		if (fall || scan) for (const q of ["hx", "hy"]) s[q] = s[q] || new Float32Array(s.n);
		if (scan && !again) s.pr = this.off ? s.show : Math.max(0, s.show - 0.06);
		for (let i = 0; i < s.n; i++) {
			const u = o[i * 3],
				v = o[i * 3 + 1];
			if (d.kind === "floor") {
				s.tx[i] = (u * r.width) / 2;
				s.ty[i] = base + v * r.height * 0.5;
				s.z[i] = 0;
			} else if (fall && i % 10 > 7) {
				s.tx[i] = heap[i * 3] * r.width * 0.62;
				s.ty[i] = base + heap[i * 3 + 1] * Math.min(150, r.height * 0.4);
				s.z[i] = 0;
			} else if (scan) {
				const far = i % 4 === 0;
				s.hx[i] = u * R;
				s.hy[i] = v * R;
				s.z[i] = o[i * 3 + 2] * R;
				s.ox[i] = 0;
				s.lx = s.lx || new Float32Array(s.n);
				s.ly = s.ly || new Float32Array(s.n);
				s.lx[i] = far ? Math.random() * W - s.gx : u * R * 1.12 + gauss() * R * 0.2;
				s.ly[i] = gauss() * (far ? 2.5 : 7);
			} else if (text || (v + 1) / 2 <= show) {
				s.tx[i] = u * R * k;
				s.ty[i] = v * R * k - (fall ? r.height * 0.07 : 0);
				s.z[i] = o[i * 3 + 2] * R * (text ? 0.6 : 1);
				if (fall) {
					s.hx[i] = s.tx[i];
					s.hy[i] = s.ty[i];
				}
			} else {
				s.tx[i] = gauss() * r.width * 0.55;
				s.ty[i] = gauss() * r.height * 0.5;
				s.z[i] = gauss() * R * 0.5;
			}
		}
	}
	frame(now) {
		this.seen = new Map();
		this.edge();
		const W = innerWidth,
			H = innerHeight,
			sharp = this.tall ? 1 : Math.min(this.top, devicePixelRatio || 1),
			D = this.soft ? Soft.scale(W, H, sharp) : sharp,
			c = this.cv,
			p = this.p,
			still = this.off || this.tall,
			q = still ? 0 : 1 - this.acc / STEP,
			sp = Math.min(60, Math.hypot(p.vx, p.vy)),
			T = (now - this.t0) / 1000;
		if (c.width !== Math.round(W * D) || c.height !== Math.round(H * D)) {
			c.width = Math.round(W * D);
			c.height = Math.round(H * D);
		}
		// Between two steps nothing is worked out again: the graphics card moves what it already has.
		const fresh = still || this.steps > 0 || !this.k;
		if (fresh) this.step(now, W, H, T, sp, still);
		this.rip = this.rip.filter((r) => now - r.t < 1500);
		this.letters(T, still, sp, q);
		this.light(T);
		if (this.gl) this.paint(W, H, D, q, now, fresh);
		else if (fresh) this.paintSoft(W, H, D, now);
	}
	// One step of the world: moves every grain and lists it for the graphics card.
	step(now, W, H, T, sp, still) {
		const p = this.p,
			steps = this.steps,
			total =
				this.sw.reduce((a, s) => a + s.n, 0) +
				60000 +
				this.puffs.length +
				this.prints.length * 1500;
		if (!this.buf || this.buf.length < total * SIZE) {
			this.buf = new Float32Array(total * SIZE);
			this.ink = new Uint32Array(this.buf.buffer);
		}
		const B = this.buf,
			INK = this.ink;
		let k = 0;
		const put = (x, y, vx, vy, s, r, g, b, a) => {
			B[k] = x;
			B[k + 1] = y;
			B[k + 2] = vx;
			B[k + 3] = vy;
			B[k + 4] = s;
			INK[k + 5] =
				((a < 1 ? a * 255 : 255) << 24) |
				((b < 1 ? b * 255 : 255) << 16) |
				((g < 1 ? g * 255 : 255) << 8) |
				(r < 1 ? r * 255 : 255);
			k += SIZE;
		};
		const RAD = 170,
			R2 = RAD * RAD,
			gx = p.on ? (p.x / W - 0.5) * 0.42 : Math.sin(T * 0.6) * 0.1,
			gy = p.on ? (p.y / H - 0.5) * 0.34 : Math.cos(T * 0.5) * 0.08,
			ease = 1 - 0.95 ** (steps || 1),
			wasX = this.tx,
			wasY = this.ty;
		this.tx += (gx - this.tx) * ease;
		this.ty += (gy - this.ty) * ease;
		const X = still ? 0 : this.tx,
			Y = still ? 0 : this.ty,
			DX = (this.dtx = still ? 0 : (this.tx - wasX) / (steps || 1)),
			DY = (this.dty = still ? 0 : (this.ty - wasY) / (steps || 1)),
			held = p.hold ? Math.min(1, (now - p.hold) / 700) : 0,
			px = p.x,
			py = p.y,
			pvx = p.vx,
			pvy = p.vy;
		for (const s of this.sw) {
			this.aim(s);
			const { x, y, vx, vy, tx, ty, z, lag, ox, oy } = s,
				edge8 = this.pages.at(-1),
				wx8 = edge8 ? edge8.x : -1e6,
				way8 = edge8 ? Math.sign(edge8.vx) : 0,
				n = Math.round(
					s.n *
						(this.tall ? 1 : this.q) *
						(s.now && s.R ? Math.max(0.3, Math.min(1, s.R / 170)) : 1),
				);
			let dy0 = s.gy - s.cy,
				dx0 = s.gx - s.cx;
			if (s.jump) {
				dy0 = dx0 = 0;
				s.jump = 0;
			}
			s.cx = s.gx;
			s.cy = s.gy;
			if (s.fresh || still) {
				for (let i = 0; i < s.n; i++) {
					const f = s.fresh && !still;
					x[i] = s.cx + tx[i] + (f ? gauss() * W * 0.3 : 0);
					y[i] = s.cy + ty[i] - (f ? H * (0.35 + Math.random() * 0.9) : 0);
					vx[i] = 0;
					vy[i] = 0;
				}
				s.fresh = 0;
				if (still) s.a = 1;
			}
			if (s.scan && s.now) {
				const go = still ? 1 : 1 - Math.pow(0.8, steps || 1);
				s.pr += (s.show - s.pr) * go;
				const front = -s.R + 2 * s.R * s.pr;
				for (let i = 0; i < s.n; i++) {
					if (s.hy[i] <= front && s.pr > 0.004) {
						tx[i] = s.hx[i];
						ty[i] = s.hy[i];
					} else {
						tx[i] = s.lx[i];
						ty[i] = front + s.ly[i];
					}
					if (still) {
						x[i] = s.cx + tx[i];
						y[i] = s.cy + ty[i];
					}
				}
				s.front = front;
			}
			if (s.wave === "fall" && s.now && !still)
				for (let i = 6; i < s.n; i += 10)
					for (let e = i; e < i + 2 && e < s.n; e++) {
						const c = (T * (0.16 + lag[e] * 0.12) + lag[e] * 37) % 1,
							f = Math.max(0, (c - 0.35) / 0.65);
						if (c < 0.012) {
							x[e] = s.cx + s.hx[e];
							y[e] = s.cy + s.hy[e];
							vx[e] = vy[e] = 0;
						}
						tx[e] = s.hx[e] + Math.sin(c * 9 + e) * 9 * f;
						ty[e] = s.hy[e] + (s.fb - s.hy[e]) * f * f;
					}
			s.a += (s.ga - s.a) * (1 - Math.pow(0.965, steps || 1));
			for (let j = 0; j < 3; j++)
				s.rgb[j] += (s.goal[j] - s.rgb[j]) * (still ? 1 : 1 - 0.93 ** (steps || 1));
			if (!still && (dx0 || dy0))
				for (let i = 0; i < s.n; i++) {
					x[i] += dx0 * lag[i];
					y[i] += dy0 * lag[i];
				}
			const cx = s.cx,
				cy = s.cy,
				wave = s.scan ? 0 : s.wave === "fall" ? 2 : s.wave === "text" ? 1 : s.now ? 3 : 4;
			if (!still && steps)
				for (let i = 0; i < n; i++) {
					let wx = 0,
						wy = 0;
					if (wave === 1) wy = SIN[(((T * 2.4 + tx[i] * 0.018) * 162.97) | 0) & 1023] * 7;
					else if (wave === 2) {
						if (i % 10 <= 5) wy = SIN[(((T * 1.6 + tx[i] * 0.012) * 162.97) | 0) & 1023] * 3;
					} else if (wave === 3) {
						const q = Math.sqrt(tx[i] * tx[i] + ty[i] * ty[i]) + 1,
							w = (SIN[(((T * 2.6 - q * 0.042) * 162.97) | 0) & 1023] * 4.5) / q;
						wx = tx[i] * w;
						wy = ty[i] * w;
					} else if (wave === 4)
						wx = SIN[(((T * 1.1 + ty[i] * 0.012 + lag[i] * 5) * 162.97) | 0) & 1023] * 14 * lag[i];
					ox[i] = wx;
					oy[i] = wy;
				}
			const K = s.scan || s.wave === "fall" ? 0.024 : 0.009;
			if (!still)
				for (let st = 0; st < steps; st++)
					for (let i = 0; i < n; i++) {
						const xi = x[i],
							yi = y[i],
							dx = xi - px,
							dy = yi - py,
							d2 = dx * dx + dy * dy;
						let ax = (cx + tx[i] + ox[i] - xi) * K,
							ay = (cy + ty[i] + oy[i] - yi) * K;
						if (held && d2 < 230400) {
							const d = Math.sqrt(d2) + 8,
								f = held * (1 - d / 500) * 1.5;
							ax = ax * 0.25 - (dx / d) * f - (dy / d) * f * 0.9;
							ay = ay * 0.25 - (dy / d) * f + (dx / d) * f * 0.9;
						} else if (sp > 0.4 && d2 < R2) {
							const d = Math.sqrt(d2) + 0.01,
								f = 1 - d / RAD,
								q = f * f * (0.6 + 0.8 * (((i * 37) % 100) / 100));
							ax += (dx / d) * q * sp * 0.2 + pvx * q * 0.2;
							ay += (dy / d) * q * sp * 0.2 + pvy * q * 0.2;
						}
						if (way8 && Math.abs(xi - wx8) < 80) {
							ax += way8 * 1.5;
							ay += (((i * 31) % 17) / 17 - 0.5) * 1.5;
						}
						const ux = (vx[i] + ax) * 0.915,
							uy = (vy[i] + ay) * 0.915;
						vx[i] = ux;
						vy[i] = uy;
						x[i] = xi + ux;
						y[i] = yi + uy;
					}
			const fe = s.fly ? (now - s.fly) / 1000 : 9,
				fa =
					still || fe > 1.2
						? 1
						: fe < 0.16
							? 1 - fe * 5.4
							: Math.min(1, 0.14 + Math.max(0, fe - 0.4) * 1.1);
			const r = s.rgb[0] / 255,
				g = s.rgb[1] / 255,
				b = s.rgb[2] / 255,
				w = Math.max(1, Math.min(1.5, (s.R || 0) / 340)) / Math.sqrt(this.tall ? 1 : this.q),
				beam = still || !s.now || s.scan ? 1e9 : (((T * 0.34) % 1.7) - 0.35) * 760 - 380,
				scan = s.scan,
				line = s.front,
				full = s.a * fa;
			for (let i = 0; i < n; i++) {
				const e = i % 5,
					zi = z[i],
					bm = Math.abs(ty[i] + tx[i] * 0.25 - beam),
					v = Math.min(
						1,
						(Math.abs(vx[i]) + Math.abs(vy[i])) * 0.05 +
							(bm < 34 ? (1 - bm / 34) * 1.1 : 0) +
							(scan && Math.abs(ty[i] - line) < 9 ? 0.9 : 0),
					);
				put(
					x[i] + zi * X,
					y[i] + zi * Y,
					vx[i] + zi * DX,
					vy[i] + zi * DY,
					(0.95 + e * 0.16) * w,
					r + (1 - r) * v * 0.6,
					g + (1 - g) * v * 0.6,
					b + (1 - b) * v * 0.6,
					(0.3 + e * 0.15) * full,
				);
			}
		}
		if (!still) {
			const col = [
					[0.45, 0.62, 0.76],
					[1, 0.62, 0.32],
					[0.42, 0.72, 1],
				],
				m = Math.round(this.wind.length * this.q);
			this.fr = (this.fr || 0) + 1;
			for (let j = 0; j < m; j++) {
				const o = this.wind[j],
					h = o.h;
				if ((j + this.fr) % 4 === 0 || o.cx === undefined) {
					const a =
						(noise(o.x * 0.0021 + T * 0.02, o.y * 0.0021) * 2.4 +
							noise(o.x * 0.006, o.y * 0.006 + T * 0.03) * 0.7) *
						6.283;
					o.cx = Math.cos(a) * 1.5 + 0.5;
					o.cy = Math.sin(a) * 1.5;
				}
				for (let k = 0; k < steps; k++) {
					let ux = o.cx,
						uy = o.cy;
					const dx = o.x - px,
						dy = o.y - py,
						d = Math.hypot(dx, dy);
					if (d < 190 && this.cl > 0.02) {
						const f = (1 - d / 190) * this.cl;
						ux += (dx / d) * 4.2 * f;
						uy += (dy / d) * 4.2 * f;
					}
					o.x += ux;
					o.y += uy;
					h.copyWithin(2, 0, 20);
					h[0] = o.x;
					h[1] = o.y;
					o.n = Math.min(22, o.n + 2);
					o.l--;
				}
				if (o.l < 0 || o.x < -30 || o.x > W + 30 || o.y < -30 || o.y > H + 30) {
					o.x = Math.random() * W;
					o.y = Math.random() * H;
					o.n = 0;
					o.l = 120 + Math.random() * 220;
				}
				const c = col[o.c],
					fade =
						Math.min(1, o.l / 40) *
						(this.cl > 0.02
							? Math.min(1, Math.max(0, Math.hypot(h[0] - px, h[1] - py) - 46) / 40 + 1 - this.cl)
							: 1);
				for (let i = 0; i < o.n; i += 2) {
					const last = i + 2 >= o.n,
						sx = last ? 0 : h[i] - h[i + 2],
						sy = last ? 0 : h[i + 1] - h[i + 3],
						n = last ? 1 : Math.max(1, Math.min(5, Math.ceil(Math.hypot(sx, sy) / 1.5))),
						end = i + 4 >= o.n,
						bx = end ? 0 : h[i + 2] - h[i + 4],
						by = end ? 0 : h[i + 3] - h[i + 5],
						a = (0.34 * fade) / Math.sqrt(n);
					for (let e = 0; e < n; e++) {
						const f = e / n,
							j2 = i + f * 2;
						put(
							h[i] - sx * f,
							h[i + 1] - sy * f,
							sx + (bx - sx) * f,
							sy + (by - sy) * f,
							1.15 - j2 * 0.022,
							c[0],
							c[1],
							c[2],
							(1 - j2 / 22) * a,
						);
					}
				}
			}
			const s = this.sw[0];
			if (s) {
				const box = s.now && s.now.isConnected ? this.rect(s.now) : null,
					want = box
						? [
								box.left + box.width / 2,
								box.top + box.height / 2,
								Math.min(box.width * 0.56, box.height * 0.62),
								s.now.dataset.kind === "floor" ? 0 : 1,
							]
						: [W / 2, H / 2, W * 0.7, 0],
					near = 1 - 0.92 ** steps;
				if (!this.hc) {
					this.hc = [...want];
					this.ho = [0, 0];
				}
				if (this.hn !== s.now) {
					this.hn = s.now;
					this.ho = [this.hc[0] - want[0], this.hc[1] - want[1]];
				}
				this.ho = this.ho.map((v) => v * (1 - near));
				this.hc = [
					want[0] + this.ho[0],
					want[1] + this.ho[1],
					this.hc[2] + (want[2] - this.hc[2]) * near,
					this.hc[3] + (want[3] - this.hc[3]) * near,
				];
				const [hx, hy, hr, ha] = this.hc,
					tl = -0.32 + this.tx * 0.5,
					ct = Math.cos(tl),
					st = Math.sin(tl),
					flat = 0.24 + this.ty * 0.3;
				if (ha > 0.03)
					for (let i = 0; i < this.halo.length * this.q; i++) {
						const o = this.halo[i],
							turn = 0.0062 * o.s;
						o.a += turn * steps;
						const ca = Math.cos(o.a),
							sa = Math.sin(o.a),
							R = hr * o.r,
							X0 = ca * R,
							Y0 = sa * R * flat,
							VX = -sa * R * turn,
							VY = ca * R * flat * turn,
							front = sa * 0.5 + 0.5;
						put(
							hx + X0 * ct - Y0 * st,
							hy + X0 * st + Y0 * ct + o.h * hr,
							VX * ct - VY * st,
							VX * st + VY * ct,
							0.8 + front * 0.9,
							s.rgb[0] / 255,
							s.rgb[1] / 255,
							s.rgb[2] / 255,
							(0.12 + front * 0.6) * ha,
						);
					}
			}
		}
		// The bed is drawn between what lies under it and what floats above it.
		this.under = k / SIZE;
		if (this.X.rb) this.band.draw(this.X.rb, this, T, still, put);
		for (const w of this.pages.slice(1)) {
			// The trail follows the movement, also when it turns around.
			const back = 230 * Math.sin(w.f * Math.PI) * w.way * w.v * 640;
			this.brushed.forEach((o, i) =>
				put(
					w.x + w.torn[i] - back * o.d,
					o.y * H + Math.sin(o.c * 40 + T * 5) * o.d * 16,
					w.vx,
					0,
					o.s,
					1,
					0.72 + o.c * 0.2,
					0.42 + o.c * 0.36,
					Math.min(1, (1 - o.d) * (0.5 + o.c * 0.7)),
				),
			);
		}
		for (const m of this.motes) {
			let ux = 0,
				uy = 0;
			if (!still)
				for (let i = 0; i < steps; i++) {
					ux = m.x * W + m.dx;
					uy = m.y * H + m.dy;
					m.a += 0.004;
					m.x += Math.cos(m.a) * 0.00012;
					m.y += 0.00009 + Math.sin(m.a * 1.3) * 0.00008;
					const dx = m.x * W + m.dx - px,
						dy = m.y * H + m.dy - py,
						d = Math.hypot(dx, dy) + 0.01;
					if (d < 170 && sp > 0.4) {
						const f = Math.pow(1 - d / 170, 2);
						m.vx += (dx / d) * f * sp * 0.13 + pvx * f * 0.07;
						m.vy += (dy / d) * f * sp * 0.13 + pvy * f * 0.07;
					}
					m.vx = (m.vx - m.dx * 0.002) * 0.95;
					m.vy = (m.vy - m.dy * 0.002) * 0.95;
					m.dx += m.vx;
					m.dy += m.vy;
					ux = m.x * W + m.dx - ux;
					uy = m.y * H + m.dy - uy;
					if (m.y > 1.02) m.y = -0.02;
					if (m.x > 1.02) m.x = -0.02;
					if (m.x < -0.02) m.x = 1.02;
				}
			put(m.x * W + m.dx, m.y * H + m.dy, ux, uy, m.s, 0.75, 0.83, 0.89, 0.4);
		}
		this.puffs = this.puffs.filter((q) => {
			for (let i = 0; i < steps; i++) {
				q.l -= 0.022;
				q.vx *= 0.94;
				q.vy *= 0.94;
				q.x += q.vx;
				q.y += q.vy;
			}
			if (q.l <= 0) return false;
			put(q.x, q.y, q.vx, q.vy, -q.s, 1, 0.8, 0.5, q.l * 0.8);
			return true;
		});
		this.prints = this.prints.filter((q) => {
			q.age += steps / 60;
			if (q.age > 1.9) return false;
			const { o } = q,
				R = 47,
				ca = Math.cos(q.a),
				sa = Math.sin(q.a);
			for (let i = 0; i < o.length; i += 6) {
				const a = q.age - o[i + 3];
				if (a <= 0) continue;
				// The finger lands, spreads a little, and lifts. Then each grain lets go when it wants to.
				const g = Math.min(1, a / 0.11),
					big = R * (0.88 + 0.12 * (1 - (1 - g) ** 3)),
					u = (o[i] * ca - o[i + 1] * sa) * big,
					v = (o[i] * sa + o[i + 1] * ca) * big,
					free = Math.max(0, q.age - o[i + 5]),
					al = o[i + 2] * g * Math.max(0, 1 - free / 0.75);
				if (al <= 0.01) continue;
				const turn = noise(u * 0.03 + 7, v * 0.03 + q.a) * 6.283,
					way = free * free * 46,
					// How far it drifted since the last step.
					was = Math.max(0, free - 1 / 60),
					gone = free * free - was * was,
					tx = Math.cos(turn),
					ty = Math.sin(turn);
				put(
					q.x + u * (1 + free * free * 0.5) + tx * way,
					q.y + v * (1 + free * free * 0.5) + ty * way,
					gone * (u * 0.5 + tx * 46),
					gone * (v * 0.5 + ty * 46),
					-o[i + 4],
					1,
					0.74 + o[i + 2] * 0.18,
					0.42 + o[i + 2] * 0.3,
					al,
				);
			}
			return true;
		});
		this.k = k;
		this.cl = p.on && !still && (this.mouse ??= matchMedia("(hover: hover)")).matches ? 1 : 0;
	}
	// Faint ridges all over the background. Laid again only when the window changes size.
	bedding(W, H) {
		if (this.bw === W * 10000 + H) return false;
		this.bw = W * 10000 + H;
		const n = W < 700 ? 2600 : 7800,
			b = (this.bed = new Float32Array(n * 3)),
			cx = W * 0.7,
			cy = H * 0.52;
		for (let i = 0; i < n; i++) {
			let x = 0,
				y = 0;
			for (let k = 0; k < 30; k++) {
				x = Math.random() * W;
				y = Math.random() * H;
				const d =
					Math.hypot((x - cx) * (y < cy ? 1 : 0.8), (y - cy) * (y < cy ? 1 : 0.62)) +
					(noise(x * 0.004, y * 0.004) - 0.5) * 90;
				if (Math.abs(Math.sin((d * Math.PI) / 38)) > 0.8) break;
			}
			b[i * 3] = x;
			b[i * 3 + 1] = y;
			b[i * 3 + 2] = 0.1 + Math.random() * 0.16;
		}
		return true;
	}
	paint(W, H, D, q, now, fresh) {
		const g = this.gl,
			p = this.p,
			{ dyn, low } = this,
			F = g.FLOAT,
			still = this.off || this.tall,
			start = (o) => {
				g.useProgram(o.P);
				g.bindBuffer(g.ARRAY_BUFFER, o.b);
				g.uniform2f(o.u.r, W, H);
				g.uniform3f(o.u.m, p.x, p.y, p.on);
				g.uniform1f(o.u.d, D);
			},
			grains = () => {
				start(dyn);
				g.uniform1f(dyn.u.q, q);
				g.vertexAttribPointer(0, 2, F, false, SIZE * 4, 0);
				g.vertexAttribPointer(1, 2, F, false, SIZE * 4, 8);
				g.vertexAttribPointer(2, 1, F, false, SIZE * 4, 16);
				g.vertexAttribPointer(3, 4, g.UNSIGNED_BYTE, true, SIZE * 4, 20);
				for (const i of [1, 2, 3]) g.enableVertexAttribArray(i);
			};
		g.viewport(0, 0, this.cv.width, this.cv.height);
		g.clearColor(0, 0, 0, 0);
		g.clear(g.COLOR_BUFFER_BIT);
		grains();
		if (fresh) g.bufferData(g.ARRAY_BUFFER, this.buf.subarray(0, this.k), g.DYNAMIC_DRAW);
		g.drawArrays(g.POINTS, 0, this.under);
		if (!this.tall) {
			start(low);
			if (this.bedding(W, H)) g.bufferData(g.ARRAY_BUFFER, this.bed, g.STATIC_DRAW);
			for (const i of [1, 2, 3]) g.disableVertexAttribArray(i);
			g.vertexAttribPointer(0, 3, F, false, 0, 0);
			const w = (this.rings ??= new Float32Array(16));
			for (let i = 0; i < 4; i++) {
				const o = this.rip[i];
				w.set(o ? [o.x, o.y, now - o.t, o.p] : [0, 0, 0, 0], i * 4);
			}
			g.uniform4fv(low.u.w, w);
			g.uniform2f(
				low.u.o,
				still ? 0 : (this.tx - this.dtx * q) * 14,
				still ? 0 : (this.ty - this.dty * q) * 14,
			);
			g.drawArrays(g.POINTS, 0, this.bed.length / 3);
			grains();
		}
		g.drawArrays(g.POINTS, this.under, this.k / SIZE - this.under);
	}
	// Without a graphics card: the same picture, made by the processor.
	paintSoft(W, H, D, now) {
		const soft = this.soft,
			B = this.buf,
			C = this.ink,
			p = this.p,
			still = this.off || this.tall,
			under = this.under * SIZE,
			some = (from, to) => {
				for (let i = from; i < to; i += SIZE) {
					let c = C[i + 5],
						a = c >>> 24;
					const x = B[i],
						y = B[i + 1],
						s = B[i + 4];
					// The light around the pointer.
					if (s > 0 && p.on) {
						const dx = x - p.x,
							dy = y - p.y,
							d2 = dx * dx + dy * dy;
						if (d2 < 44100) {
							const e = Math.sqrt(d2) / 210,
								l = (1 - e * e * (3 - 2 * e)) * p.on,
								m = l * 0.75,
								r = c & 255,
								g = (c >> 8) & 255,
								b = (c >> 16) & 255;
							c = (r + (255 - r) * m) | ((g + (247 - g) * m) << 8) | ((b + (230 - b) * m) << 16);
							a = Math.min(255, a * (1 + l * 0.9));
						}
					}
					soft.grain(x * D, y * D, (s < 0 ? -s : s) * D, c, a + 1);
				}
			};
		soft.start(this.cv.width, this.cv.height);
		some(0, under);
		if (!this.tall) {
			this.bedding(W, H);
			const b = this.bed,
				ox = still ? 0 : this.tx * 14,
				oy = still ? 0 : this.ty * 14;
			for (let i = 0; i < b.length; i += 3) {
				let h = 0;
				for (const q of this.rip) {
					const e = Math.abs(Math.hypot(b[i] - q.x, b[i + 1] - q.y) - (now - q.t) * 0.75);
					if (e < 60) h = Math.max(h, (1 - e / 60) * (1 - (now - q.t) / 1500) * q.p);
				}
				soft.grain(
					(b[i] + ox) * D,
					(b[i + 1] + oy) * D,
					(1.05 + h * 0.9) * D,
					(127 + h * 128) | ((173 + h * 36) << 8) | ((214 - h * 76) << 16),
					Math.min(256, (b[i + 2] + h * 0.75) * 256),
				);
			}
		}
		some(under, this.k);
		soft.show();
	}
	// Works out everything the site will show, a few milliseconds at a time, so nothing has to be made later.
	async warm(tell) {
		for (const n of [1, 2]) new Image().src = `grain-${n}.svg`;
		await document.fonts.ready;
		const jobs = [],
			big = innerWidth < 600 ? 8500 : 16500,
			add = (kind, seed, n) =>
				kind === "fall"
					? jobs.push(["neat", seed, n], ["floor", "heap", n])
					: jobs.push([kind, seed, n]);
		for (const [kind, seed] of CYCLE) add(kind, seed, big);
		for (const e of this.root.querySelectorAll("[data-stage]")) {
			add(e.dataset.kind, e.dataset.seed, big);
			if (e.dataset.kind === "count")
				for (const b of e.closest(".sc").querySelectorAll("button[data-seed]"))
					add("count", b.dataset.seed, big);
		}
		for (const e of this.root.querySelectorAll("[data-word]")) add("text", e.dataset.word, big);
		for (const e of this.root.querySelectorAll("canvas[data-mini]"))
			add(e.dataset.kind, e.dataset.seed, Number(e.dataset.n) || 700);
		const all = jobs.length + 6;
		await this.ahead(jobs, tell && ((i) => tell(i / all)));
		for (let i = 0; i < 6; i++) {
			pressed(i);
			tell?.((jobs.length + i + 1) / all);
			await new Promise((done) => setTimeout(done));
		}
	}
	// Behind a page somebody is using, only spare moments are taken.
	async ahead(jobs, tell) {
		if (this.off) return;
		const rest = () =>
			new Promise((done) => {
				if (tell) setTimeout(() => done(5));
				else if (window.requestIdleCallback)
					requestIdleCallback((d) => done(Math.max(1, Math.min(5, d.timeRemaining()))), {
						timeout: 400,
					});
				else setTimeout(() => done(2), 40);
			});
		for (const [i, [kind, seed, n = innerWidth < 600 ? 8500 : 16500]] of jobs.entries()) {
			while (!shape(kind, seed, n, performance.now() + (await rest())));
			tell?.(i + 1);
		}
	}
}

export { Dust, shape };
