import type { MarkdownInstance } from 'astro';
import { assessment } from './curriculum/assessment';
import { foundations, codeAudit, binary } from './curriculum/software';
import { detection, ics } from './curriculum/defense';
import { hardware } from './curriculum/hardware';
import type { Chapter } from './curriculum/types';

export const site = {
  name: '安全手记',
  description: '中文网络安全知识库，涵盖渗透测试、网络与系统基础、代码审计、二进制逆向、检测响应、工控和硬件无线安全。',
};

export const chapters: Chapter[] = [assessment, foundations, codeAudit, binary, detection, ics, hardware];

const chapterBranches = chapters.flatMap((chapter) =>
  ('stages' in chapter ? chapter.stages : [chapter]).map((branch) => ({ chapter, branch })),
);

const branches = chapterBranches.map(({ branch }) => branch);

interface PostMeta {
  title: string;
  description: string;
  date: string;
  category: string;
  topic: string;
  minutes: number;
  tags: string[];
}

export const readingOrder = Object.entries(
  import.meta.glob<MarkdownInstance<PostMeta>>('../posts/*.md', { eager: true }),
).map(([path, entry]) => {
  const slug = path.split('/').at(-1)!.replace(/\.md$/, '');
  const location = chapterBranches.find(({ branch }) => branch.id === entry.frontmatter.category);
  const topicIndex = location?.branch.topics.findIndex((topic) => topic.title === entry.frontmatter.topic) ?? -1;
  if (!location || topicIndex < 0) {
    throw new Error(`请在 src/lib/blog.ts 中定义文章 ${slug} 对应的分类与主题`);
  }
  return { ...entry, ...entry.frontmatter, slug, topicIndex, ...location };
}).sort((first, second) =>
  branches.indexOf(first.branch) - branches.indexOf(second.branch)
  || first.topicIndex - second.topicIndex
  || first.date.localeCompare(second.date)
  || first.slug.localeCompare(second.slug),
);

export const posts = [...readingOrder].sort((first, second) => second.date.localeCompare(first.date));

export function url(path = '') {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path}`;
}

export function postUrl(slug: string) {
  return url(`articles/${slug}/`);
}
