// Keep the sparks in viewport coordinates so they linger as the image moves.
export function previewParticles(gallery: HTMLElement) {
  const sparks = gallery.querySelectorAll<HTMLElement>('.particles i');
  let next = 0;
  let distance = 0;

  function spark(x: number, y: number, dx: number, dy: number) {
    const dot = sparks[next];
    next = (next + 1) % sparks.length;
    dot.getAnimations().forEach(animation => animation.cancel());
    const size = .5 + Math.random() * .7;
    dot.animate([
      { transform: `translate(${x}px, ${y}px) scale(.2)`, opacity: 0 },
      { transform: `translate(${x + dx * .25}px, ${y + dy * .25}px) scale(${size})`, opacity: .95, offset: .2 },
      { transform: `translate(${x + dx}px, ${y + dy - 12}px) scale(.1)`, opacity: 0 },
    ], { duration: 440 + Math.random() * 320, easing: 'ease-out' });
  }

  return {
    reveal(x: number, y: number, width: number, height: number) {
      distance = 0;
      for (let i = 0; i < 12; i++) {
        const angle = (i + Math.random()) * Math.PI / 6;
        const u = Math.cos(angle), v = Math.sin(angle);
        const edge = .5 / Math.max(Math.abs(u), Math.abs(v));
        const drift = 13 + Math.random() * 22;
        spark(x + width * (.5 + u * edge), y + height * (.5 + v * edge), u * drift, v * drift);
      }
    },
    move(x: number, y: number, width: number, height: number, dx: number, dy: number) {
      distance += Math.hypot(dx, dy);
      if (distance < 16) return;
      distance %= 16;
      const along = .08 + Math.random() * .84;
      const drift = 8 + Math.random() * 15;
      if (Math.abs(dx) > Math.abs(dy)) {
        spark(x + (dx > 0 ? 0 : width), y + height * along, -Math.sign(dx) * drift, 0);
      } else {
        spark(x + width * along, y + (dy > 0 ? 0 : height), 0, -Math.sign(dy) * drift);
      }
    },
  };
}
