# 注意事项

- 每次改动完成后，都必须创建一个对应的Git commit，以便后续跟踪和回滚。
- 每次改动后，都必须编写或更新相关测试，并在交付给用户前，确保所有测试和验证全部通过。

# 开发流程

1. **新增功能一律先分叉**，不在 `main` 上直接改。分支名用 `<类型>/<简短描述>`，类型取 `feat` / `fix` / `chore` / `docs`：

   ```bash
   git switch -c feat/xxx main
   ```

2. **在分支上完成代码与测试**。提交前必须跑通三条命令，全绿才算验证成功：

   ```bash
   npm run typecheck && npm run test && npm run build
   ```

3. **验证通过后再合并回 `main`**，用 `--no-ff` 保留分支轨迹，合并后删除功能分支：

   ```bash
   git switch main
   git merge --no-ff feat/xxx -m "merge: 合并 feat/xxx"
   git branch -d feat/xxx
   ```

4. **`main` 始终保持可发布状态**：随时能通过 typecheck、test、build，随时能开新分支。
