// All sound, made on the spot: fine sand for movement, a soft thumb-piano for answers. One scale, one room. Off until asked for.
const SCALE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99, 880]; // D major without the two notes that can clash
const CHORDS = {
	"Probably not AI": [[293.66, 369.99, 440, 587.33, 739.99], 0.085],
	"Can't tell": [[293.66, 392, 440], 0.16],
	"Probably AI": [[293.66, 349.23, 440, 523.25], 0.1],
	"Made with AI": [[146.83, 293.66, 440, 587.33, 880], 0.055],
};

export class Sound {
	start() {
		if (!this.c) this.build();
		if (!this.c) return;
		clearTimeout(this.rest);
		this.on = true;
		this.c.resume();
		this.out.gain.setTargetAtTime(0.9, this.c.currentTime, 0.03);
		[1, 3, 5].forEach((n, i) => this.pluck(SCALE[n], 0.05 + i * 0.09, 0.1, 0));
	}
	stop() {
		this.on = false;
		if (!this.c) return;
		this.out.gain.setTargetAtTime(0, this.c.currentTime, 0.04);
		this.rest = setTimeout(() => this.c.suspend(), 300);
	}
	build() {
		const A = window.AudioContext || window.webkitAudioContext;
		if (!A) return;
		const c = (this.c = new A());
		this.out = c.createGain();
		this.out.gain.value = 0;
		// Evens out many sounds at once, so nothing can jump out.
		const even = c.createDynamicsCompressor();
		even.threshold.value = -16;
		even.ratio.value = 5;
		even.attack.value = 0.004;
		even.release.value = 0.16;
		this.out.connect(even).connect(c.destination);
		// A small wooden room.
		const room = c.createConvolver();
		room.buffer = this.fill(1.1, (d, rate) => {
			let low = 0;
			for (let i = 0; i < d.length; i++) {
				const t = i / rate;
				low += (Math.random() * 2 - 1 - low) * (0.6 * Math.exp(-t * 3) + 0.08);
				d[i] = low * Math.exp(-t * 6.5) * Math.min(1, t * 120);
			}
		});
		this.room = c.createGain();
		this.room.gain.value = 0.5;
		this.room.connect(room).connect(this.out);
		// Sand is thousands of tiny clicks, not hiss.
		this.sand = this.fill(3, (d, rate) => {
			for (let g = 0; g < 7500; g++) {
				const at = Math.floor(Math.random() * d.length),
					len = rate * (0.0004 + Math.random() * 0.0022),
					loud = 0.12 + Math.random() ** 5 * 0.88,
					tone = 0.25 + Math.random() * 0.7;
				let v = 0;
				for (let i = 0; i < len * 4; i++) {
					v += (Math.random() * 2 - 1 - v) * tone;
					d[(at + i) % d.length] += v * loud * Math.exp(-i / len);
				}
			}
		});
		const s = c.createBufferSource();
		s.buffer = this.sand;
		s.loop = true;
		this.band = c.createBiquadFilter();
		this.band.type = "bandpass";
		this.band.Q.value = 0.55;
		this.band.frequency.value = 2200;
		this.flow = c.createGain();
		this.flow.gain.value = 0;
		this.side = c.createStereoPanner();
		s.connect(this.band).connect(this.flow).connect(this.side).connect(this.out);
		s.start();
		// Silent while the visitor is somewhere else: another tab, another window, another screen.
		const quiet = () => {
			const away = document.hidden || !document.hasFocus();
			this.out.gain.cancelScheduledValues(c.currentTime);
			this.out.gain.setTargetAtTime(this.on && !away ? 0.9 : 0, c.currentTime, 0.03);
		};
		for (const e of ["blur", "focus"]) addEventListener(e, quiet);
		document.addEventListener("visibilitychange", quiet);
	}
	fill(seconds, draw) {
		const { sampleRate: rate } = this.c,
			b = this.c.createBuffer(2, Math.round(rate * seconds), rate);
		for (let k = 0; k < 2; k++) draw(b.getChannelData(k), rate);
		return b;
	}
	at(x) {
		return Math.max(-0.7, Math.min(0.7, (x / innerWidth) * 1.4 - 0.7)) || 0;
	}
	// Sand moved by the pointer, or poured while a site is being checked.
	brush(speed, x) {
		if (!this.on) return;
		const t = this.c.currentTime,
			g = this.flow.gain,
			rest = this.pouring ? 0.1 : 0;
		g.cancelScheduledValues(t);
		g.setTargetAtTime(Math.max(rest, Math.min(0.42, speed * 0.013)), t, 0.05);
		// Every stroke plans its own end. The page may stop drawing at any moment; the sound must not hang.
		g.setTargetAtTime(rest, t + 0.09, 0.07);
		this.band.frequency.setTargetAtTime(1500 + Math.min(46, speed) * 45, t, 0.09);
		if (x !== undefined) this.side.pan.setTargetAtTime(this.at(x), t, 0.06);
	}
	pour(on) {
		this.pouring = on;
		this.brush(0);
	}
	grains(from, len, vol, low, high, pan0, pan1) {
		const c = this.c,
			t = c.currentTime + from,
			s = c.createBufferSource(),
			f = c.createBiquadFilter(),
			g = c.createGain(),
			p = c.createStereoPanner();
		s.buffer = this.sand;
		f.type = "bandpass";
		f.Q.value = 0.7;
		f.frequency.setValueAtTime(low, t);
		f.frequency.exponentialRampToValueAtTime(high, t + len * 0.45);
		f.frequency.exponentialRampToValueAtTime(low * 0.8, t + len);
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.2, len * 0.35));
		g.gain.exponentialRampToValueAtTime(0.0001, t + len);
		p.pan.setValueAtTime(pan0, t);
		p.pan.linearRampToValueAtTime(pan1, t + len);
		s.connect(f).connect(g).connect(p);
		p.connect(this.out);
		p.connect(this.room);
		s.start(t, Math.random() * 2, len + 0.05);
	}
	// A metal tongue on a wooden box: a clear note, a short bright ping on top, a soft thumb underneath.
	pluck(f, from, vol, pan) {
		const c = this.c,
			t = c.currentTime + from,
			p = c.createStereoPanner();
		p.pan.value = pan;
		p.connect(this.out);
		p.connect(this.room);
		for (const [k, v, len] of [
			[1, 1, 0.75],
			[2.01, 0.16, 0.32],
			[5.42, 0.07, 0.07],
		]) {
			const o = c.createOscillator(),
				g = c.createGain();
			o.frequency.value = f * k * (1 + (Math.random() - 0.5) * 0.003);
			g.gain.setValueAtTime(0, t);
			g.gain.linearRampToValueAtTime(vol * v, t + 0.004);
			g.gain.setTargetAtTime(0, t + 0.004, len / 4.5);
			o.connect(g).connect(p);
			o.start(t);
			o.stop(t + len * 1.4);
		}
	}
	thump(f, len, vol, pan) {
		const c = this.c,
			t = c.currentTime,
			o = c.createOscillator(),
			g = c.createGain(),
			p = c.createStereoPanner();
		o.frequency.setValueAtTime(f * 1.9, t);
		o.frequency.exponentialRampToValueAtTime(f, t + 0.035);
		g.gain.setValueAtTime(0, t);
		g.gain.linearRampToValueAtTime(vol, t + 0.005);
		g.gain.setTargetAtTime(0, t + 0.012, len / 4);
		p.pan.value = pan;
		o.connect(g).connect(p).connect(this.out);
		o.start(t);
		o.stop(t + len * 1.6);
	}
	// Pointing at something: a barely-there note that climbs from left to right.
	hover(x) {
		const now = performance.now();
		if (!this.on || now - (this.last || 0) < 70) return;
		this.last = now;
		this.pluck(
			SCALE[Math.min(8, Math.max(0, Math.floor((x / innerWidth) * 9)))],
			0,
			0.028,
			this.at(x),
		);
	}
	press(power, x, button) {
		if (!this.on) return;
		const p = this.at(x);
		this.thump(button ? 118 : 84, 0.16, 0.16 + Math.min(0.2, power * 0.007), p);
		this.grains(0, 0.2 + power * 0.012, 0.3 + power * 0.012, 900, 2600, p, p);
		if (button) this.pluck(SCALE[5], 0.02, 0.07, p);
	}
	// A new page: sand drawn across in the direction it moves, and a step up or down the scale.
	turn(way, to) {
		if (!this.on) return;
		this.grains(0, 0.62, 0.62, 650, 3000, -0.7 * way, 0.7 * way);
		this.pluck(SCALE[to], 0.2, 0.06, 0.2 * way);
		this.pluck(SCALE[Math.max(0, Math.min(8, to + 2 * way))], 0.3, 0.075, 0.4 * way);
	}
	verdict(name) {
		if (!this.on) return;
		const [notes, gap] = CHORDS[name];
		this.thump(56, 0.6, 0.42, 0);
		this.grains(0, 0.7, 0.45, 500, 1900, -0.2, 0.2);
		notes.forEach((f, i) => this.pluck(f, 0.07 + i * gap, 0.12, (i / notes.length - 0.4) * 0.8));
	}
	fail() {
		if (!this.on) return;
		this.pluck(SCALE[3], 0.02, 0.1, -0.1);
		this.pluck(SCALE[1], 0.17, 0.1, 0.1);
		this.grains(0.1, 1.1, 0.4, 2400, 1200, 0, 0);
	}
}
