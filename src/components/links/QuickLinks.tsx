import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, LayoutGrid, X } from 'lucide-react';
import { links, projects, type QuickLink } from '@/data/quickLinks';

export default function QuickLinks() {
  const [showPortfolio, setShowPortfolio] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const closePortfolio = () => {
    setShowPortfolio(false);
    setNotice(null);
  };

  useEffect(() => {
    if (!showPortfolio) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPortfolio(false);
        setNotice(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showPortfolio]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2000);
    return () => clearTimeout(timer);
  }, [notice]);

  const iconContent = (link: QuickLink) => (
    <>
      <div className={`w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded-xl bg-gradient-to-br ${link.color} flex items-center justify-center group-hover:scale-110 transition-transform shadow-md`}>
        <link.icon className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white" />
      </div>
      <span className="text-[10px] sm:text-xs md:text-sm text-midnight-100 group-hover:text-white transition-colors font-serif">
        {link.name}
      </span>
      <ExternalLink className="w-2.5 h-2.5 text-midnight-400 group-hover:text-cyan-glow opacity-0 group-hover:opacity-100 transition-all" />
    </>
  );

  return (
    <>
      <div className="glass-card p-2.5 sm:p-3 md:p-4 glow-border h-full flex flex-col min-h-0">
        <h3 className="text-[10px] sm:text-xs md:text-sm font-semibold text-white mb-1.5 sm:mb-2 md:mb-3 flex items-center gap-1.5 sm:gap-2 font-serif flex-shrink-0">
          <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 md:w-5 md:h-5 text-cyan-glow" />
          快捷导航
        </h3>

        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 md:gap-3 flex-1 content-center">
          {links.map((link) =>
            link.action === 'portfolio' ? (
              <button
                key={link.name}
                type="button"
                onClick={() => setShowPortfolio(true)}
                className="group flex flex-col items-center gap-1 sm:gap-1.5 md:gap-2 p-1.5 sm:p-2 md:p-3 rounded-lg hover:bg-white/5 transition-all duration-300"
              >
                {iconContent(link)}
              </button>
            ) : (
              <a
                key={link.name}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col items-center gap-1 sm:gap-1.5 md:gap-2 p-1.5 sm:p-2 md:p-3 rounded-lg hover:bg-white/5 transition-all duration-300"
              >
                {iconContent(link)}
              </a>
            )
          )}
        </div>
      </div>

      {showPortfolio && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-midnight-950/70 backdrop-blur-sm animate-fade-in"
          onClick={closePortfolio}
          role="dialog"
          aria-modal="true"
          aria-label="作品集"
        >
          <div
            className="relative w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden rounded-xl bg-midnight-900/95 border border-white/10 shadow-[0_0_30px_rgba(0,240,255,0.15)] animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-4 border-b border-white/10 flex-shrink-0">
              <h3 className="text-sm sm:text-base md:text-lg font-semibold text-white flex items-center gap-2 font-serif">
                <LayoutGrid className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-glow" />
                作品集
              </h3>
              <button
                type="button"
                onClick={closePortfolio}
                aria-label="关闭"
                className="p-1.5 rounded-lg text-midnight-300 hover:text-cyan-glow hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {projects.map((project) => {
                  const content = (
                    <>
                      <div className={`w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-br ${project.color} flex items-center justify-center shadow-lg shadow-black/20 group-hover:scale-105 transition-transform`}>
                        <span className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-white leading-none select-none">
                          {project.icon}
                        </span>
                      </div>
                      <span className="text-xs sm:text-sm md:text-base text-white font-serif text-center leading-tight group-hover:text-cyan-glow transition-colors">
                        {project.name}
                      </span>
                      <div className="flex flex-wrap justify-center gap-1">
                        {project.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] text-midnight-300 bg-white/5 border border-white/5 font-mono"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </>
                  );

                  const itemClass =
                    'group flex flex-col items-center justify-start gap-2 sm:gap-2.5 p-3 sm:p-4 rounded-xl bg-white/[0.03] border border-white/5 hover:border-cyan-glow/30 hover:bg-white/[0.06] transition-all';

                  return project.pending ? (
                    <button
                      key={project.name}
                      type="button"
                      onClick={() => setNotice('待上线，敬请期待')}
                      className={itemClass}
                    >
                      {content}
                    </button>
                  ) : (
                    <a
                      key={project.name}
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={itemClass}
                    >
                      {content}
                    </a>
                  );
                })}
              </div>
            </div>

            {notice && (
              <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-midnight-950/90 border border-cyan-glow/30 text-[10px] sm:text-xs text-cyan-glow whitespace-nowrap shadow-[0_0_15px_rgba(0,240,255,0.2)] animate-fade-in">
                {notice}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
