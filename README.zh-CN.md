# Seqbeam

写几句话，或粘贴一个公开 GitHub 仓库地址，生成可编辑、可逐步回放的流程动画。检查源码依据，修改步骤，再导出循环播放的 SVG。

**[五步看懂 Express 请求分发](https://bjmla.github.io/seqbeam/#github)** · [在线生成动画](https://bjmla.github.io/seqbeam/) · [中文下单流程](https://bjmla.github.io/seqbeam/#order) · [English](README.md) · [MIT](LICENSE)

Express 在哪一行把请求交给路由？[打开演示](https://bjmla.github.io/seqbeam/#github)即可播放，展开「查看每一步的依据」，点击第 5 步旁的文件名就能看到[对应的调用](https://github.com/expressjs/express/blob/43fca52d28a422c8be48fd489cbd4f2d6152bab6/lib/application.js#L177)。换成你自己的公开仓库地址，点「生成动画」即可重新分析。

下面是 Seqbeam 读取本文时序图生成的动画，展示了从输入仓库地址到导出 SVG 的全过程。

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="examples/seqbeam-zh-still.svg">
  <img src="examples/seqbeam-zh.svg" alt="Seqbeam 读取公开仓库的部分文件，生成可编辑的 Mermaid 草稿，用户核对后可导出 SVG 动画。">
</picture>

<details>
<summary>展开查看七步时序图</summary>

```mermaid
sequenceDiagram
    用户->>Seqbeam: 粘贴 GitHub 仓库地址
    Seqbeam->>GitHub: 请求项目目录和选定文件
    GitHub-->>Seqbeam: 返回项目说明和源码
    Seqbeam->>编辑器: 生成可编辑的 Mermaid 草稿
    用户->>编辑器: 核对步骤和源码依据
    编辑器->>渲染器: 绘制时序动画
    渲染器-->>用户: 下载 SVG 动画
```

</details>

哪一步与实际流程不符？欢迎[反馈第一处偏差](https://github.com/bjmla/seqbeam/issues/new)，附上公开示例、步骤编号和预期行为。请先移除私人信息和密钥。

## 第一次试用

[下载项目](https://github.com/bjmla/seqbeam/archive/refs/heads/main.zip)并解压，双击打开 `index.html`。默认「本地规则」无需安装、登录或密钥。编辑内容不会在关闭后保留。

| 入口 | 试试这段输入 | 生成方式 |
| --- | --- | --- |
| 自然语言 | 传感器把数据发送给控制器，控制器驱动电机，电机反馈转速。 | 离线按句子识别参与者、动作和回复方向 |
| GitHub | `https://github.com/expressjs/express` | 联网读取公开文件，推断流程并标出依据 |
| Mermaid | 把[缓存示例](examples/cache.mmd)粘进编辑区 | 按已有时序播放 |

输入文字或仓库地址后点「生成动画」。仓库分析完成后，展开「查看每一步的依据」，点步骤可跳转，点文件名可核查代码。手动修改 Mermaid 后引用会清空，防止旧依据与新内容混淆。

### 生成范围

- 文字描述尽量每句写清谁做什么，也支持「相机 → 处理器 → 屏幕」。对于“解释 RAG 工作原理”等简短主题，本地规则可能采用预设流程，页面会标明「主题示例」。复杂描述建议选用模型或手动调整。
- GitHub 模式仅读取公开仓库默认分支。通过 `api.github.com` 和 `raw.githubusercontent.com` 获取目录、根目录 README、package.json 和最多 7 个源码文件。目录响应上限 12 MB，单个候选文件上限 300 KB。不会运行仓库代码。文件链接指向 HEAD，仓库更新后行号可能变化。
- 优先使用 README 已有时序图或流程列表，再识别请求处理模式、入口函数和相邻的操作。若只能提取模块引用或用法示例，会单独标明。静态分析无法保证真实执行顺序，也可能遗漏关键分支。暂不支持私有仓库和分支链接。

### 可选 AI 模式

「浏览器 AI」需要浏览器已装好支持所选语言的模型。使用 Ollama 时，请先在仓库根目录运行 `node scripts/offline.js` 和 `node serve.js`，打开[本机编辑器](http://127.0.0.1:4173)，选择 Ollama，填入本机已安装的模型名。直接双击 HTML 时，部分浏览器会限制访问本机服务。

选用 AI 后，描述或仓库文件节选会交给所选模型。Ollama 地址固定为 `127.0.0.1:11434`，请使用本地模型。Seqbeam 不会自动下载模型。引用只能说明模型看过该行，推断仍需核查。没有对应行的步骤会标为「仅为推断」。

### 播放和导出

1. 选择「缓存未命中」，点消息列表里的第 3 步。此时 Cache 告诉 API 没有命中缓存。点下一步，看请求如何转向 Database。
2. 在编辑区把 `Fetch product` 改成「查询商品」，观察预览。也可以打开本地的 `.mmd` 文件，大小上限为 64 KiB。
3. 选好倍速，点「导出 SVG」。把 `sequence.svg` 和 README 放在同一目录，在 README 中插入下面这行。

```md
![商品查询流程](./sequence.svg)
```

橙色方块沿箭头传递消息，接收端下方的圆环标记到达。点击播放器最右侧的全屏按钮进入演示，按 Esc 退出。焦点在控件外时，空格播放或暂停，左右方向键切换步骤。

相机按钮会保存当前步骤的静态图。编辑区右上角的下载按钮可保存 Mermaid 源码。

动画的无障碍描述包含所有消息正文，公开分享前请检查内容。将 SVG 嵌入网页后，有些浏览器会忽略图片内部的「减少动态效果」设置。建议用相机按钮另存一张有代表性的静态图，参照本文开头的 `<picture>` 写法为读者提供静态版本，并附上文字说明或原始时序图。

## 试试自己的流程

```text
sequenceDiagram
    actor 买家
    participant Shop as 商店
    买家->>Shop: 提交订单
    Shop->>Shop: 保存订单
    Shop-->>买家: 下单成功
```

首版只支持 Mermaid 的线性时序语法。每行一条语句，支持 `actor`、`participant`、`as`、自调用和 `->>`、`-->>`、`->`、`-->` 四种箭头。步骤自动编号，忽略 `autonumber`、箭头后的激活标记和整行 `%%` 注释。图标由参与者名称推断。

最多 6 个参与者、40 条消息，显示名最多 24 个字符，每条消息最多 100 个字符。建议用短句。遇到 `alt`、`loop`、`par`、备注等复杂语法时，请先拆出一条路径。编辑器会提示首个无法识别的行号。

## 命令行和测试

在仓库根目录使用 Node.js 22 或更新版本运行，无需安装第三方包。已有的同名 SVG 会被覆盖。

```sh
node cli.js examples/cache.mmd sequence.svg
node cli.js examples/agent.mmd agent.svg --seconds 1.5
node cli.js examples/order.mmd checkout.svg --step 3
node cli.js --text "相机 → 处理器 → 屏幕" camera.svg
node cli.js --github https://github.com/expressjs/express express.svg --zh
node cli.js --github https://github.com/pallets/flask flask.mmd --mermaid --zh
```

Mermaid 输入文件写 `-` 可从标准输入读取，省略输出文件则写入标准输出。生成时用 `--mermaid` 输出可编辑源码，`--zh` 输出中文分析说明，`--ollama 模型名` 启用本机模型。引用写入标准错误流。步骤从 1 开始，每步默认播放 2 秒，可设为 0.25 至 10 秒。动画只表示消息顺序，时间不代表实际延迟。

```sh
node scripts/examples.js
node --test
node scripts/offline.js
```

第一条命令从 `examples/*.mmd` 更新内置示例，并根据中英文 README 各自的时序图重新生成动画。第二条运行测试，第三条生成单文件离线版 `dist/seqbeam.html`。反馈问题时请附上脱敏后的最小示例、浏览器版本和出错步骤。
