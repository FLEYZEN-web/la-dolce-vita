import React, { useEffect, useRef } from 'react';
import { CulinaryEffectType } from '../types/menu';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface CulinaryEffectsProps {
  effect: CulinaryEffectType;
  /** Incrementing counter when user triggers "Chef Finish" interactive pour/burst */
  burstKey?: number;
  /** Amplified effect when in Macro Close-Up mode */
  macro?: boolean;
}

interface SteamParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  phase: number;
}

/**
 * Refined 60fps canvas + SVG living culinary micro-effects strictly centered on the active dish plate:
 * - Volumetric rising organic steam (Pasta, Secondi, Pizza, warm Dolci)
 * - Golden olive oil & glossy sauce pouring streams (Antipasti, Pasta, Secondi)
 * - Molten mozzarella stretching filaments (Pizza)
 * - Flowing warm dark chocolate ribbon (Dolci)
 * - Centered effervescent micro-bubbles & crystal pour shimmer (Bevande)
 */
export const CulinaryEffects: React.FC<CulinaryEffectsProps> = ({
  effect,
  burstKey = 0,
  macro = false,
}) => {
  const reducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const burstIntensityRef = useRef(0);

  useEffect(() => {
    if (burstKey > 0) {
      burstIntensityRef.current = 1.25;
    }
  }, [burstKey]);

  const hasSteam =
    effect === 'steam' ||
    effect === 'cheese-stretch' ||
    effect === 'sauce-pour' ||
    effect === 'chocolate-flow';

  useEffect(() => {
    if (reducedMotion || !hasSteam) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 440;
    canvas.width = W;
    canvas.height = H;

    const count = macro ? 28 : 18;
    const spawn = (randomAge = false): SteamParticle => {
      const maxLife = 125 + Math.random() * 105;
      return {
        x: W * (0.36 + Math.random() * 0.28),
        y: H * (0.48 + Math.random() * 0.14),
        vx: (Math.random() - 0.5) * 0.26,
        vy: -(0.38 + Math.random() * 0.48),
        radius: 26 + Math.random() * 36,
        alpha: 0.052 + Math.random() * 0.06,
        life: randomAge ? Math.random() * maxLife : 0,
        maxLife,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const particles: SteamParticle[] = Array.from({ length: count }, () => spawn(true));
    let rafId = 0;

    const render = () => {
      ctx.clearRect(0, 0, W, H);
      burstIntensityRef.current = Math.max(0, burstIntensityRef.current * 0.968);
      const boost = 1 + burstIntensityRef.current * 1.5;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          particles[i] = spawn(false);
          continue;
        }
        const t = p.life / p.maxLife;
        p.x += p.vx + Math.sin(t * 5.2 + p.phase) * 0.35;
        p.y += p.vy * (0.85 + t * 0.55);
        const r = p.radius * (0.68 + t * 1.3);

        const env = Math.sin(t * Math.PI);
        const a = p.alpha * env * boost * (effect === 'steam' ? 1.2 : 0.78);

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        grad.addColorStop(0, `rgba(248, 243, 235, ${Math.min(0.32, a).toFixed(4)})`);
        grad.addColorStop(0.5, `rgba(220, 206, 186, ${Math.min(0.16, a * 0.45).toFixed(4)})`);
        grad.addColorStop(1, 'rgba(245, 240, 232, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [effect, hasSteam, macro, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-visible rounded-full"
      aria-hidden="true"
    >
      {/* Volumetric Steam Canvas */}
      {hasSteam && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full -translate-y-4 opacity-95 mix-blend-screen"
        />
      )}

      {/* Golden Extra-Virgin Olive Oil Drizzle & Specular Sheen */}
      {effect === 'olive-oil' && (
        <svg
          key={`oil-${burstKey}`}
          viewBox="0 0 400 400"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="goldOil" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF0C2" stopOpacity="0" />
              <stop offset="40%" stopColor="#E6C170" stopOpacity="0.92" />
              <stop offset="72%" stopColor="#C8A97E" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FFF0C2" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 268 104 C 248 156, 220 174, 200 202 C 182 228, 160 242, 138 228"
            fill="none"
            stroke="url(#goldOil)"
            strokeWidth={macro ? '4' : '2.8'}
            strokeLinecap="round"
            className="animate-shimmer-flow"
          />
          <path
            d="M 154 134 C 194 148, 240 186, 234 242"
            fill="none"
            stroke="url(#goldOil)"
            strokeWidth={macro ? '2.8' : '1.9'}
            strokeLinecap="round"
            className="animate-shimmer-flow"
            style={{ animationDelay: '1.1s' }}
          />
          <circle
            cx="200"
            cy="202"
            r="6"
            fill="none"
            stroke="#E5C88B"
            strokeWidth="1.2"
            className="animate-pulse-ring"
            style={{ transformOrigin: '200px 202px' }}
          />
        </svg>
      )}

      {/* Pouring Glossy Sauce / Jus / Bisque Stream */}
      {effect === 'sauce-pour' && (
        <svg
          key={`sauce-${burstKey}`}
          viewBox="0 0 400 400"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="sauceStream" x1="80%" y1="0%" x2="35%" y2="85%">
              <stop offset="0%" stopColor="#F5DCBA" stopOpacity="0" />
              <stop offset="38%" stopColor="#D39258" stopOpacity="0.92" />
              <stop offset="72%" stopColor="#9A482A" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#F5DCBA" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 278 86 C 258 140, 228 160, 204 200 C 186 232, 222 254, 246 234"
            fill="none"
            stroke="url(#sauceStream)"
            strokeWidth={macro ? '5' : '3.4'}
            strokeLinecap="round"
            className="animate-shimmer-flow"
          />
          <circle
            cx="204"
            cy="200"
            r="9"
            fill="none"
            stroke="#D9A875"
            strokeWidth="1.2"
            className="animate-pulse-ring"
            style={{ transformOrigin: '204px 200px' }}
          />
        </svg>
      )}

      {/* Stretching Molten Mozzarella Filaments */}
      {effect === 'cheese-stretch' && (
        <svg
          key={`cheese-${burstKey}`}
          viewBox="0 0 400 400"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="moltenCheese" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFF9EC" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#F3DFB4" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#FFF9EC" stopOpacity="0.14" />
            </linearGradient>
          </defs>
          <g className="animate-cheese-stretch">
            <path
              d="M 184 206 Q 194 176 202 148 Q 208 178 216 206"
              fill="none"
              stroke="url(#moltenCheese)"
              strokeWidth={macro ? '4.8' : '3.4'}
              strokeLinecap="round"
            />
            <path
              d="M 196 212 Q 206 184 218 164 Q 214 190 226 214"
              fill="none"
              stroke="url(#moltenCheese)"
              strokeWidth={macro ? '2.8' : '2'}
              strokeLinecap="round"
            />
            <path
              d="M 172 214 Q 182 192 188 172"
              fill="none"
              stroke="url(#moltenCheese)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        </svg>
      )}

      {/* Flowing Warm 70% Modica Dark Chocolate Glaze */}
      {effect === 'chocolate-flow' && (
        <svg
          key={`choc-${burstKey}`}
          viewBox="0 0 400 400"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="darkChoc" x1="65%" y1="0%" x2="35%" y2="100%">
              <stop offset="0%" stopColor="#C8A97E" stopOpacity="0" />
              <stop offset="28%" stopColor="#774128" stopOpacity="0.95" />
              <stop offset="65%" stopColor="#3D1E11" stopOpacity="0.96" />
              <stop offset="88%" stopColor="#D6B484" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#3D1E11" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 246 92 C 230 144, 212 168, 198 202 C 188 228, 172 248, 156 262"
            fill="none"
            stroke="url(#darkChoc)"
            strokeWidth={macro ? '6.5' : '4.5'}
            strokeLinecap="round"
            className="animate-shimmer-flow"
          />
          <path
            d="M 246 92 C 230 144, 212 168, 198 202 C 188 228, 172 248, 156 262"
            fill="none"
            stroke="#ECD0A6"
            strokeOpacity="0.6"
            strokeWidth="1.3"
            strokeLinecap="round"
            className="animate-shimmer-flow"
          />
        </svg>
      )}

      {/* Centered Crystal Glass Pour & Effervescent Perlage Micro-Bubbles */}
      {effect === 'glass-fill' && (
        <svg
          key={`glass-${burstKey}`}
          viewBox="0 0 400 400"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="pourWine" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#F2CFA0" stopOpacity="0" />
              <stop offset="45%" stopColor="#E6B980" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#C86A42" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Delicate crystal pour thread centered into the glass */}
          <path
            d="M 212 96 C 206 144, 203 176, 200 220"
            fill="none"
            stroke="url(#pourWine)"
            strokeWidth={macro ? '3.5' : '2.3'}
            strokeLinecap="round"
            className="animate-shimmer-flow"
          />
          {/* Fine rising champagne/cocktail micro-bubbles strictly inside center glassware */}
          {[
            { cx: 184, cy: 238, r: 2.0, dur: '2.7s', delay: '0s' },
            { cx: 196, cy: 248, r: 1.5, dur: '3.2s', delay: '0.5s' },
            { cx: 208, cy: 242, r: 2.2, dur: '2.5s', delay: '1.1s' },
            { cx: 218, cy: 252, r: 1.4, dur: '3.6s', delay: '1.6s' },
            { cx: 190, cy: 258, r: 1.7, dur: '3.0s', delay: '2.1s' },
            { cx: 203, cy: 230, r: 1.6, dur: '2.8s', delay: '0.8s' },
          ].map((b, i) => (
            <circle
              key={i}
              cx={b.cx}
              cy={b.cy}
              r={b.r}
              fill="#F7E8CC"
              fillOpacity="0.8"
              className="animate-bubble-rise"
              style={
                {
                  '--dur': b.dur,
                  '--delay': b.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </svg>
      )}
    </div>
  );
};
