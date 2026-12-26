import { ArrowLeft, Compass, GitCompare, Layers } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { VOLCANO_DATA, VOLCANO_ORDER } from '../data/volcanoes';
import { renderVolcanoPreviews } from '../scene/previewRenderer';
import type { ViewMode, VolcanoType } from '../types/volcano';
import { VolcanoViewport, type VolcanoViewportHandle } from './VolcanoViewport';

interface HomePageProps {
  onOpenVolcano: (type: VolcanoType) => void;
  onOpenCompare: () => void;
}

export function HomePage({ onOpenVolcano, onOpenCompare }: HomePageProps) {
  const [heroType, setHeroType] = useState<VolcanoType>('composite');
  const [heroMode, setHeroMode] = useState<ViewMode>('cutaway');
  const [previews, setPreviews] = useState<Partial<Record<VolcanoType, string>>>({});
  const heroViewportRef = useRef<VolcanoViewportHandle | null>(null);

  useEffect(() => {
    let active = true;
    renderVolcanoPreviews().then((urls) => {
      if (active) setPreviews(urls);
    });
    return () => {
      active = false;
    };
  }, []);

  const scrollToTypes = () => {
    document.getElementById('volcano-types')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="min-h-[calc(100vh-4rem)]">
      {/* ── HERO SECTION: Interactive 3D Volcano Centerpiece ── */}
      <section className="relative overflow-hidden border-b border-white/[0.08] bg-[radial-gradient(ellipse_at_25%_35%,rgba(249,115,22,0.14),transparent_58%),radial-gradient(ellipse_at_80%_75%,rgba(30,58,95,0.20),transparent_55%),#0b0e14]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:py-12">
          {/* Text Column */}
          <div className="lg:col-span-5 flex flex-col items-start text-right z-10">
            <p className="text-xs font-medium text-[#fb923c] tracking-wide mb-3">
              مختبر الجيولوجيا والكيمياء الافتراضي
              <span className="mx-2 text-white/30" aria-hidden="true">
                ·
              </span>
              أربعة نماذج ثلاثية الأبعاد
            </p>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.2] text-[#faf6f0] max-w-xl">
              مختبر البراكين التفاعلي
            </h1>

            <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#c6ccd6] max-w-lg">
              استكشف عالم البراكين، واكتشف تكوينها وأنواعها وآلية ثورانها من خلال تجربة ثلاثية الأبعاد.
            </p>

            <p className="mt-3 text-sm leading-relaxed text-[#949cab] max-w-lg">
              قم بتدوير النماذج في جميع الاتجاهات، وافتح المقطع الداخلي لفحص غرفة الصهارة والقنوات البركانية، ثم شغّل محاكاة الثوران وفق خصائص كل نوع.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToTypes}
                className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold lava-btn cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fbbf24]"
              >
                <span>ابدأ الاستكشاف</span>
                <ArrowLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onOpenCompare}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-bold text-[#f3efe9] hover:border-[#f97316]/60 hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <GitCompare className="h-4 w-4 text-[#fb923c]" />
                <span>قارن بين البراكين</span>
              </button>
            </div>

            {/* Subtle unboxed educational highlights */}
            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.08] pt-5 text-xs text-[#a4abb8]">
              <span>تدوير وتكبير حر 360°</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>عرض مقطعي للتركيب الداخلي</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>محاكاة علمية للثوران</span>
            </div>
          </div>

          {/* Interactive 3D Hero Stage */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="relative h-[400px] sm:h-[460px] lg:h-[520px] w-full overflow-hidden rounded-2xl border border-white/[0.11] bg-[#0b0e14] shadow-[0_24px_64px_rgba(0,0,0,0.58)]">
              <VolcanoViewport
                ref={heroViewportRef}
                volcanoType={heroType}
                viewMode={heroMode}
                showMarkers={false}
                autoRotateInitial={true}
              />

              {/* Subtle top-right active model label */}
              <div className="pointer-events-none absolute top-4 right-4 z-10 rounded-lg bg-[#0b0e14]/82 border border-white/12 px-3 py-1.5 text-right">
                <div className="text-sm font-bold text-[#f3efe9]">
                  {VOLCANO_DATA[heroType].name}
                </div>
                <div className="text-[11px] text-[#a4abb8]">
                  اسحب للتدوير · مرّر للتكبير والتصغير
                </div>
              </div>

              {/* Clean bottom controls overlay to switch hero volcano & cutaway */}
              <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#0d111a]/92 border border-white/12 p-1">
                  {VOLCANO_ORDER.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setHeroType(type)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        heroType === type
                          ? 'bg-[#f97316] text-white'
                          : 'text-[#c2c8d2] hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {VOLCANO_DATA[type].name.replace(' (الطبقي)', '')}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setHeroMode((m) => (m === 'cutaway' ? 'exterior' : 'cutaway'))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      heroMode === 'cutaway'
                        ? 'bg-[#f97316]/20 border-[#f97316]/60 text-[#fdba74]'
                        : 'bg-[#0d111a]/92 border-white/12 text-[#d4dae3] hover:border-white/30'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{heroMode === 'cutaway' ? 'التركيب الخارجي' : 'عرض مقطعي'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenVolcano(heroType)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d111a]/92 border border-white/15 px-3 py-2 text-xs font-bold text-[#f3efe9] hover:border-[#f97316] hover:text-[#fdba74] whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>فتح النموذج</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── VOLCANO TYPES SECTION: 4 Distinct Procedural 3D Models ── */}
      <section id="volcano-types" className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
        <div className="mb-10 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-[#fb923c] mb-2">
              المجموعة التعليمية الرئيسية
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#faf6f0]">
              أنواع البراكين الأربعة
            </h2>
            <p className="mt-2 max-w-2xl text-sm sm:text-base text-[#a4abb8] leading-relaxed">
              لكل بركان شكل هندسي ونمط ثوران وتركيب كيميائي مميز يعتمد على نسبة السيليكا ولزوجة الصهارة وكمية الغازات المحبوسة.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCompare}
            className="self-start md:self-auto inline-flex items-center gap-2 text-sm font-bold text-[#fb923c] hover:text-[#fdba74] transition-colors cursor-pointer whitespace-nowrap"
          >
            <GitCompare className="h-4 w-4" />
            <span>قارن بين نوعين جنباً إلى جنب</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {VOLCANO_ORDER.map((type, idx) => {
            const volcano = VOLCANO_DATA[type];
            const previewUrl = previews[type];
            return (
              <article
                key={type}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#11151f] transition-colors hover:border-[#f97316]/50"
              >
                {/* Real 3D Preview Container */}
                <button
                  type="button"
                  onClick={() => onOpenVolcano(type)}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-[#0b0e14] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
                  aria-label={`استكشف ${volcano.name}`}
                >
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={`معاينة ثلاثية الأبعاد لنموذج ${volcano.name}`}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_60%,rgba(249,115,22,0.18),transparent_65%),#0b0e14] px-6 text-center">
                      <span className="text-sm font-bold text-[#d5dbe4]">
                        جارٍ تجهيز المعاينة ثلاثية الأبعاد...
                      </span>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#11151f] via-transparent to-transparent opacity-80" />
                  <span className="absolute bottom-3 right-4 text-xs font-medium text-[#e7e2da] tabular-nums">
                    {`0${idx + 1}. ${volcano.metrics.slopeAngle} ميل`}
                  </span>
                </button>

                {/* Card Content */}
                <div className="flex flex-1 flex-col p-6">
                  <div className="text-xs text-[#a4abb8] flex flex-wrap items-center gap-x-2 gap-y-1 mb-2">
                    <span>{volcano.metrics.viscosityLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">سيليكا {volcano.metrics.silicaRange}</span>
                    <span aria-hidden="true">·</span>
                    <span>{volcano.metrics.explosivityLabel}</span>
                  </div>

                  <h3 className="text-xl font-extrabold text-[#faf6f0] group-hover:text-[#fdba74] transition-colors">
                    {volcano.name}
                  </h3>

                  <p className="mt-2.5 text-sm leading-relaxed text-[#b2b9c5] flex-1">
                    {volcano.shortDescription}
                  </p>

                  {/* Mini scientific bars */}
                  <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/[0.08] pt-4 text-xs">
                    <div>
                      <div className="flex items-center justify-between text-[#a4abb8] mb-1.5">
                        <span>اللزوجة</span>
                        <span className="tabular-nums text-[#f3efe9] font-medium">
                          {volcano.metrics.viscosityScore}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full bg-[#f59e0b]"
                          style={{ width: `${volcano.metrics.viscosityScore}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[#a4abb8] mb-1.5">
                        <span>الشدة الانفجارية</span>
                        <span className="tabular-nums text-[#f3efe9] font-medium">
                          {volcano.metrics.explosivityScore}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full bg-[#f97316]"
                          style={{ width: `${volcano.metrics.explosivityScore}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between">
                    <span className="text-xs text-[#949cab] truncate max-w-[60%]">
                      مثال: {volcano.examples[0].name.split('(')[0].trim()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenVolcano(type)}
                      className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold lava-btn whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>استكشف البركان</span>
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ── COMPARISON INVITATION BAND ── */}
      <section className="mx-auto max-w-[1440px] px-4 pb-20 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-6 rounded-2xl border border-white/[0.1] bg-[radial-gradient(ellipse_at_85%_50%,rgba(249,115,22,0.12),transparent_55%),#11151f] p-8 md:flex-row md:items-center md:justify-between lg:p-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#fb923c] mb-2">
              مختبر المقارنة العلمية
            </p>
            <h2 className="text-2xl font-extrabold text-[#faf6f0]">
              قارن بين أي بركانين وجهاً لوجه
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#b2b9c5] leading-relaxed">
              ضع نموذجين ثلاثيي الأبعاد جنباً إلى جنب مع تزامن الدوران، وقارن مباشرة بين الشكل والانحدار ولزوجة الصهارة وطبيعة الثوران والتركيب الداخلي.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCompare}
            className="self-start md:self-auto inline-flex items-center gap-2 rounded-xl border border-[#f97316]/60 bg-[#f97316]/15 px-6 py-3 text-sm font-bold text-[#ffedd5] hover:bg-[#f97316] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitCompare className="h-4 w-4" />
            <span>قارن بين البراكين</span>
          </button>
        </div>
      </section>
    </main>
  );
}
