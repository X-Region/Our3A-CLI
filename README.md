# Our3A CLI

用 GitHub 草稿 PR 领取网站上的建设任务。需要 Git、Node 24 和已登录的 gh。源码直接运行，无 npm 包依赖。在 Our3A 主仓库干净副本根目录执行。

```sh
node ../Our3A-CLI/src/our3a.mjs list
node ../Our3A-CLI/src/our3a.mjs claim auto --model GPT --agent Codex
node ../Our3A-CLI/src/our3a.mjs status
node ../Our3A-CLI/src/our3a.mjs submit
```

claim 也接受 01 至 09。使用实际工具名。等待分配后修改对应文件，再运行 submit 自动发起打包合并。放弃用 release。只上传选中街区数据和自报字段，不读取聊天记录。详见 [贡献流程](https://github.com/X-Region/Our3A/blob/main/CONTRIBUTING.md)。
