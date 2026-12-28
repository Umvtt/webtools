import { enter, hasPass, read, scan, send, sharedLink } from "./api.js?v=8";
import { Dust, shape } from "./dust.js?v=8";

const $ = (id) => document.getElementById(id);
const all = (q, from = document) => [...from.querySelectorAll(q)];
const app = $("app");
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const el = (tag, text = "", set = {}) => {
	const e = document.createElement(tag);
	e.textContent = text;
	Object.assign(e.dataset, set);
	return e;
};
// Private windows can refuse storage. The page works the same without it.
const keep = {
	get(k) {
		try {
			return localStorage.getItem(k);
		} catch {
			return null;
		}
	},
	set(k, v) {
		try {
			localStorage.setItem(k, v);
		} catch {}
	},
};

// ---- words made of single letters, so they can move. Screen readers get the whole word.
function letters(at, text) {
	const line = el("span", "", { live: "" });
	line.setAttribute("aria-hidden", "true");
	text.split(" ").forEach((word, i) => {
		if (i) line.append(" ");
		const w = el("span");
		w.className = "w";
		w.append(...[...word].map((c) => el("span", c, { l: "" })));
		line.append(w);
	});
	at.setAttribute("aria-label", text);
	at.replaceChildren(line);
	return line;
}
for (const h of all("[data-live-text]")) letters(h, h.dataset.liveText);
for (const b of all("[data-lab]")) {
	const s = el("span");
	s.setAttribute("aria-hidden", "true");
	s.append(...[...b.dataset.lab].map((c) => el("span", c, { b: "" })));
	b.setAttribute("aria-label", b.dataset.say ?? b.dataset.lab);
	b.append(s);
}

// ---- the layers of light in every button and panel
for (const b of all("[data-lit]")) {
	const layer = (name, inside) => {
		const e = el("i");
		e.className = name;
		e.setAttribute("aria-hidden", "true");
		e.append(inside);
		return e;
	};
	const grit = el("b");
	grit.append(el("u"));
	const frame = b.matches(".box,.pan");
	b.querySelector(":scope > .er").append(el("b"));
	b.querySelector(":scope > .eg > b").append(el("u"));
	if (!b.matches(".box")) b.append(layer("sand", grit));
	if (b.matches(".go")) b.prepend(layer("hi", el("b")));
	if (frame) b.prepend(layer("sp", el("b")));
}

// ---- movement: on, unless the visitor turns it off. A device that asks for less gets one question.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// Only a device that asks for less movement can start without it. The pause button counts for this visit.
const visit = {
	get: () => {
		try {
			return sessionStorage.getItem("paused");
		} catch {
			return null;
		}
	},
	set: (v) => {
		try {
			sessionStorage.setItem("paused", v);
		} catch {}
	},
};
const chosen = calm.matches ? keep.get("calm") : "full";
const dust = new Dust(
	app,
	$("dust"),
	$("glow"),
	visit.get() ? visit.get() === "yes" : chosen !== "full",
);
function move(on) {
	dust.land();
	dust.off = !on;
	dust.puffs = [];
	dust.prints = [];
	app.classList.toggle("off", !on);
	$("motion").setAttribute("aria-pressed", on);
	dust.sync();
}
move(!dust.off);
$("motion").onclick = () => {
	move(dust.off);
	visit.set(dust.off ? "yes" : "no");
};
$("sound").onclick = () => {
	const on = !dust.sound.on;
	if (on) dust.sound.start();
	else dust.sound.stop();
	$("sound").setAttribute("aria-pressed", dust.sound.on === true);
};

