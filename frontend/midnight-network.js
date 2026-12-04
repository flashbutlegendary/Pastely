// Midnight Data Flow — Isolated Canvas Background Component for Pastely
(function () {
  let activeRaf = null;
  let activeCleanup = null;

  window.initMidnightNetwork = function initMidnightNetwork() {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }

    const canvas = document.getElementById('living-network-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let particles = [];
    let pulses = [];
    let streams = [];
    let paused = document.hidden;

    function getParticleCount(w, h) {
      const area = w * h;
      const base = Math.floor(area / 28000);
      const isLowPower = (navigator.hardwareConcurrency || 4) <= 2 || w < 640;
      return Math.max(18, Math.min(isLowPower ? 28 : 55, base));
    }

    function createParticles() {
      const count = getParticleCount(width, height);
      particles = Array.from({ length: count }, () => {
        const foreground = Math.random() > 0.65;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * (foreground ? 0.28 : 0.14),
          vy: (Math.random() - 0.5) * (foreground ? 0.28 : 0.14),
          r: foreground ? 1.8 + Math.random() * 1.1 : 1.0 + Math.random() * 0.8,
          alpha: foreground ? 0.38 + Math.random() * 0.22 : 0.14 + Math.random() * 0.14,
          fg: foreground
        };
      });
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles();
    }

    function maybeSpawnPulse() {
      if (pulses.length >= 4 || particles.length < 2 || Math.random() > 0.03) return;
      const a = Math.floor(Math.random() * particles.length);
      const b = Math.floor(Math.random() * particles.length);
      if (a === b) return;
      const dx = particles[a].x - particles[b].x;
      const dy = particles[a].y - particles[b].y;
      if (dx * dx + dy * dy < 160 * 160) {
        pulses.push({ a, b, t: 0, speed: 0.015 + Math.random() * 0.01 });
      }
    }

    function maybeSpawnStream() {
      if (streams.length >= 2 || Math.random() > 0.008) return;
      streams.push({
        x: -40,
        y: height * (0.15 + Math.random() * 0.7),
        speed: 1.4 + Math.random() * 0.8,
        len: 28 + Math.random() * 24,
        alpha: 0.25 + Math.random() * 0.15
      });
    }

    function draw(now) {
      if (!document.getElementById('living-network-canvas')) {
        if (activeCleanup) activeCleanup();
        return;
      }

      if (paused) {
        activeRaf = requestAnimationFrame(draw);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      const isLight = document.body.classList.contains('light');
      const maxDist = width < 640 ? 115 : 150;
      const maxDistSq = maxDist * maxDist;

      // Ambient slow atmospheric blue illumination
      const wave = 0.5 + 0.5 * Math.sin((now || 0) / 3000);
      const grad = ctx.createRadialGradient(
        width * (0.48 + 0.04 * Math.cos((now || 0) / 5000)),
        height * 0.45,
        20,
        width * 0.5,
        height * 0.45,
        Math.max(width, height) * 0.6
      );
      grad.addColorStop(0, `rgba(48, 58, 53, ${(isLight ? 0.04 : 0.12) + wave * 0.04})`);
      grad.addColorStop(1, 'rgba(16, 19, 22, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Update & draw particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(59, 130, 246, ${isLight ? p.alpha * 0.7 : p.alpha})`;
        ctx.fill();
      }

      // Fine connecting lines between nearby particles
      ctx.lineWidth = 0.8;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxDistSq) {
            const alpha = (1 - dSq / maxDistSq) * (isLight ? 0.12 : 0.16);
            ctx.strokeStyle = `rgba(59, 130, 246, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      if (!reducedMotion) {
        maybeSpawnPulse();
        for (let i = pulses.length - 1; i >= 0; i--) {
          const pl = pulses[i];
          pl.t += pl.speed;
          if (pl.t >= 1) {
            pulses.splice(i, 1);
            continue;
          }
          const pa = particles[pl.a];
          const pb = particles[pl.b];
          const px = pa.x + (pb.x - pa.x) * pl.t;
          const py = pa.y + (pb.y - pa.y) * pl.t;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(96, 165, 250, 0.85)';
          ctx.fill();
        }

        maybeSpawnStream();
        for (let i = streams.length - 1; i >= 0; i--) {
          const s = streams[i];
          s.x += s.speed;
          if (s.x - s.len > width) {
            streams.splice(i, 1);
            continue;
          }
          const sg = ctx.createLinearGradient(s.x - s.len, s.y, s.x, s.y);
          sg.addColorStop(0, 'rgba(59, 130, 246, 0)');
          sg.addColorStop(1, `rgba(96, 165, 250, ${s.alpha})`);
          ctx.strokeStyle = sg;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(s.x - s.len, s.y);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }

        activeRaf = requestAnimationFrame(draw);
      }
    }

    function onVisibilityChange() {
      paused = document.hidden;
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    draw(0);

    activeCleanup = () => {
      if (activeRaf) cancelAnimationFrame(activeRaf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  };
})();
