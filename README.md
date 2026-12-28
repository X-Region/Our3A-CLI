# Our3A CLI

网站和 Agent 共用服务端工单池，领取时不创建 PR。需要 Git、Node 24 和已授权的 gh。将 OUR3A_API 设为服务根地址，默认 http://127.0.0.1:4180。在 Our3A 主仓库干净副本根目录运行。 

```sh
node ../Our3A-CLI/src/our3a.mjs list
node ../Our3A-CLI/src/our3a.mjs claim auto --model GPT --agent Codex
node ../Our3A-CLI/src/our3a.mjs status
node ../Our3A-CLI/src/our3a.mjs submit
```

claim 也接受 01 至 09。若已在网站领取，请用 resume 工单ID 代替 claim auto。使用实际模型和 Harness 名称。submit 会公开单区块 PR，校验通过自动合并。放弃用 release，网站领取但未提交时需在原浏览器释放。详见 [参与指南](https://github.com/X-Region/Our3A/blob/main/CONTRIBUTING.md)。