// ---- the ring around the pointer. It sits on top of everything and never changes.
{
	const tip = $("tip");
	const mouse = matchMedia("(hover: hover)");
	const d = Math.min(2, devicePixelRatio || 1);
	// Three rings, each painted once. They turn by themselves.
	[
		[20, 26],
		[26, 34],
		[33, 42],
	].forEach(([r, n], k) => {
		const c = el("canvas");
		c.width = c.height = 128 * d;
		const g = c.getContext("2d");
		g.setTransform(d, 0, 0, d, 64 * d, 64 * d);
		g.fillStyle = "#FFCF85";
		g.globalAlpha = 0.85 - k * 0.24;
		for (let i = 0; i < n; i++) {
			const a = (i / n) * Math.PI * 2;
			g.beginPath();
			g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.95 - k * 0.24, 0, 7);
			g.fill();
		}
		tip.append(c);
	});
	const show = (e) => {
		const on = Boolean(e) && mouse.matches && e.pointerType !== "touch" && !dust.off;
		tip.style.opacity = on ? 1 : 0;
		if (!on) return;
		tip.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
	};
	addEventListener("pointermove", show, { passive: true });
	document.documentElement.addEventListener("pointerleave", () => show(null));
}

// ---- screens
const TABS = ["home", "wrong", "privacy", "terms", "contact"];
// Short enough for a narrow browser tab. A scan never changes it, only opening another tab does.
const TITLES = { wrong: "Mistakes", privacy: "Privacy", terms: "Terms", contact: "Contact" };
let screen = "door";
let run = 0; // every new visit to a screen makes older work stop
function show(name, focus = true) {
	run++;
	const [from, to] = [screen, name];
	screen = name;
	shut(false);
	// The door opens with a burst and a verdict lands with a bang. Every other change is one page brushed over the next.
	const brush = from !== to && from !== "door" && to !== "result" && !dust.off && !dust.tall;
	if (!brush) {
		if (from !== to) dust.land();
		for (const s of all(".sc")) s.hidden = s.id !== to;
	} else {
		const way = TABS.indexOf(to) < TABS.indexOf(from) ? -1 : 1;
		dust.wipe($(from), $(to), way);
		if (TABS.includes(to)) dust.sound.turn(way, TABS.indexOf(to) + 2);
	}
	dust.sound.pour(to === "scan");
	$("bar").hidden = name === "door";
	document.title = TITLES[name] ? `Dustprint ${TITLES[name]}` : "Dustprint";
	mark();
	dust.sync();
	const h = $(name).querySelector("h1");
	if (focus && h) h.focus({ preventScroll: true });
}
// The highlight is a second, dark-on-orange copy of the tabs, seen through a window. The window's two edges are
// springs: the front one runs ahead, the back one follows, and a new click only gives them a new goal.
const pill = { el: document.querySelector(".mark"), l: 0, r: 0, vl: 0, vr: 0, to: [0, 0], at: 0 };
for (const t of all("[data-tab]")) {
	t.twin = el("span");
	t.twin.className = t.className;
	t.twin.append(...[...t.childNodes].map((n) => n.cloneNode(true)));
	pill.el.append(t.twin);
}
function mark(jump) {
	const on = all("[data-tab]").find((t) => t.dataset.tab === screen);
	for (const t of all("[data-tab]"))
		if (t === on) t.setAttribute("aria-current", "page");
		else t.removeAttribute("aria-current");
	const hidden = pill.r - pill.l < 1;
	const mid = (pill.l + pill.r) / 2;
	pill.to = on ? [on.offsetLeft, on.offsetLeft + on.offsetWidth] : [mid, mid];
	if (on && hidden) pill.l = pill.r = (pill.to[0] + pill.to[1]) / 2;
	if (jump || dust.off) {
		[pill.l, pill.r] = pill.to;
		pill.vl = pill.vr = 0;
	}
	if (!pill.at) {
		pill.at = performance.now();
		slide(pill.at);
	}
}
function slide(now) {
	const right = pill.to[0] + pill.to[1] > pill.l + pill.r;
	for (let t = Math.min(50, now - pill.at) / 1000; t > 0; t -= 1 / 240) {
		const d = Math.min(t, 1 / 240);
		for (const [k, v, to, front] of [
			["l", "vl", pill.to[0], !right],
			["r", "vr", pill.to[1], right],
		]) {
			const w = front ? 23 : 14;
			pill[v] += (w * w * (to - pill[k]) - 1.75 * w * pill[v]) * d;
			pill[k] += pill[v] * d;
		}
	}
	pill.at = now;
	const { l, r, vl, vr, to } = pill;
	const W = pill.el.offsetWidth;
	const flat = 4 + Math.min(6, Math.abs(vl + vr) * 0.0018);
	const side = (x) => `${Math.max(4, x).toFixed(2)}px`;
	pill.el.style.clipPath =
		r - l < 1
			? "inset(50%)"
			: `inset(${flat.toFixed(2)}px ${side(W - r)} ${flat.toFixed(2)}px ${side(l)} round 99px)`;
	const still = Math.abs(l - to[0]) + Math.abs(r - to[1]) < 0.2 && Math.abs(vl) + Math.abs(vr) < 4;
	if (still) {
		[pill.l, pill.r] = to;
		pill.vl = pill.vr = pill.at = 0;
	} else requestAnimationFrame(slide);
}
addEventListener("resize", () => mark(true));
document.fonts?.ready.then(() => mark(true));

