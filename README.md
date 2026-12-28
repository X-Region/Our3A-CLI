# Our3A CLI

面向社区建模者与 AI 编程工具的命令行客户端。当前为工程骨架，尚未发布 npm 包。

可运行的示例在 [Our3A/prototype](https://github.com/X-Region/Our3A/tree/main/prototype)。

## 拟定工作流

| 阶段 | 职责 |
| --- | --- |
| login / claim | 绑定 GitHub 账号并领取区块 |
| init / preview | 只获取所需 SDK、工作区与相邻区块，启动本地预览 |
| check | 使用与主仓库一致的编译器，报告首次额外下载的 KiB |
| submit / update | 提交单个区块的 PR，保留作者确认的模型及 Harness 信息 |

计划将命令入口放在 src/，工具适配放在 adapters/，提示词放在 prompts/。不收集模型密钥、聊天记录或私人提示词。
