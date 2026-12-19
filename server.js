
"use strict";

const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";

const VIDEO_DIR = "C:\\视频";
const PUBLIC_DIR = path.join(__dirname, "public");

const ALLOWED_EXTENSIONS = new Set([
    ".mp4",
    ".m4v",
    ".webm",
    ".mov"
]);

// 创建目录
fs.mkdirSync(VIDEO_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

// 获取真实视频目录
const REAL_VIDEO_DIR = fs.realpathSync(VIDEO_DIR);

// 安全响应头
app.disable("x-powered-by");

app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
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
                return file.isFile() &&
                    ALLOWED_EXTENSIONS.has(
                        path.extname(file.name).toLowerCase()
                    );
            })
            .map(file => file.name)
            .sort((a, b) => {
                return a.localeCompare(b, "zh-CN", {
                    numeric: true,
                    sensitivity: "base"
                });
            });

        res.setHeader("Cache-Control", "no-store");
        res.json(videos);

    } catch (error) {
        console.error("读取视频列表失败:", error);

        res.status(500).json({
            error: "读取视频列表失败"
        });
    }
});

// 视频播放接口
app.get("/media/:filename", (req, res) => {
    try {
        const filename = req.params.filename;

        // 只允许文件名，不允许目录路径
        if (
            !filename ||
            filename === "." ||
            filename === ".." ||
            filename !== path.basename(filename) ||
            filename.includes("\0")
        ) {
            return res.sendStatus(400);
        }

        const extension = path.extname(filename).toLowerCase();

        if (!ALLOWED_EXTENSIONS.has(extension)) {
            return res.sendStatus(403);
        }

        const requestedPath = path.join(
            REAL_VIDEO_DIR,
            filename
        );

        if (!fs.existsSync(requestedPath)) {
            return res.sendStatus(404);
        }

        // 获取真实路径，防止符号链接访问目录外文件
        const realFilePath = fs.realpathSync(requestedPath);

        const relativePath = path.relative(
            REAL_VIDEO_DIR,
            realFilePath
        );

        if (
            relativePath === "" ||
            relativePath === ".." ||
            relativePath.startsWith(".." + path.sep) ||
            path.isAbsolute(relativePath)
        ) {
            return res.sendStatus(403);
        }

        const stat = fs.statSync(realFilePath);

        if (!stat.isFile()) {
            return res.sendStatus(404);
        }

        res.setHeader(
            "Cache-Control",
            "public, max-age=3600"
        );

        // 支持 Range 请求和视频进度条拖动
        res.sendFile(
            realFilePath,
            {
                acceptRanges: true,
                cacheControl: true
            },
            error => {
                if (error) {
                    console.error(
                        "发送视频失败:",
                        error.message
                    );

                    if (!res.headersSent) {
                        res.status(error.status || 500).end();
                    }
                }
            }
        );

    } catch (error) {
        console.error("视频接口错误:", error);

        if (!res.headersSent) {
            res.status(500).end();
        }
    }
});

// 网站页面
app.use(express.static(PUBLIC_DIR, {
    index: "index.html"
}));

// 404处理
app.use((req, res) => {
    res.status(404).send("页面不存在");
});

// 错误处理
app.use((error, req, res, next) => {
    console.error(error);

    if (!res.headersSent) {
        res.status(500).send("服务器内部错误");
    }
});

// 启动服务器
app.listen(PORT, HOST, () => {
    console.log("================================");
    console.log("免费视频网站启动成功！");
    console.log("网站地址：http://43.143.220.82:" + PORT);
    console.log("视频目录：" + VIDEO_DIR);
    console.log("================================");
});

