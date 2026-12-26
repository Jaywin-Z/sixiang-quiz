# 《思想道德与法治》在线练习系统 V3.1

保留 V2.0 原题库和练习功能，增加 Supabase 服务端邀请码与设备授权。

## V3.1 功能
- 100 个授权名额；邀请码由服务端随机生成，每码仅能核销一次。
- 学生使用邮箱/密码创建账号；邀请码与学生账号及首次浏览器设备绑定。
- 已绑定账号只能在原浏览器设备登录；其他设备会被拒绝。
- 管理员后台：生成邀请码、复制邀请码、查看名额统计、查看已绑定学生名单、解除学生设备绑定。
- 管理员可直接在网页后台解除学生设备绑定；需要先执行 V3.1 升级 SQL。
- 原有章节题库、上一题、错题本、错题重复练习次数等功能保留。

## 重要说明
GitHub Pages 只负责托管网页，不能安全地在前端保存管理员密钥或执行可信人数控制。V3.0 使用 Supabase 数据库函数进行服务端校验。前端只放 Supabase anon/public key；绝对不能把 service_role key 放入仓库。

设备绑定是“浏览器安装/浏览器资料”级别：通过浏览器本地随机设备标识实现。清除网站数据、换浏览器、换手机或重装浏览器后会被视为新设备，需要管理员解除旧绑定并重新发码。普通网页无法可靠读取不可伪造的物理设备 ID。

## 部署步骤

### A. 创建 Supabase 项目
1. 打开 https://supabase.com/ 并创建项目。
2. 进入 Project Settings -> API，复制 Project URL 和 anon/public key。
3. 打开仓库中的 `supabase-config.js`，填入 URL 和 anon key。此文件可以公开；不要填写 service_role key。
4. 在 Supabase Dashboard -> SQL Editor 中执行 `supabase-schema.sql` 全部内容。
5. 在 Supabase Authentication -> Providers -> Email 中启用 Email。为了学生注册后立即绑定邀请码，可关闭 Confirm email；如果保留邮箱验证，学生需验证邮箱后登录，但首次注册核销流程需由管理员按实际 Auth 设置指导。建议使用学校邮箱。

### B. 创建管理员账号
1. 在 Supabase Authentication -> Users 中创建你自己的管理员用户，或在网站登录页先注册一个账号。
2. 在 Authentication -> Users 中复制该用户的 UUID（User UID）。
3. 在 SQL Editor 执行：
   ```sql
   insert into public.admin_users(user_id) values ('把这里替换成你的管理员UID');
   ```
4. 管理员后台地址：`https://你的用户名.github.io/sixiang-quiz/admin.html`。使用上述管理员邮箱和密码登录。只有登记在 admin_users 的账号能生成邀请码。


### B2. 升级 V3.1 管理后台（已有 V3.0 数据库时执行）
1. 打开 Supabase Dashboard -> SQL Editor。
2. 新建查询，将 `supabase-v3.1-upgrade.sql` 全部内容粘贴进去并运行。
3. 看到 Success 后，管理员网页后台即可加载学生名单并执行解除绑定。此升级不会删除已有邀请码或学生绑定数据。

### C. 发布 GitHub Pages
把本项目全部文件上传到 `main` 分支仓库根目录（保持 `index.html` 在根目录），提交后等待 Pages 自动部署。若仓库已有旧版文件，选择“上传并覆盖”同名文件。不要删除 `data.js`，它包含原题库。

### D. 发放邀请码
管理员打开 `/admin.html`，登录后生成邀请码。每次生成后立即复制并分别发给学生。邀请码明文只在生成时显示，数据库仅保存 SHA-256 哈希。每个邀请码只能被一个已登录学生账号核销一次。

### E. 学生使用
学生打开首页，选择“首次注册”，输入邮箱、密码和邀请码。成功后该邀请码绑定该账号和当前浏览器设备。之后选择“已有账号登录”，只能在绑定设备登录。

## 管理员解除设备绑定
在 Supabase SQL Editor 以项目管理员身份执行：
```sql
select public.admin_unbind_student('学生的Auth用户UUID');
```
该操作会撤销学生旧邀请码并解除设备绑定。之后需要管理员生成一个新邀请码，学生在新设备上重新注册/授权。注意：旧 Auth 账号可由管理员在 Authentication -> Users 中删除，或按实际需要重置密码。

## 本地预览
由于 Supabase SDK 使用 ES module，建议通过本地 HTTP 服务预览：
```bash
python -m http.server 8080
```
打开 http://localhost:8080。未配置 Supabase 时，授权页会提示先完成后端配置。

## 现阶段限制
- 学生账号使用邮箱/密码；请勿让学生共用账号。
- 邀请码只能保证一次核销；设备绑定依赖浏览器本地标识，不等同于硬件级防复制。
- 100 人是授权名额上限，不是并发在线人数上限。若要限制同时在线人数，需要额外增加心跳/租约机制。
- 学生错题本与练习记录仍保存在各自浏览器 localStorage，不跨设备同步。