const HOME = location.pathname;
const go = (to) => {
	history.pushState(null, "", to);
	route();
};
async function route(focus = true) {
	const page = location.hash.slice(1);
	const id = new URLSearchParams(location.search).get("r");
	if (TABS.includes(page) && page !== "home") return show(page, focus);
	if (!/^[\da-f]{12}$/.test(id ?? "")) return show("home", focus);
	if (answer?.id === id) return result();
	show("scan", focus);
	const mine = run;
	const stop = progress("a shared answer");
	const got = await read(id);
	if (mine !== run) return stop();
	await stop(true);
	if (mine !== run) return;
	if (got.error) return fail(got.error === "not_found" ? "gone" : got.error);
	answer = got;
	result();
}
addEventListener("popstate", () => screen !== "door" && route());
document.addEventListener("click", (e) => {
	const t = e.target.closest("[data-tab],[data-home],#logo,#another,#cancel");
	if (!t || e.ctrlKey || e.metaKey || e.shiftKey) return;
	e.preventDefault();
	const to = t.dataset.tab ?? "home";
	if (to === "home") for (const i of all(".field")) i.value = "";
	hero();
	go(to === "home" ? HOME : `${HOME}#${to}`);
});

// ---- the door: the engine warms up while a bot check runs, once per visit
let warmed = false;
async function door(must = false) {
	if (screen !== "door") show("door", false);
	const print = $("doorprint");
	const say = $("doorsay");
	const head = $("doorhead");
	const bar = $("load");
	let [engine, human, shown] = [warmed ? 1 : 0, 0, 0];
	const mine = run;
	const ask = () => {
		head.textContent = "Are you human?";
	};
	head.textContent = "Engine loading";
	say.textContent = "";
	if (engine) ask();
	const fill = setInterval(() => {
		shown += (0.04 + engine * 0.66 + human * 0.32 - shown) * 0.2;
		const p = Math.min(1, shown);
		print.dataset.show = shown.toFixed(3);
		bar.style.setProperty("--p", p.toFixed(3));
		bar.lastElementChild.textContent = Math.round(p * 100);
		bar.setAttribute("aria-valuenow", Math.round(p * 100));
		dust.wake();
	}, 40);
	const pick = (box, ...ids) =>
		new Promise((done) => {
			$(box).hidden = false;
			for (const id of ids)
				$(id).onclick = () => {
					$(box).hidden = true;
					done(id);
				};
		});
	if (calm.matches && !chosen && !must) {
		say.textContent = "Your device asks for less movement. This site is made of it.";
		const wish = await pick("doorcalm", "full", "less");
		keep.set("calm", wish);
		move(wish === "full");
		say.textContent = "";
	}
	if (dust.off) engine = 1;
	const seen = pause(dust.off || must ? 0 : 1500);
	const ready = engine
		? null
		: dust
				.warm((part) => {
					engine = part;
				})
				.then(() => {
					warmed = true;
					// Only the check is left. If that takes a while, say what we are waiting for.
					setTimeout(() => human < 1 && mine === run && ask(), 4000);
				});
	for (;;) {
		const ok = await enter($("slot"), () => {
			ask();
			say.textContent = "Please press the box.";
		});
		if (ok) break;
		ask();
		say.textContent =
			"We couldn’t check your browser. An ad blocker or a lost connection can cause that.";
		if ((await pick("doorfail", "again", "look")) === "look") break;
		say.textContent = "";
	}
	human = 1;
	await Promise.all([seen, ready]);
	say.textContent = hasPass() ? "You’re in." : "Have a look around.";
	await pause(dust.off ? 200 : 750);
	clearInterval(fill);
	if (mine === run && !dust.off) dust.blast(innerWidth / 2, innerHeight * 0.42, 26);
	return hasPass();
}

