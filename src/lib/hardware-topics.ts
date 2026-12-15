export interface DetailedTopic {
  id: string;
  title: string;
  items: { name: string; description: string }[];
}

export const hardwareTopics: DetailedTopic[] = [
  {
    id: 'hardware-flipper-roadmap',
    title: 'Flipper Zero 学习路线与实验记录',
    items: [
      { name: '认识设备与接口', description: '按无线电、近场通信、红外、有线总线和主机外设分类，知道每个模块能观察哪一层的信息。' },
      { name: '搭建独立实验台', description: '用自有开发板、无业务绑定的测试标签、普通键盘和离线样例，记录设备型号与固件版本。' },
      { name: '区分原始观察与解码结果', description: '保存原始波形或日志的时间范围，在笔记里分别标记工具解码、人工判断和待确认项。' },
      { name: '形成可复核的实验记录', description: '记录样本编号、实验条件、观察字段、结论及其适用范围，公开示例使用合成标识。' },
    ],
  },
  {
    id: 'hardware-sub-ghz',
    title: '射频基础与 Sub-GHz',
    items: [
      { name: '频率、带宽与采样', description: '分清中心频率、信号占用带宽和采样率。读波形时先确认横轴、单位及时间范围。' },
      { name: 'OOK 和 FSK 调制', description: '用合成波形比较幅度变化和频率变化，理解同一物理信号可以有不同的表示方式。' },
      { name: '符号、比特与帧', description: '在已标注的离线样本中区分前导、同步、数据及完整性字段，记录每项判断的依据。' },
      { name: '固定码、变化字段与新鲜度', description: '观察多份合成帧中哪些字段保持稳定、哪些字段变化，理解计数器和挑战响应的设计目的。' },
      { name: '噪声与测量误差', description: '对照清晰和有噪声的同类样本，记录可能的漏检、误判和没有足够数据支持的结论。' },
    ],
  },
  {
    id: 'hardware-rfid-nfc',
    title: '125 kHz RFID、NFC 与 iButton',
    items: [
      { name: '低频 RFID 与 13.56 MHz NFC', description: '对照两张无业务绑定的实验标签，记录工作频段、标签类型和读写器报告的元数据。' },
      { name: '标签标识与鉴权', description: '把标签标识、读写器识别、设备鉴权和业务授权分成四个环节，逐项记录哪些证据能观察到。' },
      { name: 'NDEF 消息与记录类型', description: '用预置的文本演示标签区分标签基本信息、NDEF 记录类型和有效载荷。' },
      { name: 'iButton 与 1-Wire 接触通信', description: '从实验器件的数据手册认识接触式接口、总线复位和设备识别，比较它与无线标签的通信介质。' },
      { name: '识别失败与证据边界', description: '区分标签类型未知、读取失败和应用数据未解析，记录工具版本和测试条件。' },
    ],
  },
  {
    id: 'hardware-infrared',
    title: '红外协议与波形分析',
    items: [
      { name: '光载波与脉冲包络', description: '区分红外载波频率和脉冲持续时间，从离线图上标注两个时间尺度。' },
      { name: '帧结构与字段', description: '以标注好的 NEC 类样本理解起始段、设备地址、命令和协议特有的校验字段。' },
      { name: '单次按键与长按重复', description: '比较同一个演示遥控器的两段离线记录，观察重复使用的帧或字段。' },
      { name: '采集质量与波形偏差', description: '记录距离、角度、环境光和观察工具，评估这些条件给波形识别带来的不确定性。' },
    ],
  },
  {
    id: 'hardware-buses',
    title: 'GPIO、UART、SPI 与 I²C',
    items: [
      { name: '接线、电平与电源', description: '接线前对照设备手册确认接地、电压和引脚方向，区分电源脚、信号脚及接口标准。' },
      { name: 'UART 启动日志', description: '在自有开发板上对照串口参数和只读日志，区分启动阶段、应用输出和配置导致的乱码。' },
      { name: 'SPI 时钟和片选', description: '用离线波形标出时钟、片选和数据方向，观察时钟极性与采样边沿怎样影响解码。' },
      { name: 'I²C 寻址与应答', description: '从样例标注起始、地址、读写位、ACK 以及结束，区分地址字段和有效载荷。' },
      { name: '逻辑分析仪与总线解码', description: '在已知总线和电平的样例上比较原始信号与解码输出，记录采样率和判读误差。' },
    ],
  },
  {
    id: 'hardware-peripherals',
    title: 'USB HID 与 BLE 外设安全',
    items: [
      { name: 'USB 枚举与描述符', description: '用自有键盘的设备信息理解主机如何识别接口，以及设备、配置和接口描述符各自描述什么。' },
      { name: 'HID 报告与输入边界', description: '区分接口类别、报告描述符和输入事件，理解主机在哪一层识别外设行为。' },
      { name: 'BLE 广播与连接', description: '通过合成数据对比广播可见字段、开始连接后能获取的信息和它们的观察位置。' },
      { name: 'GATT 服务与特征值', description: '用温度传感器的模拟数据区分服务、特征值和通知，记录授权要求。' },
      { name: '外设准入和终端事件', description: '在自己的测试主机核对已知外设的插拔时间、可见接口及策略结果，区分识别事件和授权事件。' },
    ],
  },
  {
    id: 'hardware-firmware',
    title: '固件、日志与硬件安全评估',
    items: [
      { name: '从引导到应用的启动链', description: '对照自有开发板的启动日志，记录引导、系统初始化和应用就绪分别出现在哪里。' },
      { name: '固件来源、签名与更新', description: '核对官方固件的来源、版本和更新说明，理解版本信息、文件摘要和发布签名分别回答什么问题。' },
      { name: '日志与二进制证据对照', description: '把日志的时间点映射到公开源码和可读的构建符号，标注读到的状态和仍缺少的证据。' },
      { name: '设备接口与信任边界', description: '将管理入口、调试接口、外设和无线模块整理成接口清单，标注数据流向、预期权限及监测点。' },
    ],
  },
];
