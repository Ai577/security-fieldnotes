import type { MarkdownInstance } from 'astro';

export const site = {
  name: '安全手记',
  description: '一份按阶段组织的授权渗透测试知识树，从信息收集到权限维护风险评估、报告与复测。',
};

export const branches = [
  { id: 'discovery', name: '信息收集', icon: 'search', description: '明确授权范围，建立可追溯的资产清单。', topics: ['授权范围与测试规则', '资产清单与信息来源'] },
  { id: 'surface', name: '攻击面研判', icon: 'globe', description: '梳理业务入口和信任边界，排列核查优先级。', topics: ['入口盘点与信任边界', '风险假设与优先级'] },
  { id: 'validation', name: '漏洞验证', icon: 'shield', description: '交叉核实证据，区分已确认的风险和待核实线索。', topics: ['证据核验与误报区分', '证据脱敏与风险定级'] },
  { id: 'privilege', name: '权限分析', icon: 'lock', description: '核对角色权限、资源归属和访问范围。', topics: ['账号、角色与权限矩阵', '越权风险与权限回收'] },
  { id: 'impact', name: '横向影响评估', icon: 'network', description: '评估跨系统信任、分段控制和影响范围。', topics: ['跨系统信任与影响范围', '分段控制与告警复核'] },
  { id: 'persistence', name: '权限维护与收尾', icon: 'book', description: '检查持久化迹象，交付报告并完成清理与复测。', topics: ['持久化风险识别', '清理、报告与复测'] },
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

export const readingOrder = Object.entries(
  import.meta.glob<MarkdownInstance<PostMeta>>('../posts/*.md', { eager: true }),
).map(([path, entry]) => {
  const slug = path.split('/').at(-1)!.replace(/\.md$/, '');
  const branch = branches.find(({ id }) => id === entry.frontmatter.category);
  if (!branch?.topics.includes(entry.frontmatter.topic)) {
    throw new Error(`请在 src/lib/blog.ts 中定义文章 ${slug} 对应的分类与主题`);
  }
  return { ...entry, ...entry.frontmatter, slug, branch };
}).sort((first, second) =>
  branches.indexOf(first.branch) - branches.indexOf(second.branch)
  || first.branch.topics.indexOf(first.topic) - second.branch.topics.indexOf(second.topic)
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