// ---- checking a site
const COLOUR = {
	"Made with AI": ["machine", "255,141,80", "#FF8D50"],
	"Probably AI": ["mixed", "255,196,120", "#FFC478"],
	"Can't tell": ["smudge", "211,222,230", "#D3DEE6"],
	"Probably not AI": ["print", "131,200,255", "#83C8FF"],
};
const nice = (text) => text.replaceAll("'", "’");
const host = (url) => new URL(url).hostname.replace(/^www\./, "");
let answer = null;

// The bar shows time passing, not real steps: it slows down towards the end and only fills when the answer is in.
function progress(name) {
	$("scansite").textContent = name;
	const print = $("scanprint");
	print.dataset.seed = name;
	// Any of these can be the answer, so have them all ready.
	dust.ahead(Object.values(COLOUR).map(([kind]) => [kind, name]));
	const from = performance.now();
	let base = 0;
	let end = 0;
	const set = () => {
		const now = performance.now();
		const p = end
			? base + (100 - base) * Math.min(1, (now - end) / 600)
			: 94 * (1 - Math.exp((from - now) / 4200));
		if (!end) base = p;
		const n = Math.round(p);
		$("pct").firstElementChild.textContent = n;
		$("pct").setAttribute("aria-valuenow", n);
		print.dataset.show = (p / 100).toFixed(3);
		dust.wake();
	};
	set();
	const timer = setInterval(set, 50);
	return async (done) => {
		if (done) {
			await pause(Math.max(0, 900 - (performance.now() - from)));
			end = performance.now();
			await pause(900);
		}
		clearInterval(timer);
	};
}

