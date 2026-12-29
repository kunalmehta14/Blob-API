"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const cors_1 = __importDefault(require("cors"));
const winston = require('winston');

// Logging settings
const logPath = '/var/log/blobapi';
const logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    defaultMeta: { service: 'user-service' },
    transports: [
        new winston.transports.File({ filename: path_1.default.join(logPath, 'error.log'), level: 'error' }),
        new winston.transports.File({ filename: path_1.default.join(logPath, 'info.log') }),
    ],
});

// Server Settings
const app = (0, express_1.default)();
const port = 80;
const httpserver = http_1.default.createServer(app);

// CORS settings (must come BEFORE routes)
const corsOptions = {
    origin: true, // Reflects the request origin, allowing any domain while supporting credentials
    methods: ['GET', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true, // Set to false if you don't use cookies/auth headers
};

app.use((0, cors_1.default)(corsOptions));
app.options('*', (0, cors_1.default)(corsOptions)); // Handle preflight OPTIONS requests

// Connection logging middleware (placed BEFORE routes so it actually runs)
app.use((req, res, next) => {
    try {
        logger.info(`Connection Info: ${JSON.stringify(req.rawHeaders)}`);
        res.on('finish', () => {
            logger.info(`METHOD: [${req.method}] - URL: [${req.url}] - STATUS: [${res.statusCode}] - IP: [${req.socket.remoteAddress}]`);
        });
    }
    catch (e) {
        logger.error(e);
    }
    next();
});

// Return Requested Information
app.get('/blobapi/:filePath(*)', (req, res) => {
    try {
        const reqFilePath = req.params.filePath;
        const fileDir = '/opt/app/build/images';
        const filePath = path_1.default.join(fileDir, reqFilePath);
        // Prevent path traversal outside fileDir
        const resolvedBase = path_1.default.resolve(fileDir);
        const resolvedTarget = path_1.default.resolve(filePath);
        if (!resolvedTarget.startsWith(resolvedBase + path_1.default.sep) && resolvedTarget !== resolvedBase) {
            return res.status(403).json({ error: 'Invalid file path' });
        }
        if (fs_1.default.existsSync(resolvedTarget) && fs_1.default.lstatSync(resolvedTarget).isDirectory()) {
            fs_1.default.readdir(resolvedTarget, (err, files) => {
                if (err) {
                    return res.status(404).json({ error: 'Path not found' });
                }
                const fileList = files.map((file) => {
                    const processPath = path_1.default.join(resolvedTarget, file);
                    const fileType = fs_1.default.statSync(processPath).isDirectory() ? 'directory' : 'file';
                    return { name: file, type: fileType };
                });
                res.json(fileList);
            });
        }
        else if (fs_1.default.existsSync(resolvedTarget) && fs_1.default.lstatSync(resolvedTarget).isFile()) {
            const stream = fs_1.default.createReadStream(resolvedTarget);
            stream.on('error', (streamErr) => {
                logger.error(streamErr);
                if (!res.headersSent) {
                    res.status(500).json({ error: 'Error reading file' });
                }
            });
            stream.pipe(res);
        }
        else {
            logger.error(`File Path Request: ${resolvedTarget}`);
            res.status(404).json({ error: 'File not found' });
        }
    }
    catch (e) {
        logger.error(e);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Internal server error' });
        }
    }
});

// Initiate server
httpserver.listen(port, () => logger.info(`Listening on port ${port}`));
