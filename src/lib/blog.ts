import type { MarkdownInstance } from 'astro';
import { hardwareTopics, type DetailedTopic } from './hardware-topics';

export const site = {
  name: '安全手记',
  description: '中文网络安全知识库，涵盖渗透测试、网络与系统基础、代码审计、二进制逆向、检测响应、工控和硬件无线安全。',
};

export type Topic = string | DetailedTopic;

export function topicTitle(topic: Topic) {
  return typeof topic === 'string' ? topic : topic.title;
}

interface Branch {
  id: string;
  name: string;
  icon: string;
  description: string;
  topics: Topic[];
}

type Chapter = Branch | (Omit<Branch, 'topics'> & { stages: Branch[] });

const testingStages: Branch[] = [
  { id: 'discovery', name: '互联网信息收集', icon: 'search', description: '建立授权范围和可追溯的外部资产清单。', topics: ['授权范围与测试规则', '资产清单与信息来源'] },
  { id: 'surface', name: '外围攻击面研判', icon: 'globe', description: '梳理业务入口、外部暴露和信任边界。', topics: ['入口盘点与信任边界', '风险假设与优先级'] },
  { id: 'validation', name: '漏洞验证与利用机理', icon: 'shield', description: '分析漏洞成因与影响，核实条件与证据。', topics: ['证据核验与误报区分', '证据脱敏与风险定级', '漏洞利用机理与影响评估'] },
  { id: 'privilege', name: '身份与权限分析', icon: 'lock', description: '核对角色权限、资源归属和访问范围。', topics: ['账号、角色与权限矩阵', '越权风险与权限回收'] },
  { id: 'impact', name: '横向影响评估', icon: 'network', description: '梳理跨系统信任、分段控制和影响范围。', topics: ['跨系统信任与影响范围', '分段控制与告警复核'] },
  { id: 'persistence', name: '权限维持风险与收尾', icon: 'book', description: '识别持久化迹象，回滚测试变更并保全审计证据。', topics: ['持久化风险识别', '清理、报告与复测'] },
];

export const chapters: Chapter[] = [
  {
    id: 'assessment',
    name: '渗透测试流程',
    icon: 'branch',
    description: '从互联网信息收集和外围攻击面，到权限影响、持久化风险与复测。',
    stages: testingStages,
  },
  {
    id: 'foundations',
    name: '网络、语言与系统基础',
    icon: 'globe',
    description: '用网络协议、C/C++、汇编和操作系统原理打好基础。',
    topics: [
      '寻址、交换与路由（IP、ARP、VLAN、NAT）',
      '传输协议（TCP、UDP）',
      '互联网应用协议（DNS、HTTP、TLS）',
      '企业网络与信任边界（防火墙、VPN、反向代理与负载均衡）',
      '流量分析与网络排障',
      'C 语言、指针与内存管理',
      'C++ 对象模型与资源管理',
      '汇编语言、ARM64 与 x86-64 调用约定',
      '编译链接、进程与虚拟内存',
    ],
  },
  {
    id: 'code-audit',
    name: '代码审计与 0day 研究',
    icon: 'search',
    description: '分语言阅读代码，从数据流与内存缺陷追到根因、修复和回归证据。',
    topics: [
      '通用审计方法与数据流',
      'Web 与 API 审计（鉴权与业务逻辑）',
      'Java 代码审计',
      'Python 代码审计',
      'Go 代码审计',
      'PHP 代码审计',
      'C/C++ 代码审计',
      '静态分析与模糊测试',
      '0day 研究、根因分析与协调披露',
    ],
  },
  {
    id: 'binary',
    name: '二进制漏洞与逆向分析',
    icon: 'lock',
    description: '阅读反汇编和崩溃证据，理解二进制缺陷以及保护机制。',
    topics: [
      'PE、ELF 与 Mach-O 文件结构',
      '反汇编与反编译',
      '动态调试与崩溃分析',
      '栈、堆、整数与类型缺陷',
      '二进制补丁对比与内存保护',
    ],
  },
  {
    id: 'detection',
    name: '检测对抗与事件响应',
    icon: 'shield',
    description: '从样本行为、终端与网络遥测理解检测覆盖和事件响应。',
    topics: [
      '恶意样本行为分析',
      '免杀与检测规避分析',
      '终端遥测与告警验证',
      '横向与持久化迹象',
      '事件响应、取证与日志保全',
    ],
  },
  {
    id: 'ics',
    name: '工控安全',
    icon: 'network',
    description: '理解 PLC、HMI、SCADA 与工业协议，结合离线流量学习工控监测。',
    topics: [
      'PLC、HMI 与 SCADA',
      '工控网络分区与 IT/OT 边界',
      '工业协议（Modbus/TCP、OPC UA）',
      '资产可视化与被动监测',
      '远程运维权限与工控事件响应',
    ],
  },
  {
    id: 'hardware',
    name: '硬件与无线安全',
    icon: 'radio',
    description: '以 Flipper Zero 为例，读懂射频、标签、红外、嵌入式总线和外设日志。',
    topics: hardwareTopics,
  },
];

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
  const topicIndex = location?.branch.topics.findIndex((topic) => topicTitle(topic) === entry.frontmatter.topic) ?? -1;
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
