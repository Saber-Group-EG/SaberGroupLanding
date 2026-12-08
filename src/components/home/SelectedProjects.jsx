import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { useHomeCopy } from '../../i18n/hooks/useHomeCopy';
import { useTranslation } from '../../i18n/hooks/useTranslation';
import { selectPublishedProjects } from '../../store/slices/projectsSlice';

// Shown in this order; everything on the cards comes from the projects themselves.
const LATEST_SLUGS = [
  'dessert-portraits',
  'contrast-summer-dress-photoshoot',
  'chocolate-nuts-photography',
  'spotlight-fashion-photography',
];

export const SelectedProjects = ({
  onViewAllProjects,
}) => {
  const copy = useHomeCopy();
  const { isArabic } = useTranslation();
  const navigate = useNavigate();
  const published = useSelector(selectPublishedProjects);
  const [selectedFilter, setSelectedFilter] = useState('all');

  const projects = useMemo(() => {
    const t = (en, ar) => (isArabic ? ar || en : en || ar);
    return LATEST_SLUGS
      .map((slug) => published.find((p) => p.slug === slug))
      .filter(Boolean)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        title: t(p.titleEn, p.titleAr),
        category: t(p.categoryNameEn, p.categoryNameAr),
        categoryKey: p.categoryId || p.categoryNameEn,
        coverImage: p.coverImage,
      }));
  }, [published, isArabic]);

  // "All" plus each category the cards actually have.
  const categories = useMemo(() => {
    const list = [copy.selectedProjects.categories.find((c) => c.id === 'all')];
    projects.forEach((p) => {
      if (p.category && !list.some((c) => c.id === p.categoryKey)) list.push({ id: p.categoryKey, label: p.category });
    });
    return list;
  }, [projects, copy]);

  const filteredProjects = selectedFilter === 'all'
    ? projects
    : projects.filter((p) => p.categoryKey === selectedFilter);

  return (
    <section id="portfolio" className="py-24 bg-[#f8f9fa] border-b border-neutral-200/80 scroll-mt-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">

        {/* Header Layout — row only at lg+: at md the pills + button were
            wider than the container and forced the page into horizontal scroll */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-12">
          <div>
            <div className="text-neutral-400 font-bold text-xs tracking-[0.25em] uppercase mb-2">
              {copy.selectedProjects.eyebrow}
            </div>
            <h2 className="text-[#111315] font-black text-4xl sm:text-5xl tracking-tight uppercase leading-[1.05]">
              {copy.selectedProjects.heading.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </h2>
            <div className="w-8 h-1 bg-[#E5192D] my-4 rounded-full" />
            <p className="text-neutral-500 text-sm max-w-md">
              {copy.selectedProjects.intro}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center flex-wrap gap-4">
            {/* Category Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white border border-neutral-200 rounded-full shadow-xs">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedFilter(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    selectedFilter === cat.id
                      ? 'bg-neutral-900 text-white shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* View All Projects Button */}
            <button
              onClick={onViewAllProjects}
              className="group inline-flex items-center gap-2.5 px-6 py-2.5 rounded-full border border-neutral-800 hover:border-black hover:bg-neutral-900 hover:text-white text-neutral-900 font-bold text-xs tracking-wider uppercase transition-all duration-200 cursor-pointer whitespace-nowrap"
            >
              <span>{copy.selectedProjects.viewAll}</span>
              <ArrowRight className="w-4 h-4 ltr:group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        {/* 4-Column Projects Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredProjects.map((project) => {
            return (
              <div
                key={project.id}
                onClick={() => navigate(`/portfolio/${project.slug}`)}
                className="group bg-white rounded-xl overflow-hidden border border-neutral-200/80 shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col"
              >
                {/* Project Image Area (4:5, the shape of the covers, so nothing is cropped) */}
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-neutral-900">
                  {/* Portrait covers crop from near the top; square or wide ones stay centred. */}
                  <img
                    src={project.coverImage}
                    alt={project.title}
                    loading="lazy"
                    decoding="async"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (img.naturalHeight > img.naturalWidth * 1.1) img.style.objectPosition = '50% 20%';
                    }}
                    className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />
                  {/* Subtle scrim hover */}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none" />
                </div>

                {/* Bottom Card Info & Action Arrow */}
                <div className="relative z-[1] -mt-0.5 flex-1 p-5 flex items-center justify-between border-t border-neutral-100 bg-white">
                  <div>
                    <h3 className="text-[#111315] font-bold text-base tracking-tight group-hover:text-[#E5192D] transition-colors">
                      {project.title}
                    </h3>
                    <p className="text-neutral-400 text-xs font-medium mt-0.5">
                      {project.category}
                    </p>
                  </div>

                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 group-hover:text-white group-hover:bg-[#E5192D] transition-all flex-shrink-0">
                    <ChevronRight className="w-4 h-4 ltr:group-hover:translate-x-0.5 rtl:-rotate-180 rtl:group-hover:-translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
