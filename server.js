
"use strict";

const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = 3000;
const HOST = "0.0.0.0";

// 视频文件夹
const VIDEO_DIR = "C:\\视频";

// 网页文件夹
const PUBLIC_DIR = path.join(__dirname, "public");

// 允许播放的视频格式
const VIDEO_EXTENSIONS = [
  ".mp4",
  ".m4v",
  ".webm",
  ".mov"
];

// 检查视频文件夹
if (!fs.existsSync(VIDEO_DIR)) {
  console.error("错误：视频文件夹不存在：" + VIDEO_DIR);
  process.exit(1);
}

// 检查网页文件夹
if (!fs.existsSync(PUBLIC_DIR)) {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
}

const REAL_VIDEO_DIR = fs.realpathSync(VIDEO_DIR);

app.disable("x-powered-by");

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});

// 获取视频列表
app.get("/api/videos", (req, res) => {
  try {
    const files = fs.readdirSync(REAL_VIDEO_DIR, {
      withFileTypes: true
    });

    const videos = files
      .filter(file => {
        return (
          file.isFile() &&
          VIDEO_EXTENSIONS.includes(
            path.extname(file.name).toLowerCase()
          )
        );
      })
      .map(file => file.name)
      .sort((a, b) =>
        a.localeCompare(b, undefined, {
          numeric: true,
          sensitivity: "base"
        })
      );

    res.setHeader("Cache-Control", "no-store");
    res.json(videos);

  } catch (error) {
    console.error("读取视频列表失败：", error);
    res.status(500).json({
      error: "读取视频列表失败"
    });
  }
});

// 视频播放接口
app.get("/media/:filename", (req, res) => {
  try {
    const filename = req.params.filename;

    // 禁止目录穿越
    if (
      !filename ||
      filename === "." ||
      filename === ".." ||
      path.basename(filename) !== filename
    ) {
      return res.status(400).send("无效的视频文件名");
    }

    // 检查视频格式
    const ext = path.extname(filename).toLowerCase();

    if (!VIDEO_EXTENSIONS.includes(ext)) {
      return res.status(403).send("不支持的视频格式");
    }

    // 获取真实文件路径
    const filePath = path.join(REAL_VIDEO_DIR, filename);

    // 检查文件是否存在
    if (!fs.existsSync(filePath)) {
      console.error("视频不存在：", filePath);
      return res.status(404).send("视频文件不存在");
    }

    const realFilePath = fs.realpathSync(filePath);

    // 防止访问视频目录之外的文件
    if (path.dirname(realFilePath) !== REAL_VIDEO_DIR) {
      return res.status(403).send("禁止访问");
    }

    const stat = fs.statSync(realFilePath);

    if (!stat.isFile()) {
      return res.status(404).send("视频文件不存在");
    }

    // 支持浏览器 Range 请求和视频拖动进度
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "no-cache");

    // Express sendFile 支持视频文件的 Range 请求
    res.sendFile(realFilePath, {
      acceptRanges: true
    }, error => {
      if (error && !res.headersSent) {
        console.error("发送视频失败：", error);
        res.status(error.statusCode || 500).end();
      }
    });

  } catch (error) {
    console.error("视频播放接口错误：", error);

    if (!res.headersSent) {
      res.status(500).send("视频读取失败");
    }
  }
});

// 网页静态文件
app.use(express.static(PUBLIC_DIR));

// 首页
app.get("/", (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

// 启动服务器
app.listen(PORT, HOST, () => {
  console.log("----------------------------------");
  console.log("Video Player 启动成功！");
  console.log("网站地址：http://localhost:" + PORT);
  console.log("视频目录：" + REAL_VIDEO_DIR);
  console.log("网页目录：" + PUBLIC_DIR);
  console.log("----------------------------------");
});
