# 上传与发布

## 更新到 GitHub

仓库就在工作区目录里，改完执行：

```powershell
cd "C:\Users\88937\Documents\deepseek-harness\default-workspace\linglong-persona"
git add -A
git commit -m "说明这次改了什么"
git push
```

## 重新打包 tgz

改完代码要发新版时，用 DSH 自带的 node/pnpm 打包：

```powershell
$node = 'C:\Users\88937\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
$pnpm = 'C:\Users\88937\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs'
& $node $pnpm --dir . pack --pack-destination .\dist
```

`dist/*.tgz` **已经提交进仓库**（学 `dsh-linglong-voice` 的做法，方便别人直接下载装），所以打完包记得 `git add -A` 一起提交。不想让仓库带二进制的话，把 `.gitignore` 加上 `dist/` 并把已跟踪的删掉。

## 发 npm（可选）

包名 `dsh-linglong-persona`：

```
npm login
npm publish --access public
```

发布后别人直接：

```
plugin_manager install_bundle dsh-linglong-persona
```

**注意**：改包名时必须同时改 `client.js` 第一行的模块 id（`id: 'dsh-linglong-persona'`）和 `cordis.patch.yml` 里的 `name`，三者必须完全一致，否则设置页签加载不出来。

## 安装后要验证什么

1. **Plugins** 里有「玲珑人格」，图标和描述正常。
2. **设置 › 插件 › 玲珑人格** 页签出现，能读到当前人格文本。
3. 改一段文字并保存，下一条消息的回复语气有变化。
4. 重启后人格仍在（存在 `~/.dsh/linglong-persona.md`）。

## 版本历史

- `2.3.1` 默认人格换成「玲珑 · 人格卡」六节结构（基础 / 核心性格 / 行为方式 / 关系与边界 / 成长与留白 / 保留的反差），比上一版短约一半。
- `2.3.0` 人格卡改为「玲珑 · 陪伴型」：温柔/单纯/自由三段性格、轻软口语与做事利落的双模式、情绪外露、关系默认亲近而自由，唯一硬边界是不假装风险不存在。
- `2.2.0` 首次公开：包名改为 `dsh-linglong-persona`，附设置页编辑面板、同源写入校验、播种标记。