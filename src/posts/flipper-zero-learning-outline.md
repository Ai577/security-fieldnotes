---
title: "Flipper Zero 学习大纲与实验路线"
description: "从 Sub-GHz、RFID、NFC 和红外，到嵌入式总线、USB、BLE 与固件分析。每个阶段都有可复核的练习和产出。"
date: "2026-12-15"
category: "hardware"
topic: "Flipper Zero 学习路线与实验记录"
minutes: 7
tags: ["Flipper Zero", "硬件安全", "无线安全", "Sub-GHz", "RFID", "NFC", "红外", "GPIO", "UART", "USB HID", "BLE"]
---

同样是“读到了数据”，在标签上可能是读写器显示了设备标识，在串口上可能是看到了应用启动日志，在被动无线分析中可能只是测到了一段波形。这份大纲从这些差别出发，用 Flipper Zero 串起物理信号、协议字段和设备安全。实验使用自有开发板、无业务绑定的测试标签、普通外设和离线样例。[Flipper Zero 官方硬件规格](https://docs.flipper.net/zero/development/hardware/tech-specs)

## 先建立统一的实验记录

每次练习固定记录五项信息：设备及固件版本、样本编号、观察位置、原始证据和结论。把环境因素也写进去，例如工具版本、时区、采样率或测试板型号。证据字段用同一套名称，后续可以对照同一设备在不同阶段的表现。[查看实验记录知识项](../../tree/#hardware-flipper-roadmap)

记录可以用三句话完成：“观察到什么”“根据哪份文档怎样解释”“还有哪一项没能确认”。例如，工具看到了串口启动提示，提示出现在应用就绪之前。后续如果要确认是不是驱动问题，还需要对应的固件版本和启动日志。

## 用射频和红外样例练习读波形

- **Sub-GHz。** 先读频率、带宽和采样率，再对比合成的 OOK 与 FSK 波形。选择两组已标注的离线帧，圈出前导、同步和数据区域，记录哪些字段固定、哪些字段变化。产出一张带时间刻度的标注图和一段关于测量误差的说明。[Sub-GHz 知识项](../../tree/#hardware-sub-ghz) · [Flipper Zero 的 Sub-GHz 文档](https://docs.flipper.net/zero/sub-ghz)
- **红外。** 区分载波和脉冲包络，对比同一演示遥控器的短按与长按波形。记录帧开始、帧间隔以及重复段的位置，说明不同光照或采集条件可能怎样影响观察。[红外知识项](../../tree/#hardware-infrared) · [Flipper Zero 的红外文档](https://docs.flipper.net/zero/infrared)

读完这节，可以回答两个问题：同一段信号用振幅图和时间刻度各能看出什么？给定一段离线波形，哪些结论必须等到协议核对后才能写进报告？

## 对照 125 kHz RFID、NFC 和 iButton

选两张无业务绑定的测试标签，样本 A 使用 125 kHz 低频 RFID，样本 B 是带预置文本的 13.56 MHz NFC 标签。有条件时，再加一个实验用 iButton 器件，对照接触式 1-Wire 的接口说明。[Flipper Zero 的 NFC 文档](https://docs.flipper.net/zero/nfc) · [iButton 文档](https://docs.flipper.net/zero/ibutton)

| 对照项 | 记录内容 |
| --- | --- |
| 接口和样本类型 | 哪个频段或接触接口，文档里的名称是什么 |
| 设备标识 | 工具显示的标识属于哪一层，文章中用 `LAB-A`、`LAB-B` 作代号 |
| 应用数据 | 如果样本支持 NDEF，记录内容类型和预置文本，例如 `LAB-NFC` |
| 授权证据 | 标签、读写器和上层系统中，哪些环节有证据，哪些仍需确认 |

NDEF 让记录类型和有效载荷可以分开描述。把“读写器识别到标签”“应用读到一个文本记录”和“业务系统作出授权决定”写成三个事件，就能说明每个观察最多支持什么结论。[RFID、NFC 与 iButton 知识项](../../tree/#hardware-rfid-nfc) · [NFC Forum NDEF 规范](https://nfc-forum.org/build/specifications/data-exchange-format-ndef-technical-specification/)

## 从串口日志过渡到嵌入式总线

先查实验板和观察工具的接口文档，确认引脚、电平和供电方式。接着用自有开发板的启动日志标出引导程序、初始化和应用启动三个阶段。对于 SPI、I²C，先看已知来源的离线总线记录，分别核对片选、时钟、地址与应答发生的位置。产出一张信号对照表，使读者能从波形定位到对应的协议字段。[GPIO 与总线知识项](../../tree/#hardware-buses) · [Flipper Zero 的 GPIO 与模块文档](https://docs.flipper.net/zero/gpio-and-modules)

## 看清 USB HID 与 BLE 的主机可见性

用自有键盘的设备信息，记录主机识别到的接口和插拔事件。BLE 部分可以对照合成的广播记录和一个温度传感器的 GATT 数据模型，分别标注广播携带什么、连接后有哪些服务和特征值。把两份记录放在一起，回答“主机看得到什么”“设备能做什么”“策略允许什么”。[USB HID 与 BLE 知识项](../../tree/#hardware-peripherals) · [USB-IF HID 规范](https://www.usb.org/hid) · [Bluetooth SIG 的 BLE 入门资料](https://www.bluetooth.com/bluetooth-le-primer/)

## 用固件资料和日志画一张设备边界图

以自有开发板为例，从官方固件说明提取版本、来源和更新过程，再用启动日志对照实际启动的组件。最后画出设备、调试接口、外设和管理主机之间的数据流。给每条线标注发起方、预期权限、可观察证据和仍待确认的问题。[固件与设备评估知识项](../../tree/#hardware-firmware)

完成后的学习记录应有三个能相互印证的产出：一份带标注的协议或波形样例、一份设备日志摘要，以及一张标出接口与信任边界的图。以后写单篇文章，可以直接从其中一个有证据的观察展开。
