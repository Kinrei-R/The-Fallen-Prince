import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Flame,
  Hourglass,
  Map as MapIcon,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Sword,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { sound } from './game/audio';
import { REGION_LIST, REGIONS } from './game/openWorldData';
import { ThreeCampaignEngine } from './game/ThreeEngine';
import {
  FORM_META,
  FormId,
  HudSnapshot,
  POWER_META,
  PortraitId,
  PowerId,
  WEAPON_META,
  WeaponId,
} from './game/types';

function FormIcon({ form }: { form: FormId }) {
  if (form === 'WRAITH') return <Flame className="w-4 h-4 text-[#f97316]" />;
  if (form === 'ASCETIC') return <Shield className="w-4 h-4 text-[#a78bfa]" />;
  return <Wind className="w-4 h-4 text-[#94a3b8]" />;
}

function WeaponIcon({ weapon }: { weapon: WeaponId }) {
  if (weapon === 'WHIP_BLADE') return <Zap className="w-4 h-4 text-[#34d399]" />;
  if (weapon === 'GREATSWORD') return <Flame className="w-4 h-4 text-[#f97316]" />;
  if (weapon === 'CHRONO_DAGGERS') return <Hourglass className="w-4 h-4 text-[#38bdf8]" />;
  return <Sword className="w-4 h-4 text-[#e2e8f0]" />;
}

function SandOrb({ fill }: { fill: number }) {
  const clamped = Math.max(0, Math.min(1, fill));
  return (
    <div className="relative w-4 h-5 flex items-center justify-center">
      <svg width="16" height="20" viewBox="0 0 16 20" aria-hidden="true">
        <polygon
          points="8,1 15,10 8,19 1,10"
          fill="#18131d"
          stroke={clamped >= 1 ? '#fbbf24' : '#524534'}
          strokeWidth="1.4"
        />
        {clamped > 0 && (
          <polygon
            points="8,3 13,10 8,17 3,10"
            fill={clamped >= 1 ? '#f59e0b' : '#926118'}
            opacity={0.35 + clamped * 0.65}
          />
        )}
      </svg>
    </div>
  );
}

function SpeakerPortrait({ id }: { id: PortraitId }) {
  const frameBorder =
    id === 'vespera'
      ? 'border-[#a855f7]/80 bg-[#190f24]'
      : id === 'malakor'
      ? 'border-[#fbbf24]/85 bg-[#1e130c]'
      : id === 'wraith'
      ? 'border-[#f97316]/85 bg-[#200d09]'
      : id === 'colossus'
      ? 'border-[#f43f5e]/85 bg-[#190910]'
      : id === 'echo'
      ? 'border-[#38bdf8]/80 bg-[#0b1824]'
      : 'border-[#c69749]/80 bg-[#151019]';

  return (
    <div
      className={`relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 border-2 ${frameBorder} overflow-hidden flex items-center justify-center`}
    >
      <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden="true">
        {id === 'prince' && (
          <>
            <rect width="96" height="96" fill="#17101c" />
            <circle cx="48" cy="40" r="28" fill="#2c1d28" opacity="0.55" />
            <path
              d="M22 46 C20 20, 44 10, 72 22 C78 30, 74 44, 68 50 L62 32 L34 32 Z"
              fill="#120e14"
            />
            <path d="M24 30 L12 40 L26 42 Z" fill="#120e14" />
            <path d="M70 28 L84 36 L68 42 Z" fill="#120e14" />
            <path d="M38 62 L58 62 L64 96 L32 96 Z" fill="#9a6442" />
            <path d="M24 68 Q48 80 72 68 L78 96 L18 96 Z" fill="#8b1a20" />
            <path d="M31 36 Q31 66 48 70 Q65 66 65 36 Q63 22 48 22 Q33 22 31 36 Z" fill="#b77d54" />
            <path d="M36 36 L44 54" stroke="#6f281b" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M34 39 L44 41 M52 41 L62 39" stroke="#221512" strokeWidth="2.5" strokeLinecap="round" />
            <ellipse cx="40" cy="43" rx="3.4" ry="2.1" fill="#fbbf24" />
            <ellipse cx="56" cy="43" rx="3.4" ry="2.1" fill="#fbbf24" />
            <path d="M48 42 L46 53 L50 53" stroke="#854f30" strokeWidth="1.8" fill="none" />
            <path d="M42 59 Q48 61 54 59" stroke="#6d3a24" strokeWidth="2" fill="none" />
          </>
        )}
        {id === 'wraith' && (
          <>
            <rect width="96" height="96" fill="#1a0906" />
            <circle cx="48" cy="44" r="32" fill="#9a3412" opacity="0.35" />
            <path d="M22 42 L10 30 L26 24 L48 12 L70 24 L86 30 L74 42 Z" fill="#1f0d09" />
            <path d="M30 34 Q30 68 48 74 Q66 68 66 34 Q63 20 48 20 Q33 20 30 34 Z" fill="#3a1610" />
            <path d="M35 30 L42 56 M60 28 L55 58 M48 24 L48 48" stroke="#f97316" strokeWidth="1.8" />
            <ellipse cx="39" cy="43" rx="4" ry="2.4" fill="#ffedd5" />
            <ellipse cx="57" cy="43" rx="4" ry="2.4" fill="#ffedd5" />
            <path d="M20 72 Q48 84 76 72 L82 96 L14 96 Z" fill="#c2410c" />
          </>
        )}
        {id === 'vespera' && (
          <>
            <rect width="96" height="96" fill="#160a22" />
            <path d="M18 96 L24 28 Q48 6 72 28 L78 96 Z" fill="#3b0764" />
            <path d="M33 38 Q33 66 48 70 Q63 66 63 38 Q60 24 48 24 Q36 24 33 38 Z" fill="#9d8ea8" />
            <path d="M32 32 L48 20 L64 32" stroke="#eab308" strokeWidth="2.5" fill="none" />
            <circle cx="48" cy="24" r="3" fill="#c084fc" />
            <ellipse cx="40" cy="43" rx="3.8" ry="2.1" fill="#e879f9" />
            <ellipse cx="56" cy="43" rx="3.8" ry="2.1" fill="#e879f9" />
            <path d="M34 52 Q48 60 62 52 L60 70 L36 70 Z" fill="#2e1065" />
          </>
        )}
        {id === 'malakor' && (
          <>
            <rect width="96" height="96" fill="#1b1108" />
            <path d="M22 34 L16 14 L34 26 L48 8 L62 26 L80 14 L74 34 Z" fill="#d97706" />
            <path d="M26 70 Q48 82 70 70 L78 96 L18 96 Z" fill="#451a03" />
            <path d="M31 35 Q31 66 48 72 Q65 66 65 35 Z" fill="#78350f" />
            <path d="M33 34 L63 34 L58 58 L48 66 L38 58 Z" fill="#b45309" stroke="#fbbf24" strokeWidth="1.5" />
            <ellipse cx="41" cy="43" rx="3.6" ry="2" fill="#fef08a" />
            <ellipse cx="55" cy="43" rx="3.6" ry="2" fill="#fef08a" />
          </>
        )}
        {id === 'echo' && (
          <>
            <rect width="96" height="96" fill="#08141f" />
            <circle cx="48" cy="44" r="30" fill="#0284c7" opacity="0.22" />
            <path d="M32 34 Q32 66 48 70 Q64 66 64 34 Q60 18 48 18 Q36 18 32 34 Z" fill="#1e3a5f" stroke="#38bdf8" strokeWidth="1.5" />
            <polygon points="48,24 54,32 42,32" fill="#38bdf8" />
            <polygon points="48,40 54,32 42,32" fill="#38bdf8" />
            <ellipse cx="40" cy="45" rx="3.5" ry="2.2" fill="#7dd3fc" />
            <ellipse cx="56" cy="45" rx="3.5" ry="2.2" fill="#7dd3fc" />
            <path d="M24 74 Q48 84 72 74 L76 96 L20 96 Z" fill="#0c4a6e" />
          </>
        )}
        {id === 'colossus' && (
          <>
            <rect width="96" height="96" fill="#14070d" />
            <path d="M18 16 L32 32 L64 32 L78 16 L70 50 L48 80 L26 50 Z" fill="#1f0a14" stroke="#9f1239" strokeWidth="2" />
            <path d="M34 44 L44 46 L42 50 Z" fill="#f43f5e" />
            <path d="M62 44 L52 46 L54 50 Z" fill="#f43f5e" />
            <polygon points="48,54 54,68 48,78 42,68" fill="#fb7185" />
          </>
        )}
      </svg>
    </div>
  );
}

