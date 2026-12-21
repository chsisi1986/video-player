
"use strict";

const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = process.env.PORT || 3000;
const HOST = "0.0.0.0";

// 视频文件夹
const VIDEO_DIR = "C:\\视频";

// 网页文件夹
const PUBLIC_DIR = path.join(__dirname, "public");

// 支持的视频格式
const VIDEO_EXTENSIONS = [
    ".mp4",
    ".m4v",
    ".webm",
    ".mov"
];

// 检查视频目录
if (!fs.existsSync(VIDEO_DIR)) {
    console.error("错误：视频文件夹不存在：" + VIDEO_DIR);
    process.exit(1);
}

// 检查网页目录
if (!fs.existsSync(PUBLIC_DIR)) {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
}

// 关闭 Express 信息泄露
app.disable("x-powered-by");

// 首页：禁止缓存旧网页
app.get("/", (req, res) => {
    res.set({
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        "Pragma": "no-cache",
        "Expires": "0"
    });

    res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

// 视频列表接口
app.get("/api/videos", (req, res) => {
    try {
        const files = fs.readdirSync(VIDEO_DIR, {
            withFileTypes: true
        });

        const videos = files
            .filter(file => file.isFile())
            .map(file => file.name)
            .filter(filename => {
                const ext = path.extname(filename).toLowerCase();
                return VIDEO_EXTENSIONS.includes(ext);
            })
            .sort((a, b) => {
                return a.localeCompare(
                    b,
                    "zh-CN",
                    {
                        numeric: true,
                        sensitivity: "base"
                    }
                );
            });

        res.set("Cache-Control", "no-store");
        res.json(videos);

    } catch (error) {
        console.error("读取视频目录失败：", error);

        res.status(500).json({
            error: "读取视频目录失败"
        });
    }
});

// 视频文件接口
app.get("/media/:filename", (req, res) => {
    try {
        const filename = path.basename(req.params.filename);

        if (!filename || filename !== req.params.filename) {
            return res.status(400).send("无效的视频文件名");
        }

        const ext = path.extname(filename).toLowerCase();

        if (!VIDEO_EXTENSIONS.includes(ext)) {
            return res.status(403).send("不支持的视频格式");
        }

        const filePath = path.join(VIDEO_DIR, filename);

        if (!fs.existsSync(filePath)) {
            return res.status(404).send("视频文件不存在：" + filename);
        }

        const realPath = fs.realpathSync(filePath);
        const realVideoDir = fs.realpathSync(VIDEO_DIR);

        // 防止访问视频目录以外的文件
        if (path.dirname(realPath) !== realVideoDir) {
            return res.status(403).send("禁止访问");
        }

        const stat = fs.statSync(realPath);

        if (!stat.isFile()) {
            return res.status(404).send("不是有效的视频文件");
        }

        const mimeTypes = {
            ".mp4": "video/mp4",
            ".m4v": "video/x-m4v",
            ".webm": "video/webm",
            ".mov": "video/quicktime"
        };

        res.set({
            "Content-Type": mimeTypes[ext],
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=3600"
        });

        res.sendFile(realPath, {
            acceptRanges: true,
            cacheControl: true
        }, error => {
            if (error && !res.headersSent) {
                console.error("发送视频失败：", error);
                res.status(error.statusCode || 500).end();
            }
        });

    } catch (error) {
        console.error("视频读取错误：", error);

        if (!res.headersSent) {
            res.status(500).send("视频读取失败");
        }
    }
});

// 网页静态资源
app.use(express.static(PUBLIC_DIR, {
    index: false,
    etag: false,
    lastModified: false,
    setHeaders: function(res, filePath) {
        if (path.basename(filePath).toLowerCase() === "index.html") {
            res.setHeader(
                "Cache-Control",
                "no-store, no-cache, must-revalidate"
            );
        }
    }
}));

// 其他地址
app.use((req, res) => {
    res.status(404).send("页面不存在");
});

// 启动服务器
app.listen(PORT, HOST, () => {
    console.log("--------------------------------");
    console.log("Video Player 网站启动成功");
    console.log("项目目录：" + __dirname);
    console.log("视频目录：" + VIDEO_DIR);
    console.log("访问地址：http://43.143.220.82:" + PORT);
    console.log("--------------------------------");
});
