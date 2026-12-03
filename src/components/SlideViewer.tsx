"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** 16:9 SVG 슬라이드 뷰어: ←/→ 이동, F 전체화면 */
export default function SlideViewer({ slides, title }: { slides: string[]; title: string }) {
  const [i, setI] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const go = useCallback((d: number) => setI((n) => Math.min(slides.length - 1, Math.max(0, n + d))), [slides.length]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
      if (e.key.toLowerCase() === "f") el.requestFullscreen?.();
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [go]);

  const name = (s: string) => decodeURIComponent(s.split("/").pop() ?? "").replace(/\.svg$/i, "").replace(/^s\d+-/, "").replace(/-/g, " ");

  return (
    <div ref={box} tabIndex={0} aria-label={`${title} 슬라이드`} style={{ padding: "16px 4px 4px", display: "flex", flexDirection: "column", gap: 12, outline: "none", background: "var(--card)" }}>
      <div style={{ position: "relative", aspectRatio: "16 / 9", borderRadius: 16, overflow: "hidden", border: "1px solid var(--line)", background: "#fff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={slides[i]} alt={`슬라이드 ${i + 1}: ${name(slides[i])}`} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
        <button aria-label="이전 슬라이드" onClick={() => go(-1)} disabled={i === 0} style={navBtn("left", i === 0)}>‹</button>
        <button aria-label="다음 슬라이드" onClick={() => go(1)} disabled={i === slides.length - 1} style={navBtn("right", i === slides.length - 1)}>›</button>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "0 8px" }}>
        <span className="muted" style={{ fontSize: 13 }}>{name(slides[i])}</span>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }} className="muted">{i + 1} / {slides.length}</span>
          <button className="btn" style={{ padding: "8px 12px", fontSize: 12 }} onClick={() => box.current?.requestFullscreen?.()}>전체화면</button>
        </div>
      </div>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "4px 4px 8px" }}>
        {slides.map((s, n) => (
          <button key={s} onClick={() => setI(n)} aria-label={`슬라이드 ${n + 1}로 이동`} aria-current={n === i}
            style={{ flex: "0 0 96px", aspectRatio: "16 / 9", padding: 0, borderRadius: 8, overflow: "hidden", background: "#fff", border: n === i ? "2px solid var(--ink)" : "1px solid var(--line)", opacity: n === i ? 1 : 0.7 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
          </button>
        ))}
      </div>
    </div>
  );
}

function navBtn(side: "left" | "right", disabled: boolean): React.CSSProperties {
  return {
    position: "absolute", top: "50%", [side]: 10, transform: "translateY(-50%)",
    width: 40, height: 40, borderRadius: "50%", border: "1px solid var(--line)",
    background: "rgba(255,255,255,.9)", fontSize: 22, lineHeight: 1, opacity: disabled ? 0 : 1,
  };
}
