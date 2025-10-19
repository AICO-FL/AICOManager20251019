"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestLogger = requestLogger;
const logger_1 = require("../utils/logger");
function requestLogger(req, res, next) {
    const startTime = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - startTime;
        // ノイズ削減: 正常200系・静的ファイル・ヘルスチェック・プリフライト・定期ポーリングは記録しない
        const url = req.originalUrl;
        const isStatic = url.startsWith('/assets') || url.startsWith('/uploads') || /\.(js|css|png|jpg|jpeg|gif|svg|ico)$/i.test(url);
        const isHealth = url.startsWith('/api/health');
        const isPreflight = req.method === 'OPTIONS';
        const pollingPatterns = [
            /^\/?api\/system\/server-status(?:\b|\/|\?|$)/,
            /^\/?api\/terminals(?:\b|\/|\?|$)/,
            /^\/?api\/conversations(?:\b|\/|\?|$)/,
            /^\/?api\/conversations\/hourly-stats(?:\b|\/|\?|$)/,
            /^\/?api\/teacher\/runtime\/[^/]+(?:\b|\/|\?|$)/,
            /^\/?api\/sse\/[^/]+\/ping(?:\b|\/|\?|$)/,
        ];
        const isPolling = req.method === 'GET' || req.method === 'POST'
            ? pollingPatterns.some((re) => re.test(url))
            : false;
        const isOk = res.statusCode < 400;
        if (isOk && (isStatic || isHealth || isPreflight || isPolling)) {
            return;
        }
        const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
        logger_1.httpLogger.log({
            level,
            message: `${req.method} ${url}`,
            metadata: {
                method: req.method,
                url,
                status: res.statusCode,
                duration: `${duration}ms`,
                ip: req.ip,
                userAgent: req.get('user-agent'),
                referer: req.get('referer'),
                contentLength: res.get('content-length'),
                userId: req.user?.id,
            },
        });
    });
    next();
}
//# sourceMappingURL=requestLogger.js.map