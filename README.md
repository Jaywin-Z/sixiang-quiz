# 《思想道德与法治》在线练习

纯静态网页项目，无需后端、数据库或服务器即可运行，也可部署到 GitHub Pages 作为公开网站。

## 本次升级
- 练习过程中新增“上一题”，返回后保留该题已选择的答案及已提交状态。
- 首页可设置错题重复练习次数：1、2、3、5、10 次，设置保存在当前浏览器。
- 保留原章节题库、单选/多选、即时判题和错题本。
- 错题本及练习设置保存在浏览器本地 localStorage。不同设备/浏览器之间不会自动同步。

## 本地预览
在本目录运行：
```bash
python -m http.server 8080
```
然后访问 http://localhost:8080

## 发布为公开网站（GitHub Pages）
1. 在 GitHub 新建一个公开（Public）仓库，例如 `sixiang-quiz`。
2. 将本项目目录中的 `index.html`、`app.js`、`data.js`、`styles.css`、`README.md` 上传到仓库根目录（不要只上传外层文件夹）。
3. 打开仓库 **Settings → Pages**。
4. 在 **Build and deployment** 中选择 **Deploy from a branch**。
5. Branch 选择 `main`，目录选择 `/(root)`，点击 **Save**。
6. 等待 GitHub Pages 部署完成，页面会显示公开网址，通常格式为：
   `https://你的GitHub用户名.github.io/sixiang-quiz/`

任何人打开该网址即可使用。后续更新文件并推送到 `main` 分支，网站会自动更新。

## 注意
- 本项目是纯前端静态网站，不收集账号、密码或个人信息。
- 每位访问者的错题本和设置只保存在其自己的浏览器中。
- 公开网站意味着题库内容对访问者可见。
