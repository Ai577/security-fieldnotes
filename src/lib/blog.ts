import type { MarkdownInstance } from 'astro';

export const site = {
  name: '安全手记',
  description: '一份持续生长的网络安全知识库，记录基础概念、工程实践和日常防护。',
};

export const branches = [
  { id: 'web', name: 'Web 安全', icon: 'globe', description: '理解浏览器、会话和应用的信任边界。', topics: ['HTTP 与浏览器', '身份验证与会话', '访问控制'] },
  { id: 'systems', name: '系统与网络', icon: 'network', description: '从网络分层认识系统的运行方式。', topics: ['网络分层', '系统权限', '日志与可观测性'] },
  { id: 'engineering', name: '安全工程', icon: 'shield', description: '把安全设计融入开发和运维流程。', topics: ['威胁建模', '最小权限', '安全开发流程'] },
  { id: 'privacy', name: '隐私与防护', icon: 'lock', description: '为账户、设备和个人数据建立防护习惯。', topics: ['账户保护', '设备与备份', '数据隐私'] },
];

interface PostMeta {
  title: string;
  description: string;
  date: string;
  category: string;
  topic: string;
  minutes: number;
  tags: string[];
}

export const posts = Object.entries(
  import.meta.glob<MarkdownInstance<PostMeta>>('../posts/*.md', { eager: true }),
).map(([path, entry]) => {
  const slug = path.split('/').at(-1)!.replace(/\.md$/, '');
  const branch = branches.find(({ id }) => id === entry.frontmatter.category);
  if (!branch?.topics.includes(entry.frontmatter.topic)) {
    throw new Error(`请在 src/lib/blog.ts 中定义文章 ${slug} 对应的分类与主题`);
  }
  return { ...entry, ...entry.frontmatter, slug, branch };
}).sort((first, second) => second.date.localeCompare(first.date));

export function url(path = '') {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path}`;
}

export function postUrl(slug: string) {
  return url(`articles/${slug}/`);
}
