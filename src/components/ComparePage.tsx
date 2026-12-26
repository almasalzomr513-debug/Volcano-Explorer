import { ArrowLeft, ArrowRight, Link2, Link2Off } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { COMPARISON_ROWS, VOLCANO_DATA, VOLCANO_ORDER } from '../data/volcanoes';
import type { CameraPreset, ViewMode, VolcanoType } from '../types/volcano';
import {
  type CameraPose,
  VolcanoViewport,
  type VolcanoViewportHandle,
} from './VolcanoViewport';

interface ComparePageProps {
  initialLeft?: VolcanoType;
  onBackHome: () => void;
  onOpenVolcano: (type: VolcanoType) => void;
}

export function ComparePage({
  initialLeft = 'shield',
  onBackHome,
  onOpenVolcano,
}: ComparePageProps) {
  const defaultRight: VolcanoType = initialLeft === 'composite' ? 'shield' : 'composite';
  const [leftType, setLeftType] = useState<VolcanoType>(initialLeft);
  const [rightType, setRightType] = useState<VolcanoType>(defaultRight);
  const [viewMode, setViewMode] = useState<ViewMode>('exterior');
  const [syncRotation, setSyncRotation] = useState(true);

  const leftRef = useRef<VolcanoViewportHandle | null>(null);
  const rightRef = useRef<VolcanoViewportHandle | null>(null);

  const leftDef = VOLCANO_DATA[leftType];
  const rightDef = VOLCANO_DATA[rightType];

  const handleLeftPose = useCallback(
    (pose: CameraPose) => {
      if (syncRotation) {
        rightRef.current?.applySyncedPose(pose);
      }
    },
    [syncRotation],
  );

  const handleRightPose = useCallback(
    (pose: CameraPose) => {
      if (syncRotation) {
        leftRef.current?.applySyncedPose(pose);
      }
    },
    [syncRotation],
  );

  const applyPresetBoth = (preset: CameraPreset) => {
    leftRef.current?.setCameraPreset(preset);
    rightRef.current?.setCameraPreset(preset);
  };

  return (
    <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      {/* Page Header */}
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#a4abb8] hover:text-[#fb923c] transition-colors cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>العودة إلى الرئيسية</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#faf6f0]">
            قارن بين البراكين
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#a4abb8] leading-relaxed">
            اختر نوعين مختلفين لمقارنة شكلهما الهندسي وتركيبهما الداخلي ولزوجة صهارتهما وسلوك ثورانهما جنباً إلى جنب.
          </p>
        </div>

        {/* Shared Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#11151f] p-1">
            <button
              type="button"
              onClick={() => setViewMode('exterior')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                viewMode === 'exterior'
                  ? 'bg-[#f97316] text-white'
                  : 'text-[#c2c8d2] hover:text-white'
              }`}
            >
              خارجي
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cutaway')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                viewMode === 'cutaway'
                  ? 'bg-[#f97316] text-white'
                  : 'text-[#c2c8d2] hover:text-white'
              }`}
            >
              عرض مقطعي
            </button>
            <button
              type="button"
              onClick={() => setViewMode('interior')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                viewMode === 'interior'
                  ? 'bg-[#f97316] text-white'
                  : 'text-[#c2c8d2] hover:text-white'
              }`}
            >
              داخلي
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSyncRotation((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              syncRotation
                ? 'border-[#f97316]/60 bg-[#f97316]/15 text-[#fdba74]'
                : 'border-white/12 bg-[#11151f] text-[#b5bcc8]'
            }`}
          >
            {syncRotation ? (
              <Link2 className="h-3.5 w-3.5" />
            ) : (
              <Link2Off className="h-3.5 w-3.5" />
            )}
            <span>{syncRotation ? 'الدوران متزامن' : 'مزامنة الدوران'}</span>
          </button>

          <button
            type="button"
            onClick={() => applyPresetBoth('side')}
            className="rounded-xl border border-white/12 bg-[#11151f] px-3 py-2 text-xs font-bold text-[#d1d5db] hover:border-white/25 whitespace-nowrap cursor-pointer"
          >
            عرض جانبي
          </button>
          <button
            type="button"
            onClick={() => applyPresetBoth('top')}
            className="rounded-xl border border-white/12 bg-[#11151f] px-3 py-2 text-xs font-bold text-[#d1d5db] hover:border-white/25 whitespace-nowrap cursor-pointer"
          >
            من الأعلى
          </button>
          <button
            type="button"
            onClick={() => applyPresetBoth('default')}
            className="rounded-xl border border-white/12 bg-[#11151f] px-3 py-2 text-xs font-bold text-[#d1d5db] hover:border-white/25 whitespace-nowrap cursor-pointer"
          >
            إعادة ضبط
          </button>
        </div>
      </div>

      {/* Side-by-Side 3D Viewports */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Volcano A */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#11151f]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
            <select
              value={leftType}
              onChange={(e) => setLeftType(e.target.value as VolcanoType)}
              aria-label="اختيار البركان الأول"
              className="rounded-lg border border-white/15 bg-[#0b0e14] px-3 py-1.5 text-sm font-bold text-[#faf6f0] focus:border-[#f97316] focus:outline-none"
            >
              {VOLCANO_ORDER.map((t) => (
                <option key={t} value={t}>
                  {VOLCANO_DATA[t].name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onOpenVolcano(leftType)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#fb923c] hover:text-[#fdba74] whitespace-nowrap cursor-pointer"
            >
              <span>استكشف البركان</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="relative h-[340px] sm:h-[400px] w-full bg-[#0b0e14]">
            <VolcanoViewport
              ref={leftRef}
              volcanoType={leftType}
              viewMode={viewMode}
              showMarkers={false}
              compact={true}
              onCameraPoseChange={handleLeftPose}
            />
          </div>
        </div>

        {/* Volcano B */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#11151f]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
            <select
              value={rightType}
              onChange={(e) => setRightType(e.target.value as VolcanoType)}
              aria-label="اختيار البركان الثاني"
              className="rounded-lg border border-white/15 bg-[#0b0e14] px-3 py-1.5 text-sm font-bold text-[#faf6f0] focus:border-[#f97316] focus:outline-none"
            >
              {VOLCANO_ORDER.map((t) => (
                <option key={t} value={t}>
                  {VOLCANO_DATA[t].name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onOpenVolcano(rightType)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#fb923c] hover:text-[#fdba74] whitespace-nowrap cursor-pointer"
            >
              <span>استكشف البركان</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="relative h-[340px] sm:h-[400px] w-full bg-[#0b0e14]">
            <VolcanoViewport
              ref={rightRef}
              volcanoType={rightType}
              viewMode={viewMode}
              showMarkers={false}
              compact={true}
              onCameraPoseChange={handleRightPose}
            />
          </div>
        </div>
      </div>

      {/* Scientific Comparison Matrix */}
      <section className="mt-10 overflow-hidden rounded-2xl border border-white/[0.1] bg-[#11151f]">
        <div className="border-b border-white/[0.08] px-6 py-4">
          <h2 className="text-lg font-extrabold text-[#faf6f0]">
            جدول المقارنة العلمية
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] bg-white/[0.02] text-xs font-bold text-[#a4abb8]">
                <th className="w-[22%] px-6 py-3.5">وجه المقارنة</th>
                <th className="w-[39%] px-6 py-3.5 text-[#faf6f0]">{leftDef.name}</th>
                <th className="w-[39%] px-6 py-3.5 text-[#faf6f0]">{rightDef.name}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {COMPARISON_ROWS.map((row) => {
                const leftScore = row.getScore?.(leftDef);
                const rightScore = row.getScore?.(rightDef);
                return (
                  <tr key={row.key} className="hover:bg-white/[0.015]">
                    <td className="px-6 py-4 font-bold text-[#fdba74] align-top">
                      {row.label}
                    </td>
                    <td className="px-6 py-4 text-[#d6dce6] align-top">
                      <div>{row.getValue(leftDef)}</div>
                      {leftScore !== undefined && (
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-1.5 flex-1 max-w-[180px] overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-[#f97316]"
                              style={{ width: `${leftScore}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono tabular-nums text-[#9ca3af]">
                            {leftScore}%
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-[#d6dce6] align-top">
                      <div>{row.getValue(rightDef)}</div>
                      {rightScore !== undefined && (
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-1.5 flex-1 max-w-[180px] overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-[#f59e0b]"
                              style={{ width: `${rightScore}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono tabular-nums text-[#9ca3af]">
                            {rightScore}%
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
