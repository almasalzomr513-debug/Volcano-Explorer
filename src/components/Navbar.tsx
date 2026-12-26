import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type RoutePage = 'home' | 'explorer' | 'compare';

interface NavbarProps {
  currentPage: RoutePage;
  onNavigate: (page: RoutePage) => void;
  onScrollToTypes: () => void;
  onStartExploring: () => void;
}

export function Navbar({
  currentPage,
  onNavigate,
  onScrollToTypes,
  onStartExploring,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (action: () => void) => {
    setMobileOpen(false);
    action();
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-white/[0.08] bg-[#0b0e14]/95">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-10">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleLink(() => onNavigate('home'))}
          className="text-lg font-extrabold tracking-tight text-[#f3efe9] hover:text-[#fb923c] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] rounded"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          مختبر البراكين التفاعلي
        </button>

        {/* Zone 2: Clean single-line nav links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#b5bcc8]"
        >
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              currentPage === 'home'
                ? 'text-[#fff7ed] border-[#f97316]'
                : 'border-transparent hover:text-[#f3efe9]'
            }`}
          >
            الرئيسية
          </button>
          <button
            type="button"
            onClick={onScrollToTypes}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-[#f3efe9] transition-colors cursor-pointer"
          >
            أنواع البراكين
          </button>
          <button
            type="button"
            onClick={() => onNavigate('explorer')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              currentPage === 'explorer'
                ? 'text-[#fff7ed] border-[#f97316]'
                : 'border-transparent hover:text-[#f3efe9]'
            }`}
          >
            المستكشف ثلاثي الأبعاد
          </button>
          <button
            type="button"
            onClick={() => onNavigate('compare')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              currentPage === 'compare'
                ? 'text-[#fff7ed] border-[#f97316]'
                : 'border-transparent hover:text-[#f3efe9]'
            }`}
          >
            قارن بين البراكين
          </button>
        </nav>

        {/* Zone 3: Single primary action + mobile menu button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartExploring}
            className="hidden sm:inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-bold lava-btn whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fbbf24]"
          >
            ابدأ الاستكشاف
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 text-[#f3efe9] hover:bg-white/5 cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden border-b border-white/10 bg-[#0e121a] px-4 py-4 shadow-2xl">
          <nav className="flex flex-col gap-2 text-sm font-medium">
            <button
              type="button"
              onClick={() => handleLink(() => onNavigate('home'))}
              className={`rounded-lg px-3 py-2.5 text-right cursor-pointer ${
                currentPage === 'home'
                  ? 'bg-[#f97316]/15 text-[#fb923c] font-bold'
                  : 'text-[#d1d5db] hover:bg-white/5'
              }`}
            >
              الرئيسية
            </button>
            <button
              type="button"
              onClick={() => handleLink(onScrollToTypes)}
              className="rounded-lg px-3 py-2.5 text-right text-[#d1d5db] hover:bg-white/5 cursor-pointer"
            >
              أنواع البراكين
            </button>
            <button
              type="button"
              onClick={() => handleLink(() => onNavigate('explorer'))}
              className={`rounded-lg px-3 py-2.5 text-right cursor-pointer ${
                currentPage === 'explorer'
                  ? 'bg-[#f97316]/15 text-[#fb923c] font-bold'
                  : 'text-[#d1d5db] hover:bg-white/5'
              }`}
            >
              المستكشف ثلاثي الأبعاد
            </button>
            <button
              type="button"
              onClick={() => handleLink(() => onNavigate('compare'))}
              className={`rounded-lg px-3 py-2.5 text-right cursor-pointer ${
                currentPage === 'compare'
                  ? 'bg-[#f97316]/15 text-[#fb923c] font-bold'
                  : 'text-[#d1d5db] hover:bg-white/5'
              }`}
            >
              قارن بين البراكين
            </button>
            <button
              type="button"
              onClick={() => handleLink(onStartExploring)}
              className="mt-2 rounded-lg px-4 py-2.5 text-center font-bold lava-btn cursor-pointer"
            >
              ابدأ الاستكشاف
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
