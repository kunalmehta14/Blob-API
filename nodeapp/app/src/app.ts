import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import cors, { CorsOptions } from 'cors';
import winston from 'winston';

// Logging settings
const logPath = '/var/log/blobapi';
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

// CORS settings (must come BEFORE routes)
const corsOptions: CorsOptions = {
    origin: true, // Reflects the request origin, allowing any domain while supporting credentials
    methods: ['GET', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true, // Set to false if you don't use cookies/auth headers
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // Handle preflight OPTIONS requests

// Connection logging middleware (placed BEFORE routes so it actually runs)
app.use((req: Request, res: Response, next: NextFunction) => {
    try {
        logger.info(`Connection Info: ${JSON.stringify(req.rawHeaders)}`);
        res.on('finish', () => {
            logger.info(`METHOD: [${req.method}] - URL: [${req.url}] - STATUS: [${res.statusCode}] - IP: [${req.socket.remoteAddress}]`);
        });
    } catch (e) {
        logger.error(e);
    }
    next();
});

// Return Requested Information
app.get('/blobapi/:filePath(*)', (req: Request, res: Response) => {
    try {
        const reqFilePath = req.params.filePath;
        const fileDir = '/opt/app/build/images';
        const filePath = path.join(fileDir, reqFilePath);

        // Prevent path traversal outside fileDir
        const resolvedBase = path.resolve(fileDir);
        const resolvedTarget = path.resolve(filePath);
        if (!resolvedTarget.startsWith(resolvedBase + path.sep) && resolvedTarget !== resolvedBase) {
            return res.status(403).json({ error: 'Invalid file path' });
        }

        if (fs.existsSync(resolvedTarget) && fs.lstatSync(resolvedTarget).isDirectory()) {
            fs.readdir(resolvedTarget, (err, files) => {
                if (err) {
                    return res.status(404).json({ error: 'Path not found' });
                }
                const fileList = files.map((file) => {
                    const processPath = path.join(resolvedTarget, file);
                    const fileType = fs.statSync(processPath).isDirectory() ? 'directory' : 'file';
                    return { name: file, type: fileType };
                });
                res.json(fileList);
            });
        } else if (fs.existsSync(resolvedTarget) && fs.lstatSync(resolvedTarget).isFile()) {
            const stream = fs.createReadStream(resolvedTarget);
            stream.on('error', (streamErr) => {
                logger.error(streamErr);
                if (!res.headersSent) {
                    res.status(500).json({ error: 'Error reading file' });
                }
            });
            stream.pipe(res);
        } else {
            logger.error(`File Path Request: ${resolvedTarget}`);
            res.status(404).json({ error: 'File not found' });
        }
    } catch (e) {
        logger.error(e);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Internal server error' });
        }
    }
});

// Initiate server
httpserver.listen(port, () => logger.info(`Listening on port ${port}`));
