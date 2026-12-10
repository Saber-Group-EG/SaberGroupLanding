import { getProxiedCoverUrl } from '../../utils/imageProxy';

// Story groups store no project reference of their own: only individual
// materials may carry a `projectId` (groups assembled from a project picker).
// The link is therefore resolved here, without touching the API, by matching
// the group's original media URLs against the projects' media URLs.

const normalizeUrl = (value) =>
  typeof value === 'string' ? value.trim().toLowerCase() : '';

const normalizeTitle = (value) =>
  String(value || '')
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const addUrl = (urls, value) => {
  const url = normalizeUrl(value);
  if (url) urls.add(url);
};

// `projects` are the transformed entries from projectsSlice, so every media
// URL they hold is already normalized into photos/videos/mainCover.
export const buildProjectIndexes = (projects) => {
  const byUrl = new Map();
  const byId = new Map();

  projects.forEach((project) => {
    byId.set(project.id, project);

    const urls = new Set();
    (project.photos || []).forEach((photo) => {
      addUrl(urls, photo.url);
      addUrl(urls, photo.thumbnail);
    });
    (project.videos || []).forEach((video) => {
      addUrl(urls, video.url);
      addUrl(urls, video.thumbnail);
    });
    addUrl(urls, project.mainCover);
    addUrl(urls, project.fullMainCover);

    urls.forEach((url) => {
      const entries = byUrl.get(url);
      if (entries) entries.push(project);
      else byUrl.set(url, [project]);
    });
  });

  return { byUrl, byId };
};

// The material `projectId` that appears most often; a multi-project group is
// attributed to the project that contributed most of its material.
const pinnedProjectId = (materials) => {
  const tally = new Map();
  materials.forEach((material) => {
    if (!material?.projectId) return;
    tally.set(material.projectId, (tally.get(material.projectId) || 0) + 1);
  });

  let pinned = null;
  let best = 0;
  tally.forEach((count, id) => {
    if (count > best) {
      best = count;
      pinned = id;
    }
  });
  return pinned;
};

export const resolveStoryGroupProject = (group, projectIndexes) => {
  const { byUrl, byId } = projectIndexes;
  if (byId.size === 0) return null;

  const materials = group.materials || [];
  const pinned = pinnedProjectId(materials);
  const pinnedProject = pinned ? byId.get(pinned) : null;
  if (pinnedProject) return pinnedProject;

  const urls = new Set();
  materials.forEach((material) => addUrl(urls, material.url));
  if (urls.size === 0) return null;

  const scores = new Map();
  urls.forEach((url) => {
    (byUrl.get(url) || []).forEach((project) => {
      scores.set(project.id, (scores.get(project.id) || 0) + 1);
    });
  });

  // Most shared media wins. An exact title match settles the ambiguous case
  // where a group reuses material that legitimately lives in two projects.
  const groupTitle = normalizeTitle(group.titleEn || group.titleAr);
  let best = null;

  scores.forEach((score, id) => {
    const project = byId.get(id);
    if (!project) return;
    const titleMatches = normalizeTitle(project.titleEn || project.titleAr) === groupTitle;

    if (
      !best ||
      score > best.score ||
      (score === best.score && titleMatches && !best.titleMatches)
    ) {
      best = { project, score, titleMatches };
    }
  });

  return best ? best.project : null;
};

// mainCover is the original URL; coverImage is already proxied by the slice, so
// it is only used as-is to avoid wrapping a proxy inside a proxy.
export const projectCardImage = (project) => {
  if (project?.mainCover) return getProxiedCoverUrl(project.mainCover, { width: 400, quality: 60 });
  return project?.coverImage || '';
};

export const projectAvatarImage = (project) => {
  if (project?.mainCover) return getProxiedCoverUrl(project.mainCover, { width: 96, quality: 60 });
  return project?.coverImage || '';
};
