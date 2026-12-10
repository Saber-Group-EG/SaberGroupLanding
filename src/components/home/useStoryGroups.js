import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  getStoryGroups,
  selectAllStoryGroups,
  selectStoryGroupsLoading,
  selectStoryGroupsError,
} from '../../store/slices/storyGroupsSlice';
import { selectPublishedProjects } from '../../store/slices/projectsSlice';
import { useHomeCopy } from '../../i18n/hooks/useHomeCopy';
import { useTranslation } from '../../i18n/hooks/useTranslation';
import {
  buildProjectIndexes,
  projectAvatarImage,
  projectCardImage,
  resolveStoryGroupProject,
} from './storyGroupProject';

export const useStoryGroups = () => {
  const dispatch = useDispatch();
  const { isArabic } = useTranslation();
  const copy = useHomeCopy();
  const groups = useSelector(selectAllStoryGroups);
  const projects = useSelector(selectPublishedProjects);
  const loading = useSelector(selectStoryGroupsLoading);
  const error = useSelector(selectStoryGroupsError);

  // Mount-time fetch; repeat mounts (route returns) reuse the slice cache
  // instead of re-downloading the group metadata.
  useEffect(() => {
    dispatch(getStoryGroups());
  }, [dispatch]);

  const projectIndexes = useMemo(() => buildProjectIndexes(projects), [projects]);

  const localizedGroups = useMemo(() => {
    const reelLabel = copy.storyGroups.reelLabel;

    return groups.map((group) => {
      const groupTitle = isArabic
        ? group.titleAr || group.titleEn
        : group.titleEn || group.titleAr;
      const subtitle = isArabic
        ? group.subtitleAr || group.subtitleEn
        : group.subtitleEn || group.subtitleAr;
      const firstMaterial = group.materials && group.materials[0];

      // The card stands for the project the group was assembled from: its name
      // and cover replace the group's own ones when the link can be resolved.
      const project = resolveStoryGroupProject(group, projectIndexes);
      const projectTitle = project
        ? (isArabic
            ? project.titleAr || project.titleEn
            : project.titleEn || project.titleAr)
        : '';
      const title = projectTitle || groupTitle || '';

      const materialThumbnail =
        (firstMaterial && firstMaterial.thumbnail) ||
        group.coverImage ||
        (firstMaterial && firstMaterial.imageUrl) ||
        '';

      return {
        id: group.id,
        title,
        subtitle: subtitle || '',
        // The viewer caption line: story groups carry no long description, so
        // the subtitle doubles as the text under the spotlight label.
        description: subtitle || '',
        category: subtitle || reelLabel,
        avatarImage: project ? projectAvatarImage(project) : group.avatarImage || '',
        thumbnail: project ? projectCardImage(project) : materialThumbnail,
        fallbackThumbnail: project ? group.coverImage || materialThumbnail : group.coverImage || '',
        projectSlug: project ? project.slug : '',
        videosCount: group.videosCount,
        photosCount: group.photosCount,
        materials: (group.materials || []).map((material) => ({
          id: material.id,
          type: material.type === 'photo' ? 'photo' : 'video',
          videoUrl: material.videoUrl || '',
          storyVideoUrl: material.storyVideoUrl || material.videoUrl || '',
          imageUrl: material.imageUrl || '',
          thumbnail: material.thumbnail || '',
          fallbackThumbnail: material.fallbackThumbnail || group.coverImage || '',
          // Kept so the viewer resolves the same project this card links to.
          projectId: material.projectId || '',
          projectSlug: project ? project.slug : '',
          description:
            (isArabic
              ? material.captionAr || material.caption
              : material.caption || material.captionAr) || '',
        })),
      };
    });
  }, [groups, projectIndexes, isArabic, copy]);

  return { groups: localizedGroups, loading, error };
};