function projectRadar(dx: number, dz: number, camYaw: number) {
  const cosY = Math.cos(camYaw);
  const sinY = Math.sin(camYaw);
  // camRight = (cosY, -sinY), camFwd = (-sinY, -cosY)
  const rightProj = dx * cosY - dz * sinY;
  const fwdProj = -dx * sinY - dz * cosY;
  return { rightProj, fwdProj };
}

function CompassMinimap({ minimap }: { minimap: HudSnapshot['minimap'] }) {
  const size = 140;
  const cx = size / 2;
  const cy = size / 2;
  const radarRadius = 52;
  const maxWorldRange = 85;
  const scale = radarRadius / maxWorldRange;

  const { camYaw, playerYaw, blips, waypoint } = minimap;

  // Player facing arrow relative to camera up
  const pFwdX = Math.cos(playerYaw);
  const pFwdZ = -Math.sin(playerYaw);
  const pProj = projectRadar(pFwdX, pFwdZ, camYaw);
  const playerAngleDeg = (Math.atan2(pProj.rightProj, pProj.fwdProj) * 180) / Math.PI;

  // Waypoint arrow / marker
  const wpProj = projectRadar(waypoint.dx, waypoint.dz, camYaw);
  const wpDist = Math.hypot(wpProj.rightProj, wpProj.fwdProj);
  const wpClampedR = Math.min(radarRadius + 2, wpDist * scale);
  const wpX = wpDist > 0.01 ? cx + (wpProj.rightProj / wpDist) * wpClampedR : cx;
  const wpY = wpDist > 0.01 ? cy - (wpProj.fwdProj / wpDist) * wpClampedR : cy;
  const wpAngleDeg = (Math.atan2(wpProj.rightProj, wpProj.fwdProj) * 180) / Math.PI;

  const cardinals = [
    { label: 'N', dx: 0, dz: -1, color: '#fbbf24' },
    { label: 'E', dx: 1, dz: 0, color: '#a89a8c' },
    { label: 'S', dx: 0, dz: 1, color: '#a89a8c' },
    { label: 'W', dx: -1, dz: 0, color: '#a89a8c' },
  ];

  return (
    <div className="relative w-[140px] h-[140px] rounded-full bg-[#0b0910]/88 border border-[#4a3926] shadow-lg overflow-hidden">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label="Compass Minimap">
        {/* Outer compass ring & range circles */}
        <circle cx={cx} cy={cy} r={radarRadius + 4} fill="none" stroke="#31251d" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={radarRadius * 0.55} fill="none" stroke="#221c29" strokeWidth="1" strokeDasharray="3 3" />
        <line x1={cx} y1={14} x2={cx} y2={size - 14} stroke="#1d1824" strokeWidth="1" />
        <line x1={14} y1={cy} x2={size - 14} y2={cy} stroke="#1d1824" strokeWidth="1" />

        {/* Cardinals */}
        {cardinals.map((c) => {
          const p = projectRadar(c.dx, c.dz, camYaw);
          const x = cx + p.rightProj * 61;
          const y = cy - p.fwdProj * 61;
          return (
            <text
              key={c.label}
              x={x}
              y={y + 3}
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              fill={c.color}
              fontFamily="monospace"
            >
              {c.label}
            </text>
          );
        })}

        {/* World Blips */}
        {blips.map((b) => {
          const p = projectRadar(b.dx, b.dz, camYaw);
          const d = Math.hypot(p.rightProj, p.fwdProj);
          const r = Math.min(radarRadius - 2, d * scale);
          const bx = d > 0.01 ? cx + (p.rightProj / d) * r : cx;
          const by = d > 0.01 ? cy - (p.fwdProj / d) * r : cy;

          if (b.kind === 'boss') {
            return (
              <polygon
                key={b.id}
                points={`${bx},${by - 5} ${bx + 5},${by} ${bx},${by + 5} ${bx - 5},${by}`}
                fill="#f43f5e"
                stroke="#fbbf24"
                strokeWidth="1.2"
              />
            );
          }
          if (b.kind === 'enemy') {
            return <circle key={b.id} cx={bx} cy={by} r={2.6} fill="#ef4444" />;
          }
          if (b.kind === 'shrine') {
            return (
              <polygon
                key={b.id}
                points={`${bx},${by - 4} ${bx + 4},${by} ${bx},${by + 4} ${bx - 4},${by}`}
                fill={b.discovered ? '#fbbf24' : '#0f172a'}
                stroke={b.discovered ? '#fef08a' : '#38bdf8'}
                strokeWidth="1.2"
              />
            );
          }
          if (b.kind === 'altar') {
            return (
              <polygon
                key={b.id}
                points={`${bx},${by - 4} ${bx + 3.5},${by + 3} ${bx - 3.5},${by + 3}`}
                fill="#c084fc"
              />
            );
          }
          return (
            <rect
              key={b.id}
              x={bx - 2.5}
              y={by - 2.5}
              width={5}
              height={5}
              fill="#60a5fa"
            />
          );
        })}

        {/* Active Main Quest Waypoint Arrow */}
        <g transform={`translate(${wpX}, ${wpY}) rotate(${wpAngleDeg})`}>
          <polygon points="0,-6 4.5,4 0,1.8 -4.5,4" fill="#fbbf24" stroke="#451a03" strokeWidth="0.9" />
        </g>

        {/* Center Prince Directional Arrow */}
        <g transform={`translate(${cx}, ${cy}) rotate(${playerAngleDeg})`}>
          <polygon points="0,-7 4.5,5 0,2.5 -4.5,5" fill="#f8fafc" stroke="#c69749" strokeWidth="1.1" />
        </g>
      </svg>
    </div>
  );
}

