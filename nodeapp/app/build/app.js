import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import winston from 'winston';
import cors from 'cors';

// Logging settings
const logPath = '/var/log/';
const logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    defaultMeta: { service: 'user-service' },
    transports: [
        new winston.transports.File({ filename: path.join(logPath, 'error.log'), level: 'error' }),
        new winston.transports.File({ filename: path.join(logPath, 'info.log') }),
    ],
});

// Server Settings
const app = express();
const port = 80;
const httpserver = http.createServer(app);

// 1. Register CORS & Logging Middleware BEFORE routes
app.use(cors({
    origin: ['http://localhost:3000'], // Replace with your allowed frontend URL(s)
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    // credentials: true
}));

app.use((req, res, next) => {
    logger.info(`Connection Info: ${req.rawHeaders}`);
    res.on('finish', () => {
        logger.info(`METHOD: [${req.method}] - URL: [${req.url}] - STATUS: [${res.statusCode}] - IP: [${req.socket.remoteAddress}]`);
    });
    next();
});

// 2. Define Routes AFTER middleware
app.get('/blobapi/:filePath(*)', (req, res) => {
    try {
        const reqFilePath = req.params.filePath;
        const fileDir = '/opt/app/build/images';
        const filePath = path.join(fileDir, reqFilePath);

        if (fs.existsSync(filePath) && fs.lstatSync(filePath).isDirectory()) {
            fs.readdir(filePath, (err, files) => {
                if (err) {
                    return res.status(404).json({ error: 'Path not found' });
                }
                const fileList = files.map((file) => {
                    const processPath = path.join(filePath, file);
                    const fileType = fs.statSync(processPath).isDirectory() ? 'directory' : 'file';
                    return { name: file, type: fileType };
                });
                res.json(fileList);
            });
        } else if (fs.existsSync(filePath) && fs.lstatSync(filePath).isFile()) {
            const stream = fs.createReadStream(filePath);
            stream.pipe(res);
        } else {
            res.status(404).json({ error: 'File not found' });
            logger.error(`File Path Request: ${filePath}`);
        }
    } catch (e) {
        logger.error(e);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Initiate server
httpserver.listen(port, () => logger.info(`Listening on port ${port}`));
