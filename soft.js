// Draws the dust without a graphics card: the same round, glowing grains, mixed straight into the picture.
const PAD = 8;
const INK = 0xff211507 | 0; // the page colour, #071521

export class Soft {
	constructor(canvas) {
		this.g = canvas.getContext("2d", { alpha: false });
		this.w = this.h = 0;
	}
	// How sharp we can afford to be: about 2.4 million dots, whatever the screen.
	static scale(W, H, D) {
		return Math.max(0.5, Math.min(D, Math.sqrt(2.4e6 / (W * H))));
	}
	start(w, h) {
		if (this.w !== w || this.h !== h) {
			this.w = w;
			this.h = h;
			this.row = w + PAD * 2;
			this.image = new ImageData(this.row, h + PAD * 2);
			this.dots = new Uint32Array(this.image.data.buffer);
			this.shapes = [];
		}
		this.dots.fill(INK);
	}
	// The same formula the graphics card uses, worked out once for each size and quarter-dot position.
	shape(key) {
		const z = (key >> 4) / 8,
			cx = ((key & 3) + 0.5) / 4,
			cy = (((key >> 2) & 3) + 0.5) / 4,
			R = Math.ceil(z + 1),
			at = [];
		for (let y = -R; y <= R; y++)
			for (let x = -R; x <= R; x++) {
				const d = Math.hypot(x - cx, y - cy);
				if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) > z + 1) continue;
				const e = Math.max(0, Math.min(1, d - z * 0.5 + 0.4)),
					a = 1 - e * e * (3 - 2 * e) + Math.exp((-d * d) / (z * z + 0.6)) * 0.3,
					v = Math.round(Math.min(1, a) * 256);
				if (v > 7) at.push(y * this.row + x, v);
			}
		return (this.shapes[key] = Int32Array.from(at));
	}
	// x, y and size in dots, colour as 0xBBGGRR, strength from 0 to 256.
	grain(x, y, size, c, a) {
		const fx = x - 0.5 + PAD,
			fy = y - 0.5 + PAD,
			ix = fx | 0,
			iy = fy | 0;
		if (!(fx > PAD && fy > PAD && ix < this.w + PAD && iy < this.h + PAD)) return;
		const key =
				((size < 6.5 ? size * 8 + 0.5 : 52) << 4) | (((fy - iy) * 4) << 2) | ((fx - ix) * 4),
			at = this.shapes[key] || this.shape(key),
			dots = this.dots,
			o = iy * this.row + ix,
			rb = c & 0xff00ff,
			gr = c & 0xff00;
		for (let i = 0; i < at.length; i += 2) {
			const j = o + at[i],
				v = (at[i + 1] * a) >> 8,
				d = dots[j],
				drb = d & 0xff00ff,
				dgr = d & 0xff00;
			dots[j] =
				0xff000000 |
				((drb + (Math.imul(rb - drb, v) >> 8)) & 0xff00ff) |
				((dgr + (((gr - dgr) * v) >> 8)) & 0xff00);
		}
	}
	show() {
		this.g.putImageData(this.image, -PAD, -PAD);
	}
}
