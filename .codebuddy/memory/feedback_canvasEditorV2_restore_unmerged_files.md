---
name: canvasEditorV2 恢复未合并冲突文件到带标记状态
description: 合并中 status 为 UU 但工作树无冲突标记时，用 git checkout --conflict=merge 重建标记，不动索引阶段
type: feedback
---

在 canvasEditorV2 合并过程中，若文件 `git status --short` 为 `UU`、`git ls-files -u` 仍有 1/2/3 阶段，但工作树内容已被手工改成无冲突标记，恢复“未处理合并状态”应执行 `git checkout --conflict=merge -- <paths>`（等价于 `git checkout -m -- <paths>`）从索引阶段重建 `<<<<<<< ours` / `=======` / `>>>>>>> theirs` 标记；不要 `git add`，也不要重置整个合并。

**Why:** 2026-12-09 用户要求把 `src/editor/core/draw/control/Control.ts` 与 `src/editor/core/draw/particle/ImageParticle.ts` 恢复为未处理合并状态；当时索引已是 UU 且有 1/2/3 阶段，但工作树没有冲突标记，仅看 status 无法发现差异。该命令只覆盖工作树文件，保留索引未合并阶段和其余合并进度。

**How to apply:** 记录目标路径后执行 `git checkout --conflict=merge -- <paths>`，再验证 `git status --short -- <paths>` 仍为 `UU`、`git ls-files -u -- <paths>` 三个阶段 hash 不变，并在文件中搜索到 `<<<<<<<`/`=======`/`>>>>>>>`。若用户要继续解决冲突，再按 Draw.ts 的 theirs 为底策略逐处回补本地定制。
