---
title: "Java 反序列化审计｜理解 Commons Collections 相关风险"
description: "说明常见 CC1 到 CC7 的统计口径、依赖分支和历史修复，再从正常的对象恢复流程理解反序列化风险。"
date: "2026-12-17"
category: "code-audit"
topic: "Java 代码审计"
minutes: 12
tags: ["Java", "反序列化", "Commons Collections", "CC 链", "ObjectInputFilter", "代码审计"]
---

在 Java 反序列化语境里，CC 通常指涉及 Apache Commons Collections 的一类历史风险。审计时，先确定谁控制输入、程序在哪个阶段恢复对象，以及运行环境里有哪些类。对每一项判断都记录版本、配置和证据。Apache 的安全公告记录了 3.2.2 与 4.1 中相关历史修复，实际审计要核对部署产物和生效配置。 [Apache Commons Collections 安全公告](https://commons.apache.org/proper/commons-collections/security.html)

## CC1 到 CC7 一共有多少个

按原始 ysoserial 项目主分支中 `CommonsCollections` 加数字的条目来数，共有 **7 个**，也就是通常说的 CC1 到 CC7。这里的数字是示例名称。看到 CC8 等扩展编号时，可以先确认材料使用的是哪个项目或分支，再对照它采用的统计口径。公开研究也会同时纳入主分支、扩展分支和其他资料，因此样本范围可能更广。 [EASE 2024 · Java 反序列化依赖条件研究](https://conf.researchr.org/details/ease-2024/ease-2024-papers/4/Analyzing-Prerequisites-of-known-Deserialization-Vulnerabilities-on-Java-Applications)

## 这些编号有什么区别

第一层区别是所涉及的 Commons Collections 主版本。审计依赖清单时，用 Maven 坐标和包名前缀确认自己看到的是哪个分支。

| 常见示例编号 | 所涉及的分支 | Apache 公告中的历史修复 |
| --- | --- | --- |
| CC1、CC3、CC5、CC6、CC7 | 3.x | 3.2.2 默认禁用相关不安全类的反序列化 |
| CC2、CC4 | 4.x | 4.1 移除了相关不安全类的 Java 序列化支持 |

在 Maven 清单中，3.x 对应 `commons-collections:commons-collections`，4.x 对应 `org.apache.commons:commons-collections4`。4.x 的 Java 包名前缀改成了 `org.apache.commons.collections4`，因此两个分支可以同时出现在一个 classpath 中。发现 4.x 时，仍要在实际部署包里核对传递依赖是否也带入了 3.x，并分别记录版本。上表的版本用于说明当时的修复方式，升级决策应查阅项目当前的安全公告和所用版本的维护状态。 [Apache Commons Collections 4.0 发布说明](https://commons.apache.org/proper/commons-collections/release_4_0.html) · [Apache Commons Collections 安全公告](https://commons.apache.org/proper/commons-collections/security.html)

第二层区别在示例涉及的对象关系和恢复行为。同一库分支会有多个编号，JDK 实现、部署包内实际存在的类以及输入过滤也会影响风险判断。审计记录里，编号可作为历史案例索引。实际结论要写明「可达的读取入口、字节来源、部署依赖和生效过滤策略」，再区分已经确认和仍待核实的条件。 [EASE 2024 · Java 反序列化依赖条件研究](https://conf.researchr.org/details/ease-2024/ease-2024-papers/4/Analyzing-Prerequisites-of-known-Deserialization-Vulnerabilities-on-Java-Applications) · [Oracle ObjectInputFilter API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/io/ObjectInputFilter.html)

## 从正常的对象恢复流程看调用边界

设想一个**本地、受控**的文档快照读取器。其业务只消费文档编号和标题，并通过 `ObjectInputStream` 读入对象。以普通 Java 对象序列化为例，读取过程涉及以下环节。数组、枚举和字符串等类型有各自的处理规则。 [Java 对象序列化规范 · 对象输入](https://docs.oracle.com/en/java/javase/21/docs/specs/serialization/input.html)

| 环节 | 正常作用 | 防守侧要核对的证据 |
| --- | --- | --- |
| 输入进入读流 | 应用把字节交给对象输入流 | 数据来自当前进程固定生成的文件、可被替换的存储，还是服务间请求 |
| 调用流的 `readObject()` | 由读流驱动对象图重建，包括相关类型和引用 | 读取前设置了哪项过滤策略，最终生效策略如何记录 |
| 恢复对象状态 | 运行时按类型恢复字段；类定义了专用恢复逻辑时，可在这个过程中参与 | 允许的类型是否只承载业务数据，有无可观察到的外部副作用 |
| 读流返回到调用者 | 业务代码才能检查结果、转换类型并执行业务验证 | 字段范围、权限和资源归属在什么地方核对，拒绝后是否退出流程 |

例如，快照读取器在 `readObject()` 返回后检查结果是否是快照类型。这个检查属于业务校验阶段。对象过滤需要在读取对象前落实，因为类型恢复可发生在这次调用返回之前。 [Oracle ObjectInputStream API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/io/ObjectInputStream.html)

## 排查 Commons Collections 相关风险需要哪些证据

1. **入口。** 从应用自有代码中的读流入口跟踪调用者。把 HTTP 请求、消息、上传文件和已有缓存分别标注所有者及写入权限。配置或存储可写性变化时，重新审视信任边界。
2. **实际依赖。** 在最终交付包、容器清单或 SBOM 中核对 Commons Collections 及传递依赖的实际版本，再检查是否存在旧副本或部署覆盖。源码中的依赖声明可以和部署证据互相核对。
3. **过滤策略。** 检查 JVM 级设置、流级过滤器以及运行环境中负责选择或合并策略的过滤器工厂。逐个入口核对实际生效规则，避免把某个单元测试的配置当作部署结论。
4. **业务边界。** 确认业务允许的对象类型、嵌套程度和数据大小。随后检查字段与授权规则。相同依赖版本下，不同应用入口和会话配置需要各自的证据。

用一行记录一个入口，例如「快照恢复｜应用控制的只读目录｜部署包中确认的依赖版本｜只允许快照所需类型｜未识别类型进入拒绝分支」。每列附上配置、代码位置或测试记录。 [Oracle ObjectInputFilter API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/io/ObjectInputFilter.html)

## 验收过滤和业务校验

能调整协议时，优先考虑以明确模式传递业务字段，由接收端独立决定如何验证和创建业务对象。仍需保留原生序列化的入口，使用明确的类型允许范围，并考虑数组大小、对象图深度、引用数等限制。请求或文件大小另在输入边界限制。类型过滤通过后，再校验必填字段、格式、数值范围和当前用户对资源的权限。 [Oracle Java 序列化过滤指南](https://docs.oracle.com/en/java/javase/19/core/serialization-filtering1.html)

| 用例 | 预期 |
| --- | --- |
| 自有测试代码生成的合法快照 | 正常读取，字段匹配，业务授权通过 |
| 普通但不在允许范围的测试数据类 | 读取被拒绝，记录入口和策略结果 |
| 超出自有测试环境配置的图深或数组上限 | 进入安全失败分支，停止业务处理 |
| 类型符合要求，文档归属与当前用户不匹配 | 业务层明确拒绝，响应与日志符合约定 |

验收时记录 JDK 版本、发布包依赖、实际策略和每条测试结果。日志保存入口、请求关联标识和拒绝原因即可，避免把原始序列化数据、用户字段或凭据写入常规日志。 [返回漏洞挖掘学习路线](../vulnerability-research-roadmap/)
