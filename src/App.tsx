import { useState } from 'react';
import { ComparePage } from './components/ComparePage';
import { ExplorerPage } from './components/ExplorerPage';
import { HomePage } from './components/HomePage';
import { Navbar, type RoutePage } from './components/Navbar';
import type { VolcanoType } from './types/volcano';

export default function App() {
  const [page, setPage] = useState<RoutePage>('home');
  const [activeVolcano, setActiveVolcano] = useState<VolcanoType>('composite');
  const [compareLeft, setCompareLeft] = useState<VolcanoType>('shield');

  const navigate = (nextPage: RoutePage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openVolcano = (type: VolcanoType) => {
    setActiveVolcano(type);
    setPage('explorer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCompare = (left?: VolcanoType) => {
    if (left) setCompareLeft(left);
    setPage('compare');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToTypes = () => {
    if (page !== 'home') {
      setPage('home');
      window.setTimeout(() => {
        document
          .getElementById('volcano-types')
          ?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document
        .getElementById('volcano-types')
        ?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#0b0e14] text-[#f3efe9]">
      <Navbar
        currentPage={page}
        onNavigate={navigate}
        onScrollToTypes={scrollToTypes}
        onStartExploring={scrollToTypes}
      />

      <div className="flex-1">
        {page === 'home' && (
          <HomePage
            onOpenVolcano={openVolcano}
            onOpenCompare={() => openCompare()}
          />
        )}

        {page === 'explorer' && (
          <ExplorerPage
            volcanoType={activeVolcano}
            onChangeVolcano={(t) => setActiveVolcano(t)}
            onBackHome={() => navigate('home')}
            onOpenCompare={(left) => openCompare(left)}
          />
        )}

        {page === 'compare' && (
          <ComparePage
            initialLeft={compareLeft}
            onBackHome={() => navigate('home')}
            onOpenVolcano={openVolcano}
          />
        )}
      </div>

      <footer className="border-t border-white/[0.08] bg-[#090c11]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-6 text-xs text-[#8d95a3] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-[#d1d5db]">مختبر البراكين التفاعلي</span>
            <span aria-hidden="true">·</span>
            <span>
              نماذج تعليمية ثلاثية الأبعاد لمحاكاة الثوران البركاني وليست تنبؤات دقيقة لثورانات حقيقية.
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="hover:text-[#f3efe9] transition-colors cursor-pointer"
            >
              الرئيسية
            </button>
            <button
              type="button"
              onClick={() => openCompare()}
              className="hover:text-[#f3efe9] transition-colors cursor-pointer"
            >
              قارن بين البراكين
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
