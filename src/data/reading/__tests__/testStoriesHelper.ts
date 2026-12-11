import n5StoriesJson from '../../../../public/data/reading/v1/n5_stories.json';
import n4StoriesJson from '../../../../public/data/reading/v1/n4_stories.json';
import n3StoriesJson from '../../../../public/data/reading/v1/n3_stories.json';
import n2StoriesJson from '../../../../public/data/reading/v1/n2_stories.json';
import n1StoriesJson from '../../../../public/data/reading/v1/n1_stories.json';

export const n5Stories = n5StoriesJson;
export const n4Stories = n4StoriesJson;
export const n3Stories = n3StoriesJson;
export const n2Stories = n2StoriesJson;
export const n1Stories = n1StoriesJson;
export const allStories = [
  ...n5Stories,
  ...n4Stories,
  ...n3Stories,
  ...n2Stories,
  ...n1Stories,
];

export function getStoryById(storyId: string) {
  if (!storyId) return null;
  return allStories.find((s) => s.id === storyId) || null;
}
