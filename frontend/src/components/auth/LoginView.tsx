import React, { useState, useEffect } from 'react';
import {
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Sun,
  Moon,
  Sparkles,
  Navigation,
  Clock,
  Fuel,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { authApi } from '../../services/api';
import { RouteFlowLogo } from '../common/RouteFlowLogo';

interface LoginViewProps {
  onLoginSuccess: (user?: any) => void;
  onNavigateToSignup: () => void;
}

const ROUTE_STOPS = [
  { id: 0, label: 'Hub Central · Carga verificada', eta: '00 min', progress: 15, km: '0.0 km' },
  { id: 1, label: 'Parada #1 · Zona Industrial Norte', eta: '06 min', progress: 38, km: '4.2 km' },
  { id: 2, label: 'Parada #2 · Centro Logístico', eta: '14 min', progress: 62, km: '9.8 km' },
  { id: 3, label: 'Parada #3 · Distribuidora Sur', eta: '22 min', progress: 84, km: '15.1 km' },
  { id: 4, label: 'Parada #4 · Retorno optimizado', eta: '29 min', progress: 100, km: '19.4 km' },
];

const ROUTE_PATH =
  'M 76 196 C 84 112, 122 72, 178 64 C 240 55, 286 48, 344 56 C 425 66, 512 74, 532 118 C 548 158, 482 204, 412 210 C 308 218, 162 232, 76 196 Z';

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess, onNavigateToSignup }) => {
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeStopIdx, setActiveStopIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStopIdx((prev) => (prev + 1) % ROUTE_STOPS.length);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const currentStop = ROUTE_STOPS[activeStopIdx];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await authApi.login({ email, password });
      onLoginSuccess(res.user);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al iniciar sesión');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-slate-50 dark:bg-[#070b13] text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* Top right theme switcher */}
      <div className="absolute top-4 right-4 z-20">
        <button
          onClick={toggleTheme}
          type="button"
          aria-label="Cambiar tema"
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Modo Claro</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">Modo Oscuro</span>
            </>
          )}
        </button>
      </div>

      {/* Left panel: Dynamic Landing Page & Animated Route Simulation */}
      <div className="hidden lg:flex lg:w-[56%] flex-col justify-between p-10 xl:p-12 relative overflow-hidden border-r border-slate-200/80 dark:border-slate-800 bg-[#0b1120] text-white">
        {/* Ambient radial glows */}
        <div className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-0 w-96 h-96 rounded-full bg-emerald-500/15 blur-3xl" />

        {/* Subtle grid backdrop */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        {/* Brand header */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <RouteFlowLogo className="w-9 h-9" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">RouteFlow</span>
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-medium rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  VRP SaaS
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Fleet Optimization & Live Telemetry</p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 text-[11px] font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Motor OSRM + OR-Tools Activo
          </div>
        </div>

        {/* Landing Hero + Live Animated Route Canvas */}
        <div className="relative z-10 my-auto py-6 space-y-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-300 text-xs font-medium mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              Logística inteligente de última milla
            </div>

            <h1 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-[1.15]">
              Cada ruta optimizada.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">
                Cada entrega bajo control.
              </span>
            </h1>

            <p className="mt-3 text-sm text-slate-300/90 max-w-xl leading-relaxed">
              Planifica despachos multi-vehículo en segundos, balancea carga y ventanas horarias automáticamente y monitorea tu flota en tiempo real.
            </p>
          </div>

          {/* Interactive Animated Map Simulation Card */}
          <div className="rounded-2xl bg-slate-900/90 border border-slate-700/80 shadow-2xl overflow-hidden backdrop-blur-md">
            {/* Top Telemetry Bar */}
            <div className="px-4 py-2.5 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Navigation className="w-3.5 h-3.5 text-blue-400" />
                <span className="font-mono font-semibold text-slate-200">
                  UNIDAD TRK-514 · EN RUTA
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px]">
                <span className="text-emerald-400">42 km/h</span>
                <span className="text-slate-400">|</span>
                <span className="text-blue-300">{currentStop.km}</span>
              </div>
            </div>

            {/* SVG Route Map with Moving Top-Down Truck */}
            <div className="relative h-56 w-full bg-[#070d1a]">
              <svg
                viewBox="0 0 620 260"
                className="w-full h-full"
                preserveAspectRatio="xMidYMid meet"
              >
                <defs>
                  <linearGradient id="rfRouteGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="50%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                  <filter id="rfGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                </defs>

                {/* Urban road grid backdrop */}
                <g stroke="#1e293b" strokeWidth="1" opacity="0.65">
                  <line x1="0" y1="65" x2="620" y2="65" />
                  <line x1="0" y1="130" x2="620" y2="130" />
                  <line x1="0" y1="195" x2="620" y2="195" />
                  <line x1="120" y1="0" x2="120" y2="260" />
                  <line x1="250" y1="0" x2="250" y2="260" />
                  <line x1="380" y1="0" x2="380" y2="260" />
                  <line x1="500" y1="0" x2="500" y2="260" />
                </g>

                {/* Secondary city streets */}
                <g stroke="#172033" strokeWidth="5" fill="none" strokeLinecap="round">
                  <path d="M 30 35 L 580 230" />
                  <path d="M 45 235 L 590 30" />
                </g>

                {/* Route outer shadow / road bed */}
                <path
                  d={ROUTE_PATH}
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="12"
                  strokeLinejoin="round"
                />

                {/* Glowing optimized route base */}
                <path
                  d={ROUTE_PATH}
                  fill="none"
                  stroke="url(#rfRouteGrad)"
                  strokeWidth="3.5"
                  strokeOpacity="0.45"
                  filter="url(#rfGlow)"
                />

                {/* Animated directional dash flow along route */}
                <path
                  d={ROUTE_PATH}
                  fill="none"
                  stroke="#7dd3fc"
                  strokeWidth="2.5"
                  strokeDasharray="8 10"
                  strokeLinecap="round"
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="36"
                    to="0"
                    dur="1.4s"
                    repeatCount="indefinite"
                  />
                </path>

                {/* Warehouse Origin Node */}
                <g transform="translate(76, 196)">
                  <circle r="14" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
                  <path
                    d="M-6 2 L0 -5 L6 2 M-4 2 V6 H4 V2"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text
                    x="0"
                    y="26"
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="600"
                  >
                    HUB
                  </text>
                </g>

                {/* Waypoint Stops */}
                {[
                  { x: 178, y: 64, label: 'P1', idx: 1 },
                  { x: 344, y: 56, label: 'P2', idx: 2 },
                  { x: 532, y: 118, label: 'P3', idx: 3 },
                  { x: 412, y: 210, label: 'P4', idx: 4 },
                ].map((pt) => {
                  const isActive = activeStopIdx === pt.idx;
                  const isDone = activeStopIdx > pt.idx;
                  return (
                    <g key={pt.label} transform={`translate(${pt.x}, ${pt.y})`}>
                      {isActive && (
                        <circle r="18" fill="#10b981" opacity="0.25">
                          <animate
                            attributeName="r"
                            values="10;22;10"
                            dur="1.8s"
                            repeatCount="indefinite"
                          />
                          <animate
                            attributeName="opacity"
                            values="0.5;0;0.5"
                            dur="1.8s"
                            repeatCount="indefinite"
                          />
                        </circle>
                      )}
                      <circle
                        r="10"
                        fill={isDone ? '#10b981' : isActive ? '#2563eb' : '#0f172a'}
                        stroke={isDone ? '#6ee7b7' : isActive ? '#93c5fd' : '#475569'}
                        strokeWidth="2"
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="9"
                        fontFamily="monospace"
                        fontWeight="700"
                      >
                        {isDone ? '✓' : pt.label}
                      </text>
                    </g>
                  );
                })}

                {/* Animated Top-Down Delivery Truck traversing the route */}
                <g>
                  <animateMotion dur="10s" repeatCount="indefinite" rotate="auto">
                    <mpath href="#rf-motion-track" />
                  </animateMotion>

                  {/* GPS signal ring under truck */}
                  <circle r="19" fill="#3b82f6" opacity="0.2">
                    <animate
                      attributeName="r"
                      values="14;23;14"
                      dur="1.6s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.35;0.05;0.35"
                      dur="1.6s"
                      repeatCount="indefinite"
                    />
                  </circle>

                  {/* Headlight beams pointing forward (+X) */}
                  <polygon points="14,-5 38,-14 38,14 14,5" fill="#fef08a" opacity="0.16" />

                  {/* Cargo container */}
                  <rect
                    x="-14"
                    y="-8"
                    width="18"
                    height="16"
                    rx="2.5"
                    fill="#f8fafc"
                    stroke="#3b82f6"
                    strokeWidth="1.5"
                  />
                  {/* Cargo roof ribs */}
                  <line x1="-10" y1="-6" x2="-10" y2="6" stroke="#cbd5e1" strokeWidth="1" />
                  <line x1="-5" y1="-6" x2="-5" y2="6" stroke="#cbd5e1" strokeWidth="1" />

                  {/* Truck Cab */}
                  <rect
                    x="4"
                    y="-7"
                    width="10"
                    height="14"
                    rx="3"
                    fill="#2563eb"
                    stroke="#93c5fd"
                    strokeWidth="1.2"
                  />
                  {/* Windshield */}
                  <rect x="8.5" y="-5" width="3.5" height="10" rx="1" fill="#0f172a" />
                  {/* Headlights */}
                  <circle cx="14" cy="-4.5" r="1.3" fill="#fde047" />
                  <circle cx="14" cy="4.5" r="1.3" fill="#fde047" />
                </g>

                {/* Hidden reference path for mpath */}
                <path id="rf-motion-track" d={ROUTE_PATH} fill="none" stroke="none" />
              </svg>

              {/* Floating Live Status Pill */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/85 border border-slate-800/90 backdrop-blur-sm text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate font-medium text-slate-200">{currentStop.label}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                  <span className="text-slate-400">ETA {currentStop.eta}</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {currentStop.progress}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Landing Value Highlights */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/90">
              <div className="flex items-center gap-1.5 text-emerald-400 text-[11px] font-medium">
                <Fuel className="w-3.5 h-3.5" />
                Combustible
              </div>
              <p className="text-lg font-bold font-mono text-white mt-1">-24.8%</p>
              <p className="text-[11px] text-slate-400">Ahorro promedio por ruta</p>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/90">
              <div className="flex items-center gap-1.5 text-blue-400 text-[11px] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Cumplimiento
              </div>
              <p className="text-lg font-bold font-mono text-white mt-1">98.4%</p>
              <p className="text-[11px] text-slate-400">Entregas dentro de ventana</p>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/90">
              <div className="flex items-center gap-1.5 text-sky-400 text-[11px] font-medium">
                <Clock className="w-3.5 h-3.5" />
                Despacho VRP
              </div>
              <p className="text-lg font-bold font-mono text-white mt-1">&lt; 2s</p>
              <p className="text-[11px] text-slate-400">Secuenciación multi-parada</p>
            </div>
          </div>
        </div>

        {/* Footer credentials notice */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 pt-4 border-t border-slate-800/80">
          <span>RouteFlow Enterprise SaaS © 2026</span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Cifrado TLS 1.3 & Multi-tenant RLS
          </span>
        </div>
      </div>

      {/* Right panel: Clean Login Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-12 relative z-10">
        {/* Mobile branding */}
        <div className="flex lg:hidden items-center gap-2.5 mb-6">
          <RouteFlowLogo className="w-8 h-8" />
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            RouteFlow
          </span>
        </div>

        <div className="w-full max-w-sm">
          {/* Card Header */}
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Iniciar Sesión
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ingresa tus credenciales para acceder a la torre de control y planificación.
            </p>
          </div>

          {/* Error banner */}
          {errorMessage && (
            <div className="mb-4 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center justify-between">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-rose-400 hover:text-rose-600 font-bold ml-2 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Correo Corporativo
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ejemplo@tuempresa.com"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-xs"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Contraseña
                </label>
                <a
                  href="#forgot"
                  onClick={(e) => {
                    e.preventDefault();
                    alert('Contacta al administrador de tu flota para restablecer tu contraseña.');
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                >
                  ¿Olvidaste tu contraseña?
                </a>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-9 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between py-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 dark:bg-slate-900"
                />
                <span className="text-xs text-slate-600 dark:text-slate-400">Recordar equipo</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 px-4 rounded-lg font-medium text-xs bg-blue-600 hover:bg-blue-500 text-white shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-70 mt-1"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  Ingresar a la Plataforma
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          {/* Switch to Signup */}
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ¿Tu empresa aún no usa RouteFlow?{' '}
              <button
                type="button"
                onClick={onNavigateToSignup}
                className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Crear cuenta empresarial
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
