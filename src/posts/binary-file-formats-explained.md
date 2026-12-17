---
title: "二进制文件结构详解｜读懂 ELF、PE 和 Mach-O"
description: "对照文件头、节、加载信息、符号和地址换算，理解二进制文件怎样映射进进程。"
date: "2026-12-17"
category: "binary"
topic: "PE、ELF 与 Mach-O 文件结构"
minutes: 13
tags: ["二进制", "ELF", "PE", "Mach-O", "文件偏移", "虚拟地址", "RVA"]
---

读一个二进制文件时，先回答四个问题：它是什么格式和架构？它是对象文件、可执行文件还是库？哪些数据在磁盘上？进程加载后这些数据会出现在哪里？把文件偏移、格式记录中的地址和本次运行的实际地址分开记，后面看反汇编和崩溃报告时就能对得上。

## 三种格式从哪里开始读

| 关注点 | ELF | PE | Mach-O |
| --- | --- | --- | --- |
| 格式与架构 | 文件头的魔数、位数、字节序、机器类型和文件类型 | 查找 PE 签名，查看 COFF 的 `Machine` 及可选头类型 | 魔数、CPU 类型与文件类型，通用二进制先选架构切片 |
| 磁盘组织 | 节表描述代码、数据、字符串、符号和重定位等内容 | 节表给出虚拟位置、磁盘大小、文件偏移与属性 | 头部后的加载命令给出段、节、入口和依赖等内容 |
| 映射依据 | 程序头里的可加载段、大小、地址、对齐和权限 | 映像头与节表中的基址、RVA、对齐和节属性 | 段加载命令给出虚拟地址、虚拟大小、文件范围和权限 |
| 外部依赖与调试 | 动态信息和动态符号；调试信息也可独立保存 | 导入表、导出表与调试目录；符号可保存在 PDB | 依赖库加载命令、符号表；调试符号可保存在 dSYM |

规范阅读顺序可以从头部与映射字段入手，再看符号或依赖。 [System V ELF gABI](https://gabi.xinuos.com/) · [Microsoft PE 格式](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format) · [Apple Mach-O 结构定义](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h)

## ELF 的节与段

ELF 节表从文件组织角度命名和描述内容，常见如 `.text`、`.rodata`、`.data`、`.bss`。程序头从运行视角描述映射，一个 `PT_LOAD` 段可以覆盖多个节。读取映射时，优先查对应程序头的 `p_offset`、`p_vaddr`、`p_filesz`、`p_memsz` 和 `p_flags`。

对于已经归一到该映像的虚拟地址，先算 `delta = 地址 - p_vaddr`。当它落在段的文件支撑范围 `0 <= delta < p_filesz` 内，文件偏移为 `p_offset + delta`。当偏移同时满足 `p_filesz <= delta < p_memsz` 时，它属于加载时补零的内存尾部。若手里是实际运行地址，先按照本次映射确定该映像的装载偏移，再做换算。

例如，假设某段 `p_vaddr=0x400000`、`p_offset=0x1000`、`p_filesz=0x600`、`p_memsz=0x900`。映像地址 `0x400128` 对应文件偏移 `0x1128`。映像地址 `0x400700` 位于补零范围。 [ELF 可执行文件加载规范](https://gabi.xinuos.com/elf/07-pheader.html)

## PE 的映像基址、RVA 与文件偏移

PE 的 `ImageBase` 表示首选映像基址，RVA 是相对映像起点的位置。调试时可用「运行地址减实际模块基址」得到 RVA。将 RVA 定位到具体节后，计算 `delta = RVA - 节的 VirtualAddress`。地址落在该节的有效映射范围，且对应字节有磁盘数据时，文件偏移才是 `PointerToRawData + delta`。

例如，RVA 为 `0x2130`，所属节的 `VirtualAddress=0x2000`，`PointerToRawData=0x400`。若节内偏移 `0x130` 落在有效的原始数据范围，文件偏移就是 `0x530`。核对边界时同时看 `VirtualSize`、`SizeOfRawData` 与对齐，区分映射数据、填充和补零区域。查数据目录时也要看该字段定义的地址类型，例如证书表目录记录文件偏移。 [Microsoft PE 格式 · 节表与数据目录](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)

## Mach-O 的加载命令与 slide

Mach-O 头部列明加载命令的数量和总大小。对 64 位映像，读取 `LC_SEGMENT_64` 可获得 `vmaddr`、`vmsize`、`fileoff` 和 `filesize`。加载命令还可记录依赖库以及构建标识。通用二进制包含多个不同架构的 Mach-O 切片时，先确认工具选择的切片，文件内定位还要考虑切片的起始偏移。

若调试器提供该映像本次的 slide，先把运行地址减去 slide 得到首选虚拟地址，再在相应段内计算偏移。只有定位到文件支撑的范围，才用 `fileoff + 段内偏移` 计算切片内文件位置。分析崩溃时，使用与该构建 UUID 对应的二进制和 dSYM。 [Apple Mach-O 结构定义](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h) · [LLDB · macOS 符号](https://lldb.llvm.org/use/symbols.html)

## 练习 · 用自己的编译产物核对四项数据

取[逆向分析路线](../reverse-engineering-roadmap/)的普通 C 程序，分别保留对象文件和可执行文件。用 `file` 确认架构。用 `llvm-readobj --file-headers --sections` 或平台自带工具读取元数据，然后从同一个调试构建选一个函数，用匹配的符号查看它所在的模块和代码区域。

在笔记里记录四列：**产物身份、磁盘位置、映像中的位置、运行证据**。遇到补零区域，直接标注内存来源。进入内存诊断报告时，就可以先从模块定位指令，再从报告独立识别被访问的对象。 [LLVM Object Reader 手册](https://llvm.org/docs/CommandGuide/llvm-readobj.html) · [下一篇 · 内存诊断报告](../memory-diagnostics-report/)