const ROAD_CONNECTIONS: Array<[keyof typeof REGIONS, keyof typeof REGIONS]> = [
  ['shore', 'courtyard'],
  ['courtyard', 'catacombs'],
  ['courtyard', 'clockwork'],
  ['catacombs', 'whispers'],
  ['whispers', 'gardens'],
  ['gardens', 'throne'],
  ['courtyard', 'foundry'],
  ['foundry', 'throne'],
  ['clockwork', 'rift'],
  ['rift', 'throne'],
  ['throne', 'spire'],
];

function FastTravelMapModal({
  hud,
  onFastTravel,
  onClose,
}: {
  hud: HudSnapshot;
  onFastTravel: (shrineId: string) => void;
  onClose: () => void;
}) {
  const discoveredCount = hud.shrines.filter((s) => s.discovered).length;
  const questWorldX = hud.minimap.playerX + hud.minimap.waypoint.dx;
  const questWorldZ = hud.minimap.playerZ + hud.minimap.waypoint.dz;

  return (
    <div className="absolute inset-0 z-40 bg-[#07060a]/92 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#100d15] border border-[#5a4528] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#16111c] border-b border-[#3a2d24] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-[#fbbf24]" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#f6efe2]">
                Isle of Asura · Atlas &amp; Time Shrines
              </h2>
              <p className="text-xs text-[#a89b8d]">
                {discoveredCount} / {hud.shrines.length} Time Shrines Discovered · Objective:{' '}
                <span className="text-[#fbbf24]">{hud.questText}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 bg-[#1e1726] hover:bg-[#2a2035] border border-[#4a3a54] text-xs text-[#f3ece1] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            Close [M]
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          {/* Stylized 600x600 Map Canvas */}
          <div className="lg:col-span-7 bg-[#090d14] border-b lg:border-b-0 lg:border-r border-[#2e2436] p-3 flex items-center justify-center">
            <svg
              viewBox="-255 -235 510 495"
              className="w-full h-full max-h-[420px] lg:max-h-[520px]"
              aria-label="Map of the Isle of Asura"
            >
              {/* Sea background */}
              <rect x="-255" y="-235" width="510" height="495" fill="#09111c" />
              {/* Island landmass silhouette */}
              <ellipse cx="0" cy="14" rx="232" ry="228" fill="#17141d" stroke="#362c24" strokeWidth="2.5" />
              {/* Eastern Caldera Lava Trench */}
              <rect x="115" y="-12" width="22" height="68" rx="6" fill="#7c2d12" stroke="#f97316" strokeWidth="1.2" />
              {/* Abyssal Rift Chasm */}
              <rect x="-32" y="-36" width="64" height="16" rx="4" fill="#2a0a18" stroke="#f43f5e" strokeWidth="1.2" />

              {/* Interconnecting Roads */}
              {ROAD_CONNECTIONS.map(([aId, bId]) => {
                const a = REGIONS[aId];
                const b = REGIONS[bId];
                return (
                  <line
                    key={`${aId}-${bId}`}
                    x1={a.centerX}
                    y1={a.centerZ}
                    x2={b.centerX}
                    y2={b.centerZ}
                    stroke="#3f342c"
                    strokeWidth="3"
                    strokeDasharray="5 4"
                  />
                );
              })}

              {/* 10 Regions */}
              {REGION_LIST.map((reg) => {
                const isHere = hud.regionId === reg.id;
                return (
                  <g key={reg.id}>
                    <circle
                      cx={reg.centerX}
                      cy={reg.centerZ}
                      r={reg.radius * 0.52}
                      fill={isHere ? '#2b211a' : '#1d1824'}
                      stroke={isHere ? '#fbbf24' : reg.accentColor}
                      strokeWidth={isHere ? '2' : '1.1'}
                      opacity="0.9"
                    />
                    <text
                      x={reg.centerX}
                      y={reg.centerZ + reg.radius * 0.52 + 11}
                      textAnchor="middle"
                      fontSize="8.5"
                      fill={isHere ? '#fef08a' : '#c9beb0'}
                      fontWeight={isHere ? '700' : '500'}
                    >
                      {reg.chapter}. {reg.name.replace(/^The /, '')}
                    </text>
                  </g>
                );
              })}

              {/* Time Shrines */}
              {hud.shrines.map((sh) => (
                <g
                  key={sh.id}
                  onClick={() => sh.discovered && onFastTravel(sh.id)}
                  className={sh.discovered ? 'cursor-pointer' : ''}
                >
                  <polygon
                    points={`${sh.x},${sh.z - 6} ${sh.x + 6},${sh.z} ${sh.x},${sh.z + 6} ${sh.x - 6},${sh.z}`}
                    fill={sh.discovered ? '#fbbf24' : '#111827'}
                    stroke={sh.discovered ? '#fef08a' : '#38bdf8'}
                    strokeWidth="1.4"
                  />
                </g>
              ))}

              {/* Active Quest Beacon */}
              <circle
                cx={questWorldX}
                cy={questWorldZ}
                r="11"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="1.8"
                strokeDasharray="3 2"
              />

              {/* Prince Current Position */}
              <circle cx={hud.minimap.playerX} cy={hud.minimap.playerZ} r="5.5" fill="#f8fafc" stroke="#b92b27" strokeWidth="2" />
            </svg>
          </div>

          {/* Right Pane: Time Shrine Fast Travel List */}
          <div className="lg:col-span-5 p-4 overflow-y-auto flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs text-[#9e948a] pb-1 border-b border-[#292130]">
              <span>Time Shrines · Click to Fast Travel</span>
              <span className="font-mono-tabular text-[#fbbf24]">Heals Vitality &amp; Sand</span>
            </div>

            {hud.shrines.map((sh) => (
              <div
                key={sh.id}
                className={`p-3 border flex items-center justify-between gap-3 ${
                  sh.discovered
                    ? 'bg-[#17121e] border-[#4b3b27]'
                    : 'bg-[#110e16] border-[#261f2c] opacity-65'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <MapPin
                      className={`w-3.5 h-3.5 shrink-0 ${
                        sh.discovered ? 'text-[#fbbf24]' : 'text-[#64748b]'
                      }`}
                    />
                    <span className="text-sm font-medium text-[#f5efe4] truncate">
                      {sh.name}
                    </span>
                  </div>
                  <div className="text-xs text-[#a5998c] truncate pl-5">
                    {sh.regionName}
                  </div>
                </div>

                {sh.discovered ? (
                  <button
                    type="button"
                    onClick={() => onFastTravel(sh.id)}
                    className="px-3 py-1.5 bg-[#b92b27] hover:bg-[#cf3430] text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Fast Travel
                  </button>
                ) : (
                  <span className="text-[11px] font-mono-tabular text-[#7c7166] shrink-0">
                    Undiscovered
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThreeCampaignEngine | null>(null);
  const [muted, setMuted] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'TITLE',
    regionId: 'shore',
    regionName: REGIONS.shore.name,
    regionSubtitle: REGIONS.shore.subtitle,
    questText: 'Cross the Courtyard Gate to the Sanctuary',
    questStep: 1,
    totalQuestSteps: 6,
    hp: 100,
    maxHp: 100,
    sandOrbs: 4,
    maxSandOrbs: 6,
    activeForm: 'EXILE',
    equippedWeapon: 'SCIMITARS',
    unlockedWeapons: ['SCIMITARS'],
    powers: {
      RECALL: { cooldown: 0, maxCooldown: 4, activeRemaining: 0, sandCost: 1 },
      STASIS: { cooldown: 0, maxCooldown: 10, activeRemaining: 0, sandCost: 2 },
      SAND_STRIKE: { cooldown: 0, maxCooldown: 5, activeRemaining: 0, sandCost: 1 },
      ASTRAL_CLONE: { cooldown: 0, maxCooldown: 12, activeRemaining: 0, sandCost: 2 },
    },
    recalling: false,
    stasisActive: false,
    wraithDraining: false,
    pointerLocked: false,
    boss: null,
    chaseDistance: null,
    nearbyHint: null,
    bannerMessage: null,
    cutscene: null,
    minimap: {
      camYaw: 0,
      playerYaw: Math.PI / 2,
      playerX: 0,
      playerZ: 214,
      blips: [],
      waypoint: {
        label: 'Cross the Courtyard Gate',
        dx: 0,
        dz: -100,
        distance: 100,
      },
    },
    shrines: [],
    deathCause: '',
    enemiesSlain: 0,
    webglLost: false,
  });

  const [typedCount, setTypedCount] = useState(0);
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const typedCountRef = useRef(typedCount);
  typedCountRef.current = typedCount;

  const cutsceneKey =
    hud.phase === 'CUTSCENE' && hud.cutscene
      ? `${hud.regionId}-${hud.cutscene.lineIndex}-${hud.cutscene.line.text}`
      : '';

  useEffect(() => {
    if (hud.phase !== 'CUTSCENE' || !hud.cutscene) {
      setTypedCount(0);
      return;
    }
    const fullLen = hud.cutscene.line.text.length;
    setTypedCount(0);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 2;
      if (idx >= fullLen) {
        setTypedCount(fullLen);
        window.clearInterval(timer);
      } else {
        setTypedCount(idx);
        if (idx % 6 === 0) {
          sound.dialogueTick();
        }
      }
    }, 24);
    return () => window.clearInterval(timer);
  }, [cutsceneKey, hud.phase]);

  const handleCutsceneAdvance = () => {
    const current = hudRef.current;
    if (current.phase !== 'CUTSCENE' || !current.cutscene) return;
    const fullLen = current.cutscene.line.text.length;
    if (typedCountRef.current < fullLen) {
      setTypedCount(fullLen);
    } else {
      engineRef.current?.advanceCutscene();
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new ThreeCampaignEngine(container, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    setHud(engine.getHudSnapshot());

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (hudRef.current.phase === 'CUTSCENE') {
        if (e.code === 'Escape') {
          engine.skipCutscene();
        } else if (e.code === 'Space' || e.code === 'Enter') {
          handleCutsceneAdvance();
        }
        return;
      }
      engine.handleKeyDown(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engine.handleKeyUp(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sound.setMuted(next);
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const hasSavedProgress =
    hud.shrines.some((s) => s.discovered) || hud.unlockedWeapons.length > 1;

  return (
    <div className="relative w-screen h-screen bg-[#08070b] text-[#f3ece1] overflow-hidden select-none">
      {/* Isolated Three.js WebGL Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Recall Reverse-Time Desaturated Filter */}
      {hud.recalling && (
        <div
          className="pointer-events-none absolute inset-0 z-10 bg-slate-900/35"
          style={{ mixBlendMode: 'saturation' }}
        />
      )}

      {/* Chronos Stasis Golden Frame Tint */}
      {hud.stasisActive && (
        <div className="pointer-events-none absolute inset-0 z-10 border-4 border-[#fbbf24]/45" />
      )}

      {/* WebGL Context Lost Fallback */}
      {hud.webglLost && (
        <div className="absolute inset-0 z-50 bg-[#09080c] flex flex-col items-center justify-center p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-[#f3ece1] mb-2">
            Graphics Context Interrupted
          </h2>
          <p className="text-sm text-[#a69a8e]">Waiting for WebGL restoration...</p>
        </div>
      )}

      {/* TOP HUD BAR DURING PLAY */}
      {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
        <header className="pointer-events-none absolute top-0 inset-x-0 z-20 px-5 py-4 flex items-start justify-between gap-4">
          {/* Top-Left Region & Main Quest Tracker */}
          <div className="bg-[#0d0a12]/86 border border-[#3a2d24] px-4 py-2.5 max-w-sm">
            <div className="flex items-center gap-2 text-xs text-[#e5b454]">
              <span className="font-medium truncate">{hud.regionSubtitle}</span>
            </div>
            <div className="font-display text-sm sm:text-base font-semibold text-[#f5efe4]">
              {hud.regionName}
            </div>
            <div className="mt-1 pt-1 border-t border-[#29202e] flex items-center justify-between gap-3 text-xs">
              <span className="text-[#cfc4b4] truncate">
                Quest {hud.questStep}/{hud.totalQuestSteps}: {hud.questText}
              </span>
              <span className="font-mono-tabular text-[#fbbf24] shrink-0">
                {hud.minimap.waypoint.distance}m
              </span>
            </div>
          </div>

          {/* Top-Center Boss Bar or Colossus Chase Indicator */}
          <div className="flex flex-col items-center gap-2">
            {hud.boss && (
              <div className="w-80 sm:w-96 bg-[#0d0a12]/90 border border-[#522a33] px-4 py-2.5">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-display font-semibold text-[#f5efe4]">
                    {hud.boss.name}
                  </span>
                  <span className="font-mono-tabular text-[#f59e0b]">
                    {hud.boss.phase > 1 ? `Phase ${hud.boss.phase} · ` : ''}
                    {hud.boss.hp}/{hud.boss.maxHp}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#1b141a] border border-[#3b232a]">
                  <div
                    className="h-full bg-[#dc2626] transition-[width] duration-150"
                    style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {hud.chaseDistance !== null && !hud.boss && (
              <div className="bg-[#1b0b12]/90 border border-[#7f1d1d] px-4 py-2 text-center">
                <div className="text-xs text-[#fca5a5] font-medium">
                  Shadow Colossus Pursuit
                </div>
                <div className="font-mono-tabular text-sm font-bold text-[#f43f5e]">
                  {hud.chaseDistance.toFixed(1)}m away
                </div>
              </div>
            )}

            {hud.phase === 'PLAYING' && !hud.pointerLocked && (
              <div className="bg-[#0d0a12]/80 border border-[#352a3f] px-3 py-1 text-[11px] text-[#c7baa9] whitespace-nowrap">
                Click arena to lock mouse look · Arrow keys also orbit camera
              </div>
            )}
          </div>

          {/* Top-Right Controls & Circular Compass Minimap */}
          <div className="pointer-events-auto flex flex-col items-end gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMap()}
                aria-label="Open Isle of Asura Map"
                className="h-9 px-3 bg-[#0d0a12]/88 hover:bg-[#1b1624] border border-[#3a2d24] flex items-center gap-1.5 text-xs text-[#e5b454] cursor-pointer whitespace-nowrap"
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Map [M]</span>
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="w-9 h-9 bg-[#0d0a12]/88 hover:bg-[#1b1624] border border-[#2d2436] flex items-center justify-center text-[#cfc4b4] cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                aria-label="Pause game"
                className="w-9 h-9 bg-[#0d0a12]/88 hover:bg-[#1b1624] border border-[#2d2436] flex items-center justify-center text-[#cfc4b4] cursor-pointer"
              >
                {hud.phase === 'PAUSED' ? (
                  <Play className="w-4 h-4" />
                ) : (
                  <Pause className="w-4 h-4" />
                )}
              </button>
            </div>

            <CompassMinimap minimap={hud.minimap} />
          </div>
        </header>
      )}

      {/* EVENT BANNER & HINT */}
      {hud.phase === 'PLAYING' && hud.bannerMessage && (
        <div className="pointer-events-none absolute top-28 left-1/2 -translate-x-1/2 z-20 bg-[#0f0c14]/92 border border-[#614a28] px-5 py-2 text-xs sm:text-sm font-display text-[#f5d598] whitespace-nowrap">
          {hud.bannerMessage}
        </div>
      )}

      {hud.phase === 'PLAYING' && hud.nearbyHint && (
        <div className="pointer-events-none absolute bottom-6 right-6 z-20 bg-[#140e1a]/92 border border-[#5b3d7a] px-4 py-2 text-xs text-[#e9d5ff] whitespace-nowrap">
          {hud.nearbyHint}
        </div>
      )}

      {/* IN-ENGINE CINEMATIC CUTSCENE OVERLAY */}
      {hud.phase === 'CUTSCENE' && hud.cutscene && (
        <div className="absolute inset-0 z-30 pointer-events-none flex flex-col justify-between">
          <div className="pointer-events-auto h-12 bg-[#060409]/92 border-b border-[#3a2a1c] px-5 flex items-center justify-between">
            <span className="text-xs font-mono-tabular tracking-widest uppercase text-[#c99b49]">
              {hud.regionName} · {hud.regionSubtitle}
            </span>
            <button
              type="button"
              onClick={() => engineRef.current?.skipCutscene()}
              className="px-3.5 py-1 bg-[#18121f] hover:bg-[#261d30] border border-[#614a28] text-xs text-[#f5d598] cursor-pointer whitespace-nowrap"
            >
              Skip Cutscene (Esc)
            </button>
          </div>

          <div className="pointer-events-auto bg-[#060409]/92 border-t border-[#5a4222] px-4 sm:px-8 py-4 sm:py-5">
            <div
              onClick={handleCutsceneAdvance}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCutsceneAdvance();
                }
              }}
              className="max-w-4xl mx-auto bg-[#110c14] border border-[#6b4f26] p-4 sm:p-5 flex items-start gap-4 sm:gap-5 cursor-pointer"
            >
              <SpeakerPortrait id={hud.cutscene.line.portrait} />

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                  <div className="flex items-baseline gap-2.5">
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#f6d693] tracking-wide">
                      {hud.cutscene.line.speaker}
                    </h3>
                    <span className="text-xs text-[#a8998a]">
                      {hud.cutscene.line.title}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-xs text-[#9c8462]">
                    {hud.cutscene.lineIndex + 1} / {hud.cutscene.totalLines}
                  </span>
                </div>

                <p className="text-sm sm:text-base text-[#efe6d8] leading-relaxed min-h-[3.25rem]">
                  {hud.cutscene.line.text.slice(0, typedCount)}
                </p>

                <div className="mt-2.5 flex justify-end">
                  <span className="text-xs font-mono-tabular text-[#e5b454]">
                    {typedCount < hud.cutscene.line.text.length
                      ? 'Reveal [Space]'
                      : hud.cutscene.lineIndex + 1 < hud.cutscene.totalLines
                      ? 'Continue [Space]'
                      : 'Enter World [Space]'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WARRIOR WITHIN-STYLE BOTTOM-LEFT HUD */}
      {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
        <aside className="pointer-events-auto absolute bottom-5 left-5 z-20 w-[340px] max-w-[calc(100vw-2.5rem)] bg-[#0c0910]/90 border border-[#3a2f3d] p-3.5">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-[#e5d8c8]">
              Vitality {hud.wraithDraining ? '· Draining' : ''}
            </span>
            <span className="font-mono-tabular text-[#f87171]">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>
          <div className="w-full h-3 bg-[#18121a] border border-[#452429] mb-2.5">
            <div
              className="h-full transition-[width] duration-150"
              style={{
                width: `${hpPct}%`,
                backgroundColor: hud.wraithDraining ? '#ea580c' : '#c83232',
              }}
            />
          </div>

          <div className="flex items-center justify-between mb-3">
            <div
              className="flex items-center gap-1"
              aria-label={`Sand Orbs ${hud.sandOrbs.toFixed(1)} of ${hud.maxSandOrbs}`}
            >
              {Array.from({ length: hud.maxSandOrbs }).map((_, i) => {
                const orbFill = Math.max(0, Math.min(1, hud.sandOrbs - i));
                return <SandOrb key={i} fill={orbFill} />;
              })}
            </div>
            <span className="font-mono-tabular text-xs text-[#e5b454]">
              Sand {Math.floor(hud.sandOrbs)}/{hud.maxSandOrbs}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
            {(['EXILE', 'WRAITH', 'ASCETIC'] as FormId[]).map((fId) => {
              const meta = FORM_META[fId];
              const active = hud.activeForm === fId;
              return (
                <button
                  key={fId}
                  type="button"
                  onClick={() => engineRef.current?.selectForm(fId)}
                  className={`flex items-center gap-1.5 px-2 py-1.5 border text-left text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#221a2b] border-[#e5b454] text-[#f5efe4]'
                      : 'bg-[#120e17] border-[#2c2433] text-[#9b8f84] hover:text-[#e5d8c8]'
                  }`}
                >
                  <FormIcon form={fId} />
                  <span className="truncate">
                    {meta.key}. {meta.name.replace('The ', '')}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => engineRef.current?.cycleWeapon()}
            className="w-full flex items-center justify-between px-2.5 py-1.5 mb-2.5 bg-[#15111c] hover:bg-[#1f1829] border border-[#32293b] text-xs cursor-pointer"
          >
            <div className="flex items-center gap-2 truncate">
              <WeaponIcon weapon={hud.equippedWeapon} />
              <span className="font-medium text-[#f3ece1] truncate">
                {WEAPON_META[hud.equippedWeapon].name}
              </span>
            </div>
            <span className="font-mono-tabular text-[#e5b454] shrink-0 ml-2">
              [Q] Swap ({hud.unlockedWeapons.length}/4)
            </span>
          </button>

          <div className="grid grid-cols-4 gap-1.5">
            {(['RECALL', 'STASIS', 'SAND_STRIKE', 'ASTRAL_CLONE'] as PowerId[]).map((pId) => {
              const meta = POWER_META[pId];
              const st = hud.powers[pId];
              const ready = st.cooldown <= 0 && hud.sandOrbs >= st.sandCost;
              const active = st.activeRemaining > 0;
              const cdPct =
                st.cooldown > 0 ? Math.min(100, (st.cooldown / st.maxCooldown) * 100) : 0;

              return (
                <div
                  key={pId}
                  title={`${meta.name} (${meta.key}) · ${meta.desc}`}
                  className={`relative overflow-hidden border px-1.5 py-1.5 text-center ${
                    active
                      ? 'bg-[#2e2310] border-[#fbbf24]'
                      : ready
                      ? 'bg-[#16121c] border-[#4b3e54]'
                      : 'bg-[#100d14] border-[#261f2b] opacity-65'
                  }`}
                >
                  {cdPct > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 bg-[#08070b]/80"
                      style={{ height: `${cdPct}%` }}
                    />
                  )}
                  <div className="relative z-10 flex flex-col items-center">
                    <div className="flex items-center gap-1 text-[11px] font-mono-tabular text-[#e5b454]">
                      <span>[{meta.key}]</span>
                      <span className="text-[#9e948a]">·{meta.cost}</span>
                    </div>
                    <div className="text-[11px] text-[#e7dfd3] truncate w-full">
                      {st.cooldown > 0
                        ? `${st.cooldown.toFixed(1)}s`
                        : active
                        ? 'Active'
                        : meta.name.split(' ')[0]}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {/* FAST TRAVEL TIME SHRINE MAP MODAL */}
      {hud.phase === 'MAP' && (
        <FastTravelMapModal
          hud={hud}
          onFastTravel={(id) => engineRef.current?.fastTravelToShrine(id)}
          onClose={() => engineRef.current?.toggleMap()}
        />
      )}

      {/* TITLE SCREEN */}
      {hud.phase === 'TITLE' && (
        <div className="absolute inset-0 z-30 bg-gradient-to-b from-[#08070b]/75 via-[#0b0810]/88 to-[#08070b]/96 flex flex-col items-center justify-center p-6 text-center">
          <p className="text-xs tracking-widest uppercase text-[#e5b454] mb-2">
            3D Open-World Action-Adventure · Isle of Asura
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-wide text-[#f6efe2] mb-4 max-w-3xl [text-wrap:balance]">
            Sands of the Shattered Crown
          </h1>
          <p className="text-sm sm:text-base text-[#b8ada0] max-w-2xl leading-relaxed mb-8">
            Explore ten seamless interconnected regions across the cursed Isle of Asura. Push fortress puzzle blocks, swing across physics chains, freeze falling debris in Chronos Stasis, and ascend the Astral Spire.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3 text-left text-xs sm:text-sm border-y border-[#32283a] py-4 px-2 mb-8 max-w-3xl w-full">
            <div>
              <div className="font-mono-tabular text-[#e5b454]">WASD · Space</div>
              <div className="text-[#9e948a]">3D Move, Jump &amp; Chain Grab</div>
            </div>
            <div>
              <div className="font-mono-tabular text-[#e5b454]">Click / J · Shift</div>
              <div className="text-[#9e948a]">Combo Slash &amp; Dodge/Dash</div>
            </div>
            <div>
              <div className="font-mono-tabular text-[#e5b454]">Mouse / Arrows</div>
              <div className="text-[#9e948a]">3D Orbit Camera Look</div>
            </div>
            <div>
              <div className="font-mono-tabular text-[#e5b454]">1/2/3 · Q · M · R/E/F/C</div>
              <div className="text-[#9e948a]">Forms, Map &amp; Time Powers</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => engineRef.current?.startNewCampaign()}
              className="px-7 py-3 bg-[#b92b27] hover:bg-[#cf3430] text-white font-medium text-sm sm:text-base tracking-wide cursor-pointer whitespace-nowrap"
            >
              Begin New Campaign
            </button>
            {hasSavedProgress && (
              <button
                type="button"
                onClick={() => engineRef.current?.continueOpenWorld()}
                className="px-6 py-3 bg-[#1c1624] hover:bg-[#271e32] border border-[#4a3c58] text-[#f3ece1] font-medium text-sm sm:text-base cursor-pointer whitespace-nowrap"
              >
                Continue Exploration
              </button>
            )}
          </div>
        </div>
      )}

      {/* PAUSE MENU */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 z-30 bg-[#08070b]/82 flex items-center justify-center p-6">
          <div className="w-full max-w-sm bg-[#130f18] border border-[#3a2e45] p-6">
            <h2 className="font-display text-2xl font-bold text-[#f6efe2] text-center mb-1">
              Expedition Paused
            </h2>
            <p className="text-xs text-[#9e948a] text-center mb-5">
              {hud.regionName} · {hud.regionSubtitle}
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 px-4 bg-[#b92b27] hover:bg-[#cf3430] text-white text-sm font-medium cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMap()}
                className="w-full py-2.5 px-4 bg-[#1f1928] hover:bg-[#2a2236] border border-[#4a3926] text-[#fbbf24] text-sm font-medium cursor-pointer"
              >
                Fast Travel Map [M]
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.retryFromCheckpoint()}
                className="w-full py-2.5 px-4 bg-[#1f1928] hover:bg-[#2a2236] text-[#e7dfd3] text-sm font-medium cursor-pointer"
              >
                Restart Checkpoint
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startNewCampaign()}
                className="w-full py-2.5 px-4 bg-[#1f1928] hover:bg-[#2a2236] text-[#e7dfd3] text-sm font-medium cursor-pointer"
              >
                New Campaign
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="w-full py-2.5 px-4 bg-transparent hover:bg-[#1f1928] text-[#9e948a] text-sm font-medium cursor-pointer"
              >
                Return to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER */}
      {hud.phase === 'GAME_OVER' && (
        <div className="absolute inset-0 z-30 bg-[#08070b]/88 flex items-center justify-center p-6 text-center">
          <div className="w-full max-w-md bg-[#140e15] border border-[#522429] p-7">
            <p className="text-xs tracking-widest uppercase text-[#ef4444] mb-1">
              Timeline Fractured
            </p>
            <h2 className="font-display text-3xl font-bold text-[#f6efe2] mb-2">
              Fallen on Asura
            </h2>
            <p className="text-sm text-[#b8ada0] mb-6">
              {hud.deathCause || 'Your thread of fate was severed.'}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.retryFromCheckpoint()}
                className="px-5 py-2.5 bg-[#b92b27] hover:bg-[#cf3430] text-white text-sm font-medium cursor-pointer whitespace-nowrap flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Retry Checkpoint
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="px-5 py-2.5 bg-[#1f1928] hover:bg-[#2a2236] text-[#e7dfd3] text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY EPILOGUE */}
      {hud.phase === 'VICTORY' && (
        <div className="absolute inset-0 z-30 bg-[#07060a]/92 flex items-center justify-center p-6 text-center">
          <div className="w-full max-w-lg bg-[#14101a] border border-[#6b5328] p-8">
            <div className="flex justify-center mb-3">
              <Sparkles className="w-7 h-7 text-[#fbbf24]" />
            </div>
            <p className="text-xs tracking-widest uppercase text-[#e5b454] mb-2">
              Epilogue · Timeline Restored
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#f6efe2] mb-3 [text-wrap:balance]">
              The Crown Reclaimed
            </h2>
            <p className="text-sm sm:text-base text-[#c4b8aa] leading-relaxed mb-6">
              With the Architect of Ash defeated atop the Astral Spire, the Chronos Forge implodes into quiet golden dust. The cursed Isle of Asura fades into memory as your timeline heals at last.
            </p>
            <div className="border-y border-[#2d2436] py-3 mb-6 text-sm">
              <span className="text-[#9e948a]">Corrupted Legions Slain · </span>
              <span className="font-mono-tabular text-[#fbbf24] font-bold">
                {hud.enemiesSlain}
              </span>
            </div>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewCampaign()}
                className="px-6 py-2.5 bg-[#b92b27] hover:bg-[#cf3430] text-white text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="px-5 py-2.5 bg-[#1f1928] hover:bg-[#2a2236] text-[#e7dfd3] text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
