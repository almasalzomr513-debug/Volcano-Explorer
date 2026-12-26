import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  Flame,
  GitCompare,
  Layers,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { VOLCANO_DATA, VOLCANO_ORDER } from '../data/volcanoes';
import type {
  EruptionStatus,
  InternalPartId,
  ViewMode,
  VolcanoType,
} from '../types/volcano';
import { VolcanoViewport, type VolcanoViewportHandle } from './VolcanoViewport';

interface ExplorerPageProps {
  volcanoType: VolcanoType;
  onChangeVolcano: (type: VolcanoType) => void;
  onBackHome: () => void;
  onOpenCompare: (left: VolcanoType) => void;
}

export function ExplorerPage({
  volcanoType,
  onChangeVolcano,
  onBackHome,
  onOpenCompare,
}: ExplorerPageProps) {
  const volcano = VOLCANO_DATA[volcanoType];
  const viewportRef = useRef<VolcanoViewportHandle | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('exterior');
  const [selectedPart, setSelectedPart] = useState<InternalPartId | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);

  // Eruption simulator state
  const [eruptionStatus, setEruptionStatus] = useState<EruptionStatus>('idle');
  const [eruptionElapsed, setEruptionElapsed] = useState(0);

  const duration = volcano.eruption.durationSeconds;
  const progress = Math.min(1, eruptionElapsed / duration);

  // Reset state cleanly when switching between volcanoes
  useEffect(() => {
    setSelectedPart(null);
    setEruptionStatus('idle');
    setEruptionElapsed(0);
    setAutoRotate(false);
    viewportRef.current?.setAutoRotate(false);
  }, [volcanoType]);

  // Keyboard shortcut 'H' to toggle HUD dock for clean inspection
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H' || e.key === 'ا') {
        setDockOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleEruptionTick = useCallback(
    (dt: number) => {
      setEruptionElapsed((prev) => {
        const next = prev + dt;
        if (next >= duration) {
          setEruptionStatus('ended');
          return duration;
        }
        return next;
      });
    },
    [duration],
  );

  // Live eruption intensity (varies scientifically by volcano type & phase)
  const rawIntensity =
    eruptionStatus === 'running' || eruptionStatus === 'paused'
      ? Math.round(
          volcano.eruption.peakIntensity *
            (0.42 + Math.sin(progress * Math.PI) * 0.65),
        )
      : 0;
  const displayIntensity = Math.min(100, rawIntensity);

  const intensityLabel =
    displayIntensity === 0
      ? 'خامل'
      : displayIntensity < 35
        ? 'منخفضة (طفحي)'
        : displayIntensity < 65
          ? 'متوسطة (موضعي / لزج)'
          : 'عالية جداً (انفجاري)';

  const activePhase = (() => {
    const phases = volcano.eruption.phases;
    let current = phases[0];
    for (const p of phases) {
      if (progress >= p.threshold) current = p;
    }
    return current;
  })();

  const selectedPartInfo = selectedPart
    ? volcano.internalParts.find((p) => p.id === selectedPart) ?? null
    : null;

  const startEruption = () => {
    if (eruptionStatus === 'ended') {
      setEruptionElapsed(0);
    }
    // Keep current view mode or show exterior/cutaway naturally; if interior, keep it so students see rising magma!
    setEruptionStatus('running');
  };

  const pauseEruption = () => {
    if (eruptionStatus === 'running') setEruptionStatus('paused');
  };

  const resumeEruption = () => {
    if (eruptionStatus === 'paused') setEruptionStatus('running');
  };

  const resetEruption = () => {
    setEruptionElapsed(0);
    setEruptionStatus('running');
  };

  const stopEruption = () => {
    setEruptionStatus('idle');
    setEruptionElapsed(0);
  };

  const handleToggleRotate = () => {
    const next = viewportRef.current?.toggleAutoRotate() ?? false;
    setAutoRotate(next);
  };

  const handleExploreInternal = () => {
    setViewMode('cutaway');
    setShowMarkers(true);
    viewportRef.current?.setCameraPreset('default');
  };

  const handleModeSwitch = (mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'exterior') {
      setSelectedPart(null);
    } else {
      setShowMarkers(true);
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#0b0e14]">
      {/* ── INTERACTIVE 3D EXPLORER STAGE ── */}
      <section className="relative h-[calc(100vh-4rem)] min-h-[580px] max-h-[960px] w-full overflow-hidden border-b border-white/[0.08]">
        {/* Full-bleed 3D WebGL Viewport */}
        <VolcanoViewport
          ref={viewportRef}
          volcanoType={volcanoType}
          viewMode={viewMode}
          eruptionStatus={eruptionStatus}
          eruptionProgress={progress}
          selectedPart={selectedPart}
          onSelectPart={setSelectedPart}
          showMarkers={showMarkers}
          onEruptionTick={handleEruptionTick}
        />

        {/* Slim Top HUD: Back, Title & Volcano Switcher */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-3 sm:top-4 sm:left-5 sm:right-5">
          {/* Right cluster (RTL start): Title & Back */}
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl museum-surface px-3.5 py-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 text-[#d1d5db] hover:border-[#f97316] hover:text-white transition-colors cursor-pointer shrink-0"
              title="العودة للرئيسية"
              aria-label="العودة للرئيسية"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#faf6f0] leading-tight truncate">
                {volcano.name}
              </h1>
              <p className="text-[11px] text-[#a4abb8] truncate">
                {volcano.classification}
              </p>
            </div>
          </div>

          {/* Left cluster (RTL end): Switcher & Jump links */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <div className="hidden lg:flex items-center gap-1 rounded-xl museum-surface p-1">
              {VOLCANO_ORDER.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => onChangeVolcano(type)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    type === volcanoType
                      ? 'bg-[#f97316] text-white'
                      : 'text-[#c2c8d2] hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {VOLCANO_DATA[type].name.replace(' (الطبقي)', '')}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('educational-info')
                  ?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center gap-1.5 rounded-xl museum-surface px-3 py-2 text-xs font-bold text-[#e5e7eb] hover:border-[#f97316]/60 hover:text-[#fdba74] whitespace-nowrap transition-colors cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#fb923c]" />
              <span>المعلومات العلمية</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCompare(volcanoType)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl museum-surface px-3 py-2 text-xs font-bold text-[#e5e7eb] hover:border-[#f97316]/60 hover:text-[#fdba74] whitespace-nowrap transition-colors cursor-pointer"
            >
              <GitCompare className="h-3.5 w-3.5 text-[#fb923c]" />
              <span>قارن</span>
            </button>
          </div>
        </div>

        {/* Live Eruption Narration Strip (top-center when running/paused) */}
        {(eruptionStatus === 'running' || eruptionStatus === 'paused') && (
          <div className="pointer-events-auto absolute top-20 left-1/2 z-20 w-[min(560px,92vw)] -translate-x-1/2 rounded-xl museum-surface-strong px-4 py-3 text-right">
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#fdba74]">
                <Flame className="h-4 w-4 text-[#f97316] shrink-0" />
                <span>{activePhase.title}</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#a4abb8]">
                {Math.round(progress * 100)}%
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#d6dce6]">
              {activePhase.description}
            </p>
            <div className="mt-2.5 flex items-center gap-3 text-[11px]">
              <span className="text-[#a4abb8] shrink-0">شدة الثوران:</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.1]">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${displayIntensity}%`,
                    backgroundImage: 'linear-gradient(90deg, #f59e0b 0%, #ef4444 100%)',
                  }}
                />
              </div>
              <span className="tabular-nums font-bold text-[#fed7aa] whitespace-nowrap">
                {displayIntensity}% · {intensityLabel}
              </span>
            </div>
          </div>
        )}

        {/* End-of-Eruption Scientific Summary Card */}
        {eruptionStatus === 'ended' && (
          <div className="pointer-events-auto absolute top-20 left-1/2 z-20 w-[min(520px,92vw)] -translate-x-1/2 rounded-2xl museum-surface-strong p-5 text-right">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#fb923c]">ملخص المحاكاة</p>
                <h2 className="mt-0.5 text-lg font-extrabold text-[#faf6f0]">
                  {volcano.eruption.styleName}
                </h2>
              </div>
              <button
                type="button"
                onClick={stopEruption}
                className="rounded-lg p-1.5 text-[#9ca3af] hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="إغلاق الملخص"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#d1d5db]">
              {volcano.eruption.summary}
            </p>
            <ul className="mt-3 space-y-1.5 border-t border-white/[0.08] pt-3 text-xs text-[#b8c0cc]">
              {volcano.eruption.characteristics.map((c) => (
                <li key={c} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#f97316] shrink-0" aria-hidden="true" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={resetEruption}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold lava-btn cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إعادة المحاكاة</span>
              </button>
              <button
                type="button"
                onClick={stopEruption}
                className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-bold text-[#d1d5db] hover:bg-white/5 cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}

        {/* Contextual Internal Component Info Card (when a marker pin is clicked) */}
        {selectedPartInfo && (
          <div className="pointer-events-auto absolute top-20 right-3 sm:right-5 z-20 w-[min(320px,calc(100vw-24px))] rounded-2xl museum-surface-strong p-4 text-right">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: selectedPartInfo.color }}
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-extrabold text-[#faf6f0]">
                    {selectedPartInfo.name}
                  </h3>
                  <p className="text-[11px] font-mono text-[#949cab]" dir="ltr">
                    {selectedPartInfo.englishName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPart(null)}
                className="rounded-lg p-1 text-[#9ca3af] hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="إغلاق بطاقة المكون"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-3 space-y-2.5 text-xs leading-relaxed border-t border-white/[0.08] pt-3">
              <div>
                <dt className="font-bold text-[#fdba74]">الموقع</dt>
                <dd className="text-[#d1d5db]">{selectedPartInfo.location}</dd>
              </div>
              <div>
                <dt className="font-bold text-[#fdba74]">الوظيفة</dt>
                <dd className="text-[#d1d5db]">{selectedPartInfo.functionText}</dd>
              </div>
              <div>
                <dt className="font-bold text-[#fdba74]">دوره في النشاط البركاني</dt>
                <dd className="text-[#d1d5db]">{selectedPartInfo.roleInActivity}</dd>
              </div>
            </dl>
          </div>
        )}

        {/* ── UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK ── */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-30 flex w-[min(960px,95vw)] -translate-x-1/2 flex-col items-center">
          {/* Collapse / Expand toggle tab */}
          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-xl rounded-b-md border border-white/12 bg-[#0e121a]/95 px-3 py-1 text-[11px] font-bold text-[#cbd2de] hover:text-white hover:border-[#f97316]/60 transition-colors cursor-pointer"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>إخفاء الأدوات</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>إظهار أدوات التحكم</span>
              </>
            )}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto w-full rounded-2xl museum-surface-strong p-2.5 sm:p-3 flex flex-col gap-2.5">
              {/* Row 1: View Mode + Camera Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* View mode segmented buttons */}
                <div className="flex flex-wrap items-center gap-1 rounded-xl bg-white/[0.04] p-1">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('exterior')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      viewMode === 'exterior'
                        ? 'bg-[#f97316] text-white'
                        : 'text-[#c2c8d2] hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    التركيب الخارجي
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('interior')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      viewMode === 'interior'
                        ? 'bg-[#f97316] text-white'
                        : 'text-[#c2c8d2] hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    التركيب الداخلي
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('cutaway')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      viewMode === 'cutaway'
                        ? 'bg-[#f97316] text-white'
                        : 'text-[#c2c8d2] hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    عرض مقطعي
                  </button>
                </div>

                {/* Camera controls */}
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={handleToggleRotate}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      autoRotate
                        ? 'border-[#f97316]/70 bg-[#f97316]/20 text-[#fdba74]'
                        : 'border-white/10 bg-white/[0.03] text-[#d1d5db] hover:bg-white/[0.08]'
                    }`}
                    title="تدوير تلقائي"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>تدوير</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.zoomBy(0.8)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-[#d1d5db] hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                    title="تكبير"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">تكبير</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.zoomBy(1.25)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-[#d1d5db] hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                    title="تصغير"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">تصغير</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.setCameraPreset('top')}
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-[#d1d5db] hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                  >
                    عرض من الأعلى
                  </button>
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.setCameraPreset('side')}
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-[#d1d5db] hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                  >
                    عرض جانبي
                  </button>
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.setCameraPreset('default')}
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-[#d1d5db] hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                  >
                    إعادة ضبط العرض
                  </button>
                </div>
              </div>

              {/* Row 2: Highlight Actions — Cutaway + Eruption Simulator */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {viewMode === 'exterior' ? (
                    <button
                      type="button"
                      onClick={handleExploreInternal}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/12 px-3 py-1.5 text-xs font-bold text-[#fde68a] hover:bg-amber-500/22 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>استكشف التركيب الداخلي</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowMarkers((s) => !s)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        showMarkers
                          ? 'border-amber-400/45 bg-amber-500/15 text-[#fde68a]'
                          : 'border-white/12 bg-white/[0.03] text-[#c2c8d2]'
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{showMarkers ? 'إخفاء العلامات' : 'إظهار العلامات'}</span>
                    </button>
                  )}

                  {/* Quick legend count */}
                  <span className="hidden md:inline text-[11px] text-[#949cab]">
                    {viewMode === 'exterior'
                      ? 'اسحب للتدوير · انقر «استكشف التركيب الداخلي» لفحص المقطع'
                      : 'انقر على أي علامة لاستكشاف وظيفة المكون الجيولوجي'}
                  </span>
                </div>

                {/* Eruption Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {eruptionStatus === 'idle' && (
                    <button
                      type="button"
                      onClick={startEruption}
                      className="inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold lava-btn whitespace-nowrap cursor-pointer"
                    >
                      <Flame className="h-3.5 w-3.5" />
                      <span>محاكاة الثوران البركاني</span>
                    </button>
                  )}

                  {eruptionStatus === 'running' && (
                    <>
                      <button
                        type="button"
                        onClick={pauseEruption}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-[#fde68a] hover:bg-amber-500/25 whitespace-nowrap cursor-pointer"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        <span>إيقاف مؤقت</span>
                      </button>
                      <button
                        type="button"
                        onClick={resetEruption}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-bold text-[#d1d5db] hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>إعادة المحاكاة</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopEruption}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-[#fecaca] hover:bg-red-500/25 whitespace-nowrap cursor-pointer"
                      >
                        <Square className="h-3 w-3" />
                        <span>إيقاف الثوران</span>
                      </button>
                    </>
                  )}

                  {eruptionStatus === 'paused' && (
                    <>
                      <button
                        type="button"
                        onClick={resumeEruption}
                        className="inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-bold lava-btn whitespace-nowrap cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>استئناف</span>
                      </button>
                      <button
                        type="button"
                        onClick={resetEruption}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-bold text-[#d1d5db] hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>إعادة المحاكاة</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopEruption}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-[#fecaca] hover:bg-red-500/25 whitespace-nowrap cursor-pointer"
                      >
                        <Square className="h-3 w-3" />
                        <span>إيقاف الثوران</span>
                      </button>
                    </>
                  )}

                  {eruptionStatus === 'ended' && (
                    <>
                      <button
                        type="button"
                        onClick={resetEruption}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold lava-btn whitespace-nowrap cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>بدء الثوران</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopEruption}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-bold text-[#d1d5db] hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                      >
                        <span>إيقاف الثوران</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── MOBILE VOLCANO SWITCHER STRIP ── */}
      <div className="lg:hidden border-b border-white/[0.08] bg-[#0e121a] px-4 py-3 overflow-x-auto">
        <div className="flex items-center gap-2">
          {VOLCANO_ORDER.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => onChangeVolcano(type)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                type === volcanoType
                  ? 'bg-[#f97316] text-white'
                  : 'bg-white/[0.05] text-[#c2c8d2]'
              }`}
            >
              {VOLCANO_DATA[type].name.replace(' (الطبقي)', '')}
            </button>
          ))}
        </div>
      </div>

      {/* ── EDUCATIONAL INFORMATION SECTION ── */}
      <section
        id="educational-info"
        className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:px-10 lg:py-20"
      >
        <div className="mb-10 border-b border-white/[0.08] pb-8">
          <p className="text-xs font-medium text-[#fb923c] mb-2">
            الدليل العلمي المفصل
            <span className="mx-2 text-white/30" aria-hidden="true">·</span>
            مناسب لطلاب المرحلة الثانوية
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#faf6f0]">
            {volcano.name}
          </h2>
          <p className="mt-2 text-base text-[#b5bcc8] max-w-3xl leading-relaxed">
            {volcano.subtitle}
          </p>

          {/* Key Quantitative Scientific Strip */}
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-white/[0.08] bg-[#11151f] p-4">
              <div className="text-xs text-[#949cab]">نسبة السيليكا</div>
              <div className="mt-1 text-base font-bold text-[#faf6f0] tabular-nums">
                {volcano.metrics.silicaRange}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#11151f] p-4">
              <div className="text-xs text-[#949cab]">حرارة الصهارة</div>
              <div className="mt-1 text-base font-bold text-[#faf6f0] tabular-nums">
                {volcano.metrics.magmaTempRange}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#11151f] p-4">
              <div className="text-xs text-[#949cab]">زاوية الانحدار</div>
              <div className="mt-1 text-base font-bold text-[#faf6f0] tabular-nums">
                {volcano.metrics.slopeAngle}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#11151f] p-4">
              <div className="text-xs text-[#949cab]">الارتفاع النموذجي</div>
              <div className="mt-1 text-base font-bold text-[#faf6f0] tabular-nums">
                {volcano.metrics.typicalHeight}
              </div>
            </div>
          </div>

          {/* Visual Scientific Indicator Bars */}
          <div className="mt-6 grid grid-cols-1 gap-5 rounded-2xl border border-white/[0.08] bg-[#11151f] p-5 sm:grid-cols-3">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-[#d1d5db]">لزوجة الصهارة</span>
                <span className="text-[#fde68a] font-medium">
                  {volcano.metrics.viscosityLabel}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-[#f59e0b]"
                  style={{ width: `${volcano.metrics.viscosityScore}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-[#d1d5db]">محتوى الغازات</span>
                <span className="text-[#fed7aa] font-medium">
                  {volcano.metrics.gasContentLabel}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-[#fb923c]"
                  style={{ width: `${volcano.metrics.gasContentScore}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-[#d1d5db]">الشدة الانفجارية</span>
                <span className="text-[#fecaca] font-medium">
                  {volcano.metrics.explosivityLabel}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-[#ef4444]"
                  style={{ width: `${volcano.metrics.explosivityScore}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Educational Prose Grid */}
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="space-y-2 border-b border-white/[0.07] pb-6">
            <h3 className="text-lg font-bold text-[#faf6f0]">01. كيف يتكون؟</h3>
            <p className="text-sm leading-7 text-[#c2c8d2]">{volcano.howItForms}</p>
          </div>
          <div className="space-y-2 border-b border-white/[0.07] pb-6">
            <h3 className="text-lg font-bold text-[#faf6f0]">02. الشكل الفيزيائي</h3>
            <p className="text-sm leading-7 text-[#c2c8d2]">{volcano.physicalShape}</p>
          </div>
          <div className="space-y-2 border-b border-white/[0.07] pb-6">
            <h3 className="text-lg font-bold text-[#faf6f0]">03. التركيب الداخلي</h3>
            <p className="text-sm leading-7 text-[#c2c8d2]">{volcano.internalStructure}</p>
          </div>
          <div className="space-y-2 border-b border-white/[0.07] pb-6">
            <h3 className="text-lg font-bold text-[#faf6f0]">04. خصائص الصهارة</h3>
            <p className="text-sm leading-7 text-[#c2c8d2]">{volcano.magmaCharacteristics}</p>
          </div>
          <div className="space-y-2 border-b border-white/[0.07] pb-6">
            <h3 className="text-lg font-bold text-[#faf6f0]">05. نمط الثوران النموذجي</h3>
            <p className="text-sm leading-7 text-[#c2c8d2]">{volcano.typicalEruptionStyle}</p>
          </div>
          <div className="space-y-2 border-b border-white/[0.07] pb-6">
            <h3 className="text-lg font-bold text-[#faf6f0]">06. المواد البركانية الشائعة</h3>
            <ul className="space-y-1.5 text-sm leading-7 text-[#c2c8d2]">
              {volcano.commonMaterials.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-3 h-1.5 w-1.5 rounded-full bg-[#f97316] shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Interactive Internal Parts Reference List */}
        <div className="mt-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-xl font-extrabold text-[#faf6f0]">
                مكونات التركيب الداخلي
              </h3>
              <p className="mt-1 text-sm text-[#9ca3af]">
                انقر على أي مكون لعرضه وتحديده مباشرةً داخل العرض المقطعي ثلاثي الأبعاد.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                handleExploreInternal();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-xs font-bold text-[#fb923c] hover:text-[#fdba74] cursor-pointer"
            >
              الانتقال إلى العرض المقطعي
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {volcano.internalParts.map((part) => (
              <button
                key={part.id}
                type="button"
                onClick={() => {
                  setViewMode('cutaway');
                  setShowMarkers(true);
                  setSelectedPart(part.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex flex-col items-start rounded-xl border border-white/[0.09] bg-[#11151f] p-4 text-right transition-colors hover:border-[#f97316]/60 cursor-pointer"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: part.color }}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-bold text-[#faf6f0]">{part.name}</span>
                </div>
                <p className="text-xs leading-relaxed text-[#a4abb8]">{part.functionText}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Scientific Facts & Real-World Examples */}
        <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.09] bg-[#11151f] p-6">
            <h3 className="text-lg font-extrabold text-[#faf6f0] mb-4">
              حقائق علمية مثيرة
            </h3>
            <ul className="space-y-3 text-sm leading-relaxed text-[#c6ccd6]">
              {volcano.scientificFacts.map((fact) => (
                <li key={fact} className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#fbbf24] shrink-0" aria-hidden="true" />
                  <span>{fact}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-[#11151f] p-6">
            <h3 className="text-lg font-extrabold text-[#faf6f0] mb-4">
              أمثلة حقيقية من حول العالم
            </h3>
            <div className="space-y-4">
              {volcano.examples.map((ex) => (
                <div
                  key={ex.name}
                  className="border-b border-white/[0.07] pb-3 last:border-b-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-[#faf6f0]">{ex.name}</span>
                    <span className="text-xs text-[#fb923c]">{ex.location}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#a4abb8]">{ex.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