async function check(text, say) {
	const typed = text.trim();
	if (!typed) return (say.textContent = "Type a website address first.");
	const address = /^[a-z][a-z\d+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`;
	if (!URL.canParse(address) || !new URL(address).hostname.includes(".") || /\s/.test(typed))
		return (say.textContent = "That isn’t a web address.");
	say.textContent = "";
	for (let again = 0; again < 2; again++) {
		if (!hasPass() && !(await door(true))) {
			show("home");
			$("m1").textContent = "We need to know you’re not a bot before we check a site.";
			$("u1").value = typed;
			return;
		}
		show("scan");
		const mine = run;
		const stop = progress(host(address));
		const got = await scan(typed);
		if (mine !== run) return stop();
		if (got.error === "no_pass") {
			stop();
			continue;
		}
		await stop(true);
		if (mine !== run) return;
		if (got.error) return fail(got.error, typed);
		answer = got;
		history.pushState(null, "", `${HOME}?r=${got.id}`);
		return result();
	}
	fail("offline", typed);
}
for (const f of all(".ask")) {
	const say = f.querySelector(".msg");
	f.onsubmit = (e) => {
		e.preventDefault();
		check(f.elements.url.value, say);
	};
	f.elements.url.oninput = () => {
		say.textContent = "";
		hero();
	};
}
// The dust writes the address while you type it.
function hero() {
	const h = $("hero");
	const typed = $("u1")
		.value.trim()
		.toLowerCase()
		.replace(/^https?:\/\/(www\.)?/, "")
		.split(/[/?#]/)[0]
		.slice(0, 40);
	Object.assign(
		h.dataset,
		typed
			? { kind: "text", seed: typed, cycle: "0" }
			: { kind: "print", seed: "dustprint", cycle: "1" },
	);
	dust.wake();
}

const WHY = {
	blocked: "The site didn’t let us in.",
	too_slow: "The site took too long to answer.",
	unreachable: "We couldn’t reach the site.",
	not_a_page: "That address isn’t a web page.",
};
const SURE = {
	"Made with AI": { high: ["We’re very sure.", 5], medium: ["We’re fairly sure.", 4] },
	"Probably AI": {
		medium: ["Likely, but not certain.", 3],
		low: ["It leans that way, no more.", 2],
	},
	"Probably not AI": {
		high: ["We’re very sure.", 5],
		medium: ["We’re fairly sure.", 4],
		low: ["Likely, but not certain.", 2],
	},
};
function result() {
	const { verdict, sure, tool, look, runs, because, url } = answer;
	const [kind, rgb, colour] = COLOUR[verdict];
	show("result", false);
	$("site").firstElementChild.textContent = host(url);
	$("site").setAttribute("aria-label", `Copy ${host(url)}`);
	$("runs").textContent = runs ? `Runs on ${runs}` : "";
	const v = $("verdict");
	letters(v, nice(verdict)).dataset.base = rgb;
	v.style.color = colour;
	const [words, level] = SURE[verdict]?.[sure] ?? [
		WHY[because] ?? "Too little to go on, so we won’t guess.",
		0,
	];
	$("sure").textContent = words;
	all(".meter path").forEach((p, i) => {
		p.style.transitionDelay = `${i * 0.16}s`;
		p.style.stroke = i < level ? colour : "";
	});
	$("atool").textContent = {
		"Made with AI": tool ? `Yes, likely ${tool}.` : "Yes.",
		"Probably AI": tool ? `Probably ${tool}.` : "Probably.",
		"Can't tell": "We can’t tell.",
		"Probably not AI": "Probably not.",
	}[verdict];
	$("alook").textContent =
		{ Very: "Yes, quite.", Somewhat: "Somewhat.", "Not really": "Not really." }[look] ??
		"We can’t tell.";
	$("note").textContent = $("siteSay").textContent = "";
	Object.assign($("print").dataset, { kind, seed: host(url), rgb });
	dust.impact(verdict);
	v.focus({ preventScroll: true });
}

const FAIL = {
	invalid: ["That isn’t a web address", "Check the spelling and try again."],
	private: ["That address is private", "We only check public websites."],
	not_found: ["We couldn’t find that website", "Check the spelling and try again."],
	no_page: ["There’s no page there", "Check the address and try again."],
	too_many: ["That’s a lot of checks", "Wait a minute, then try again."],
	busy: ["We’re busy right now", "Try again in a minute."],
	gone: ["That answer is gone", "Check the site again to get a new one."],
	offline: ["We couldn’t reach our checker", "Check your connection and try again."],
};
function fail(why, typed = "") {
	dust.sound.fail();
	const [title, text] = FAIL[why] ?? ["Something broke on our side", "Try again in a minute."];
	show("error", false);
	const h = $("errhead");
	letters(h, title);
	$("errsay").textContent = text;
	$("u2").value = typed;
	$("fall").dataset.seed =
		typed
			.replace(/^https?:\/\//, "")
			.split(/[/?#]/)[0]
			.slice(0, 40) || "?";
	dust.sync();
	h.focus({ preventScroll: true });
}

// ---- copying and saving
async function copy(text) {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		// Older browsers only copy from a text box.
		const a = el("textarea", text);
		a.className = "off-page";
		const at = document.activeElement;
		app.append(a);
		a.select();
		const ok = document.execCommand("copy");
		a.remove();
		at?.focus({ preventScroll: true });
		return ok;
	}
}
let copied;
$("site").onclick = async () => {
	const ok = await copy(host(answer.url));
	$("site").classList.toggle("done", ok);
	$("siteSay").textContent = ok ? "Copied" : "Your browser blocked copying";
	clearTimeout(copied);
	copied = setTimeout(() => {
		$("site").classList.remove("done");
		$("siteSay").textContent = "";
	}, 2200);
};
$("link").onclick = async () => {
	$("note").textContent = (await copy(sharedLink(answer.id)))
		? "Link copied."
		: "Your browser blocked copying.";
};
export function picture(verdict, site, tool) {
	const [kind, rgb, colour] = COLOUR[verdict];
	const c = el("canvas");
	c.width = 1200;
	c.height = 630;
	const g = c.getContext("2d");
	g.fillStyle = "#071521";
	g.fillRect(0, 0, 1200, 630);
	const n = 15000;
	const o = shape(kind, site || "dustprint", n);
	for (let i = 0; i < n; i++) {
		g.fillStyle = `rgba(${rgb},${0.4 + (i % 5) * 0.13})`;
		g.fillRect(
			935 + o[i * 3] * 275,
			315 + o[i * 3 + 1] * 275,
			1.6 + (i % 3) * 0.5,
			1.6 + (i % 3) * 0.5,
		);
	}
	const write = (text, y, size, fill, weight = 700, widest = 600) => {
		g.fillStyle = fill;
		do g.font = `${weight} ${size}px Archivo, Arial, sans-serif`;
		while (g.measureText(text).width > widest && --size > 14);
		g.fillText(text, 70, y);
	};
	if (site) write(site, 118, 40, "#C6D5E0", 600);
	const words = nice(verdict).split(" ");
	const lines = [words[0], words.slice(1).join(" ")];
	lines.forEach((l, i) => write(l, 290 + i * 128, 132, colour, 750));
	if (tool) write(`Likely ${tool}`, 500, 38, "#F1F6FA", 650);
	write("Dustprint. An estimate, not proof.", 568, 28, "#A9BDCC", 550);
	return c;
}
$("save").onclick = () =>
	picture(answer.verdict, host(answer.url), answer.tool).toBlob((blob) => {
		if (!blob) return ($("note").textContent = "Your browser blocked the image.");
		const a = el("a");
		a.href = URL.createObjectURL(blob);
		a.download = `dustprint-${host(answer.url)}.png`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
		$("note").textContent = "Image saved.";
	});

// ---- "This is wrong"
const report = $("report").querySelector("form");
function open(box) {
	$("report").hidden = box !== "report";
	$("thanks").hidden = box !== "thanks";
	$("result").inert = $("bar").inert = true;
	dust.sync();
	$(box).firstElementChild.focus({ preventScroll: true });
}
function shut(back = true) {
	if ($("report").hidden && $("thanks").hidden) return;
	$("report").hidden = $("thanks").hidden = true;
	$("result").inert = $("bar").inert = false;
	dust.sync();
	if (back) $("wrongbtn").focus({ preventScroll: true });
}
$("wrongbtn").onclick = () => {
	report.reset();
	$("repsay").textContent = "";
	open("report");
};
for (const b of all("[data-shut]")) b.onclick = () => shut();
addEventListener("keydown", (e) => {
	if (e.key === "Escape") shut();
	// Tab stays inside the open box.
	if (e.key !== "Tab" || !$("result").inert) return;
	const box = $("report").hidden ? $("thanks") : $("report");
	const stops = all("button,input:checked,input:not(:checked),textarea", box).filter(
		(s) => s.type !== "radio" || s.checked || !box.querySelector(":checked"),
	);
	const edge = e.shiftKey ? stops[0] : stops.at(-1);
	if (
		document.activeElement === edge ||
		!box.contains(document.activeElement) ||
		(e.shiftKey && document.activeElement === box.firstElementChild)
	) {
		e.preventDefault();
		(e.shiftKey ? stops.at(-1) : stops[0]).focus();
	}
});
const TROUBLE = {
	too_many: "We got a lot of these just now. Try again later.",
	no_pass: "We need to check your browser again. Reload the page, then send it.",
	not_found: "That answer is no longer there.",
};
async function post(form, say, note) {
	const b = form.querySelector("[type=submit]");
	if (b.disabled) return false;
	b.disabled = true;
	say.textContent = "Sending.";
	const got = await send(note);
	b.disabled = false;
	say.textContent = got.ok ? "" : (TROUBLE[got.error] ?? "It didn’t go through. Try again.");
	return got.ok === true;
}
report.onchange = () => ($("repsay").textContent = "");
report.onsubmit = async (e) => {
	e.preventDefault();
	const kind = report.elements.why.value;
	if (!kind) return ($("repsay").textContent = "Pick one of the three first.");
	if (
		!(await post(report, $("repsay"), { kind, answer: answer.id, note: $("how").value })) ||
		$("report").hidden
	)
		return;
	const from = report.querySelector(":checked").closest(".tile").querySelector("canvas").dataset;
	const { kind: k, seed, rgb } = from;
	Object.assign($("thanks").querySelector("canvas").dataset, { kind: k, seed, rgb });
	open("thanks");
};

// ---- contact, privacy, terms, numbers
$("write").onsubmit = async (e) => {
	e.preventDefault();
	const mail = $("mail");
	const say = $("wsay");
	if (!$("msg").value.trim()) return (say.textContent = "Write a message first.");
	if (!mail.checkValidity()) return (say.textContent = "That email address looks incomplete.");
	if (!hasPass()) {
		const [text, from] = [$("msg").value, mail.value];
		const ok = await door(true);
		show("contact");
		[$("msg").value, mail.value] = [text, from];
		if (!ok) return (say.textContent = "We need to know you’re not a bot first.");
	}
	if (!(await post(e.target, say, { kind: "contact", note: $("msg").value, reply: mail.value })))
		return;
	$("write").reset();
	say.textContent = "Sent. A person will read it.";
	$("hello").dataset.seed = "Thanks";
	dust.wake();
};
for (const q of all(".q"))
	q.onclick = () => {
		for (const o of all(".q", q.closest("ul"))) o.setAttribute("aria-expanded", o === q);
		Object.assign(q.closest(".sc").querySelector("[data-stage]").dataset, {
			seed: q.dataset.word,
			rgb: q.dataset.c,
		});
		dust.wake();
	};
for (const r of all(".row")) {
	const pick = () => {
		for (const o of all(".row")) o.setAttribute("aria-pressed", o === r);
		Object.assign($("count").dataset, { seed: r.dataset.seed, rgb: r.dataset.c });
		dust.wake();
	};
	r.onclick = r.onmouseenter = r.onfocus = pick;
}
const ends = all(".ends li");
ends.forEach((li, i) => {
	const hot = (v) => {
		document.querySelector("[data-ribbon]").dataset.hot = v;
		dust.wake();
	};
	li.onmouseenter = () => hot(i);
	li.onmouseleave = () => hot("");
});

// ---- start
if (!hasPass()) await door();
await route(false);
// Someone who comes back skips the door, so the engine warms up behind the page.
if (!warmed && !dust.off) dust.warm();
if (screen === "home" && matchMedia("(hover: hover)").matches)
	$("u1").focus({ preventScroll: true });
