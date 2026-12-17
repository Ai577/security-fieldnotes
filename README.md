# 安全手记

一个用 Astro 构建的中文网络安全博客，包含七个一级目录、专题文章和站内搜索。

## 本地预览

安装 Node.js 22，然后运行：

```sh
npm ci
npm run dev
```

运行 `npm run build` 生成 `dist/`，运行 `npm run preview` 预览构建结果。

## 写文章

在 `src/posts/` 新建 Markdown 文件。文件名会成为网址的一部分，建议使用短横线连接的英文单词。下面是一篇文章的格式示例。

```md
---
title: "文章标题"
description: "一句话说明这篇文章讨论的问题。"
date: "2026-12-15"
category: "discovery"
topic: "授权范围与测试规则"
minutes: 4
tags: ["渗透测试", "授权范围"]
---

在这里写正文。使用二级标题组织内容，网站会自动生成文章目录。
```

在 `src/lib/curriculum/` 管理各目录的学习路径、知识节点与资料。在 `src/lib/blog.ts` 管理站名和一级目录顺序。文章的 `category` 对应专题或渗透测试阶段的 ID，`topic` 使用该分类下的现有主题名称。文章列表、知识树节点和站内搜索会在构建时更新。

## 更新汇编参考

从 [x86-64.net 数据页](https://x86-64.net/about/#instruction-dataset) 获取 `insn.json`，并从 [Arm A64 版本说明](https://support.arm.com/documentation/109389/) 获取相应版本的 A64 XML 资料包。解包后，传入含 `index.xml`、`fpsimdindex.xml`、`sveindex.xml` 和 `mortlachindex.xml` 的版本目录。

```sh
python3 scripts/build-assembly-index.py /path/to/insn.json /path/to/ISA_A64_xml_A_profile-2026-09
npm run build
```

提交重新生成的 `src/data/assembly/` 索引，同步更新参考页的资料链接与许可声明。手写词条和常见指令的中文释义在 `src/lib/assembly-terms.ts`。

## 发布到 GitHub Pages

将源码推送到 GitHub 仓库，在仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。在 **Actions** 中运行 **Deploy blog to GitHub Pages** 完成首次发布。以后推送到默认分支时，工作流会自动构建和部署。工作流会从 Pages 配置读取网址的子路径，支持项目站点、用户站点和自定义域名。

发布完成后，网站地址可以在 **Settings → Pages** 或部署工作流中查看。参阅 [GitHub Pages 发布源文档](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

## 首页插图

[知识树主图](public/images/knowledge-tree.jpg)由内置 ImageGen 生成。提示词如下。

> Use case: stylized-concept. Asset type: illustration panel on a Chinese personal cybersecurity knowledge blog. Create a richly detailed botanical engraving of ONE large mature spreading deciduous tree with substantial visible branching roots, printed in muted fresh olive and chartreuse green ink on dark near-black evergreen paper. Center the whole tree precisely, with breathing space around the crown, left and right and roots, within a landscape frame of 3:2. The tree's slender intertwined textured trunk, leaves and roots resemble a nineteenth-century intaglio field-journal etching. Behind it, a faint thin concentric circle and fine measurement grid, and a few understated circuit traces with small terminal dots near the edges, suggest a technical archive plate. Faint desaturated olive texture and soft grain, bottom slightly darker. Highlights clearly separate tree from ground. Restrained intricate high-end editorial design, organic aged print rather than neon sci-fi. Dark nearly black forest green edge to edge. Flat head-on artwork with no mockup, no border, no margins framing the image, absolutely no text, no numbers, no lettering, no watermarks.
