"use client";

import { useEffect, useRef } from "react";

export function RobotBot() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const card = cardRef.current;
    if (!canvas || !card) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 280;
    const H = 320;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    const mouse = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let blink = 0;
    let time = 0;
    let clickCount = 0;
    let lastClick = 0;
    let angryUntil = 0;
    let collapseUntil = 0;
    let laughUntil = 0;
    let mouthMode: "smile" | "sad" | "wow" | "oh" = "smile";
    let mouthUntil = 0;
    let raf = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };

    const updateTarget = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      target.x = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      target.y = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    };
    const onMove = (e: MouseEvent) => updateTarget(e.clientX, e.clientY);
    const onLeave = () => {
      target.x = 0;
      target.y = 0;
    };

    function draw() {
      if (!ctx) return;
      time += 0.05;
      mouse.x += (target.x - mouse.x) * 0.1;
      mouse.y += (target.y - mouse.y) * 0.1;

      const cx = W / 2;
      const cy = H / 2 + 20;

      ctx.clearRect(0, 0, W, H);
      const now = Date.now();
      if (now < collapseUntil) {
        canvas!.style.opacity = "0";
        raf = requestAnimationFrame(draw);
        return;
      }
      canvas!.style.opacity = "1";
      const isAngry = now < angryUntil;
      const isLaughing = now < laughUntil;
      canvas!.classList.toggle("robot-canvas-angry", isAngry);

      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.1)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 90, 40 + Math.sin(time) * 5, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const floatY = Math.sin(time) * 8;

      // body
      const bodyX = cx + mouse.x * 5;
      const bodyY = cy + floatY + 30;
      const bodyGrad = ctx.createRadialGradient(bodyX - 20, bodyY - 20, 10, bodyX, bodyY, 60);
      bodyGrad.addColorStop(0, "#ffffff");
      bodyGrad.addColorStop(1, "#d1d9e6");
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(bodyX, bodyY, 50, 45, 0, 0, Math.PI * 2);
      ctx.fill();

      // logo
      const logoX = bodyX + mouse.x * 10;
      const logoY = bodyY + mouse.y * 5;
      ctx.fillStyle = "#25d366";
      ctx.beginPath();
      ctx.arc(logoX, logoY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(logoX - 3, logoY - 3, 4, 0, Math.PI * 2);
      ctx.fill();

      // head
      const headX = cx + mouse.x * 25;
      const headY = cy + floatY - 50 + mouse.y * 15;
      const headGrad = ctx.createRadialGradient(headX - 30, headY - 20, 20, headX, headY, 80);
      headGrad.addColorStop(0, "#ffffff");
      headGrad.addColorStop(1, "#cbd5e1");
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.roundRect(headX - 60, headY - 45, 120, 90, 40);
      ctx.fill();

      // face
      const faceX = headX + mouse.x * 10;
      const faceY = headY + mouse.y * 8;
      const faceHeight = 60;
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.roundRect(faceX - 45, faceY - faceHeight / 2, 90, faceHeight, 22);
      ctx.fill();

      // eyes
      if (Math.random() > 0.98) blink = 1;
      if (blink > 0) blink -= 0.2;

      const eyeY = faceY + mouse.y * 5 - 2;
      const eyeColor = isAngry ? "#ff4d4d" : "#25d366";
      ctx.fillStyle = eyeColor;
      ctx.shadowBlur = 10;
      ctx.shadowColor = eyeColor;
      if (blink <= 0.2) {
        ctx.beginPath();
        ctx.ellipse(faceX - 22 + mouse.x * 5, eyeY, 7, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(faceX + 22 + mouse.x * 5, eyeY, 7, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // mouth
      if (Date.now() > mouthUntil) mouthMode = "smile";
      ctx.strokeStyle = eyeColor;
      ctx.lineWidth = 4;
      const baseY = faceY + 14 + mouse.y * 6;
      if (mouthMode === "sad") {
        ctx.beginPath();
        ctx.moveTo(faceX - 18, baseY + 8);
        ctx.quadraticCurveTo(faceX, baseY - 2, faceX + 18, baseY + 8);
        ctx.stroke();
      } else if (mouthMode === "wow") {
        ctx.beginPath();
        ctx.arc(faceX, baseY + 4, 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (mouthMode === "oh") {
        ctx.beginPath();
        ctx.arc(faceX, baseY + 4, 4, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const smileDepth = (isLaughing ? 12 : 8) + Math.abs(mouse.y * 4);
        ctx.beginPath();
        ctx.moveTo(faceX - 18, baseY);
        ctx.quadraticCurveTo(faceX, baseY + smileDepth, faceX + 18, baseY);
        ctx.stroke();
      }

      // antennas
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(headX - 40, headY - 40);
      ctx.lineTo(headX - 55, headY - 65);
      ctx.moveTo(headX + 40, headY - 40);
      ctx.lineTo(headX + 55, headY - 65);
      ctx.stroke();

      raf = requestAnimationFrame(draw);
    }

    function emitPop(text: string, duration: number) {
      const pop = document.createElement("span");
      pop.className = "robot-pop";
      pop.textContent = text;
      card!.appendChild(pop);
      later(() => pop.remove(), duration);
    }

    function emitBubbles(count: number, tone?: "angry" | "burst") {
      const rect = card!.getBoundingClientRect();
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const radius = Math.min(rect.width, rect.height) * 0.48;
      for (let i = 0; i < count; i += 1) {
        const bubble = document.createElement("span");
        bubble.className = tone === "angry" ? "robot-bubble robot-bubble-angry" : "robot-bubble";
        if (tone === "burst") {
          const angle = (Math.PI * 2 * i) / count + Math.random() * 0.2;
          bubble.style.left = `${centerX + Math.cos(angle) * radius}px`;
          bubble.style.top = `${centerY + Math.sin(angle) * radius}px`;
        } else {
          bubble.style.left = `${40 + Math.random() * 40}%`;
          bubble.style.top = `${30 + Math.random() * 40}%`;
        }
        const size = `${8 + Math.random() * 8}px`;
        bubble.style.width = size;
        bubble.style.height = size;
        card!.appendChild(bubble);
        later(() => bubble.remove(), 900);
      }
    }

    const funTexts = ["You tickle me", "Haha", "Nice", "Okay", "Wow", "Ah"];
    const angryTexts = ["Enough!", "I'm angry", "Stop", "Sad"];
    const collapseTexts = ["Ouch!", "I'm done"];
    const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];

    const onClick = () => {
      const now = Date.now();
      if (now - lastClick > 1500) clickCount = 0;
      clickCount += 1;
      lastClick = now;

      if (clickCount >= 8) {
        angryUntil = now + 1200;
        collapseUntil = now + 1200;
        clickCount = 0;
        canvas.classList.add("robot-canvas-collapse");
        later(() => {
          canvas.classList.remove("robot-canvas-collapse", "robot-canvas-reappear");
          void canvas.offsetWidth;
          canvas.classList.add("robot-canvas-reappear");
          emitBubbles(14, "burst");
          later(() => canvas.classList.remove("robot-canvas-reappear"), 600);
        }, 1200);
        emitBubbles(18, "burst");
        mouthMode = "oh";
        mouthUntil = now + 1400;
        emitPop(pick(collapseTexts), 1400);
        return;
      }

      if (clickCount >= 5) {
        angryUntil = now + 1500;
        mouthMode = "sad";
        mouthUntil = now + 1500;
        emitBubbles(8, "angry");
        emitPop(pick(angryTexts), 1500);
      } else {
        laughUntil = now + 1200;
        mouthMode = Math.random() > 0.6 ? "wow" : "smile";
        mouthUntil = now + 1200;
        emitBubbles(4);
        emitPop(pick(funTexts), 1200);
      }

      canvas.classList.remove("robot-canvas-fun");
      void canvas.offsetWidth;
      canvas.classList.add("robot-canvas-fun");
      later(() => canvas.classList.remove("robot-canvas-fun"), 600);
    };

    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    canvas.addEventListener("click", onClick);
    draw();

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      canvas.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <div className="sidebar-robot">
      <div className="robot-card" ref={cardRef}>
        <div className="robot-glow" />
        <canvas id="robot-canvas" ref={canvasRef} />
      </div>
    </div>
  );
}
