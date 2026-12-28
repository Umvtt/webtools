// The only part that talks to the scanner. The scanner decides everything; this page only shows its answer.
const ENGINE = "https://webtools-engine.umvtt.workers.dev";
const SITE_KEY = "0x4AAAAAAHF08nMyFaQh2PKw"; // public by design: it only works on our own address

const stored = (() => {
	try {
		return JSON.parse(sessionStorage.getItem("pass")) ?? {};
	} catch {
		return {};
	}
})();
let pass = stored.until > Date.now() + 60_000 ? stored.pass : "";
export const hasPass = () => pass !== "";
export const sharedLink = (id) => `${ENGINE}/r/${id}`;

async function call(path, body) {
	try {
		const res = await fetch(ENGINE + path, {
			signal: AbortSignal.timeout(45_000),
			credentials: "omit",
			...(body && {
				method: "POST",
				headers: { "content-type": "application/json", "x-pass": pass },
				body: JSON.stringify(body),
			}),
		});
		const answer = await res.json();
		if (answer.error === "no_pass") pass = "";
		return answer;
	} catch {
		// A refusal by Cloudflare itself can't be read from here. If anything answers at all, the visitor's connection is fine.
		return fetch(`${ENGINE}/health`, {
			mode: "no-cors",
			credentials: "omit",
			signal: AbortSignal.timeout(8000),
		}).then(
			() => ({ error: "busy" }),
			() => ({ error: "offline" }),
		);
	}
}

let script;
const turnstile = () =>
	(script ??= new Promise((done, fail) => {
		const s = document.createElement("script");
		s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
		s.onload = () => (window.turnstile ? done(window.turnstile) : fail());
		s.onerror = fail;
		document.head.append(s);
	}).catch(() => {
		script = undefined;
		throw new Error("blocked");
	}));

/** Cloudflare's bot check. Most people see nothing; the rest get one box to press. */
export async function enter(slot, asks) {
	if (pass) return true;
	let widget, api;
	try {
		api = await turnstile();
		const token = await new Promise((done, fail) => {
			let patience = setTimeout(fail, 25_000);
			widget = api.render(slot, {
				sitekey: SITE_KEY,
				action: "enter",
				theme: "dark",
				appearance: "interaction-only",
				callback: done,
				"error-callback": () => (fail(), true),
				"timeout-callback": fail,
				"unsupported-callback": fail,
				"before-interactive-callback": () => {
					clearTimeout(patience);
					patience = setTimeout(fail, 120_000);
					asks();
				},
			});
		});
		const answer = await call("/enter", { token });
		pass = answer.pass ?? "";
		if (pass) {
			try {
				sessionStorage.setItem("pass", JSON.stringify({ pass, until: Number(pass.split(".")[0]) }));
			} catch {}
		}
	} catch {
		pass = "";
	}
	if (widget !== undefined) api.remove(widget);
	slot.replaceChildren();
	return pass !== "";
}

export const scan = (url) => call("/scan", { url });
export const read = (id) => call(`/answer/${id}`);
export const send = (note) => call("/note", note);
