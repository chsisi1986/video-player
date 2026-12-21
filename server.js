
"use strict";

const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = 3000;
const VIDEO_DIR = "C:\\视频";
const PUBLIC_DIR = path.join(__dirname, "public");

const VIDEO_EXTENSIONS = [
  ".mp4",
  ".m4v",
  ".webm",
  ".mov"
];

// 检查视频目录
if (!fs.existsSync(VIDEO_DIR)) {
  console.error("视频目录不存在：" + VIDEO_DIR);
  process.exit(1);
}

// 创建 public 目录（如果不存在）
if (!fs.existsSync(PUBLIC_DIR)) {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
}

// 获取视频列表
app.get("/api/videos", (req, res) => {
  try {
    const videos = fs.readdirSync(VIDEO_DIR, {
      withFileTypes: true
    })
    .filter(item => item.isFile())
    .map(item => item.name)
    .filter(name =>
      VIDEO_EXTENSIONS.includes(
        path.extname(name).toLowerCase()
      )
    )
    .sort((a, b) =>
      a.localeCompare(b, undefined, {
        numeric: true,
        sensitivity: "base"
      })
    );

    res.json(videos);
  } catch (error) {
    console.error("读取视频目录失败：", error);
    res.status(500).json({
      error: "读取视频目录失败"
    });
  }
});

// 播放视频，支持浏览器 Range 请求
app.get("/media/:filename", (req, res) => {
  const filename = req.params.filename;

  // 防止通过路径访问其他文件
  if (
    !filename ||
    filename !== path.basename(filename) ||
    filename.includes("/") ||
    filename.includes("\\")
  ) {
    return res.status(400).send("无效的视频文件名");
  }

  const extension = path.extname(filename).toLowerCase();

  if (!VIDEO_EXTENSIONS.includes(extension)) {
    return res.status(403).send("不支持的视频格式");
  }

  const filePath = path.join(VIDEO_DIR, filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send("视频文件不存在");
  }

  try {
    if (!fs.statSync(filePath).isFile()) {
      return res.status(404).send("视频文件不存在");
    }

    res.sendFile(filePath, error => {
      if (error && !res.headersSent) {
        console.error("视频发送失败：", error);
        res.status(error.statusCode || 500).end();
      }
    });
  } catch (error) {
    console.error("播放视频失败：", error);
    if (!res.headersSent) {
      res.status(500).send("播放视频失败");
    }
  }
});

// 网站静态文件
app.use(express.static(PUBLIC_DIR));

// 首页
app.get("/", (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

// 启动服务器
app.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("视频播放器启动成功！");
  console.log("本地访问：http://127.0.0.1:" + PORT);
  console.log("视频目录：" + VIDEO_DIR);
  console.log("--------------------------------");
});
