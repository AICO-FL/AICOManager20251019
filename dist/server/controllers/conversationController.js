"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConversations = getConversations;
exports.downloadConversations = downloadConversations;
exports.getHourlyStats = getHourlyStats;
exports.getConversationStats = getConversationStats;
const date_fns_1 = require("date-fns");
const locale_1 = require("date-fns/locale");
const prisma_1 = require("../utils/prisma");
const logger_1 = require("../utils/logger");
const prisma_2 = require("../utils/prisma");
async function getConversations(req, res, next) {
    try {
        const { terminalId, startDate, endDate, keyword } = req.query;
        logger_1.logger.info('Fetching conversations with params:', { terminalId, startDate, endDate, keyword });
        const conversations = await prisma_1.prisma.conversation.findMany({
            where: {
                terminalId: terminalId ? String(terminalId) : undefined,
                createdAt: {
                    gte: startDate ? new Date(String(startDate)) : undefined,
                    lte: endDate ? new Date(String(endDate)) : undefined,
                },
                message: keyword ? {
                    contains: String(keyword),
                    mode: 'insensitive',
                } : undefined,
            },
            include: {
                terminal: true,
                clientFile: true,
            },
            orderBy: [
                { messageId: 'desc' },
                { createdAt: 'asc' },
            ],
        });
        res.json(conversations);
    }
    catch (error) {
        logger_1.logger.error('Error fetching conversations:', error);
        next(error);
    }
}
async function downloadConversations(req, res, next) {
    try {
        const { terminalId, startDate, endDate, keyword } = req.query;
        const conversations = await prisma_1.prisma.conversation.findMany({
            where: {
                terminalId: terminalId ? String(terminalId) : undefined,
                createdAt: {
                    gte: startDate ? new Date(String(startDate)) : undefined,
                    lte: endDate ? new Date(String(endDate)) : undefined,
                },
                message: keyword ? {
                    contains: String(keyword),
                    mode: 'insensitive',
                } : undefined,
            },
            include: {
                terminal: true,
            },
            orderBy: [
                { messageId: 'desc' },
                { createdAt: 'asc' },
            ],
        });
        const csvRows = conversations.map((conv) => [
            (0, date_fns_1.format)(new Date(conv.createdAt), 'yyyy-MM-dd HH:mm:ss', {
                locale: locale_1.ja,
            }),
            conv.terminal.name,
            conv.messageId,
            conv.speaker,
            conv.message,
        ]);
        const csvContent = [
            ['日時', '端末名', 'メッセージID', '発話者', 'メッセージ'],
            ...csvRows,
        ].map(row => row.join(',')).join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename=conversations.csv');
        res.send(csvContent);
    }
    catch (error) {
        logger_1.logger.error('Error downloading conversations:', error);
        next(error);
    }
}
async function getHourlyStats(req, res, next) {
    try {
        const { terminalId, startDate, endDate } = req.query;
        const start = startDate ? new Date(String(startDate)) : new Date(new Date().setHours(0, 0, 0, 0));
        const end = endDate ? new Date(String(endDate)) : new Date();
        // Aggregate conversations by hour
        let rows = [];
        if (terminalId) {
            rows = await prisma_2.prisma.$queryRaw `
        SELECT EXTRACT(HOUR FROM "createdAt")::int as hour,
               COUNT(*)::bigint as count
        FROM "conversations"
        WHERE "createdAt" >= ${start}
          AND "createdAt" <= ${end}
          AND "terminalId" = ${String(terminalId)}
        GROUP BY 1
        ORDER BY 1
      `;
        }
        else {
            rows = await prisma_2.prisma.$queryRaw `
        SELECT EXTRACT(HOUR FROM "createdAt")::int as hour,
               COUNT(*)::bigint as count
        FROM "conversations"
        WHERE "createdAt" >= ${start}
          AND "createdAt" <= ${end}
        GROUP BY 1
        ORDER BY 1
      `;
        }
        // Ensure full 24 hours with 0 fill
        const result = Array.from({ length: 24 }, (_, h) => {
            const row = rows.find(r => Number(r.hour) === h);
            return {
                hour: `${String(h).padStart(2, '0')}:00`,
                count: row ? Number(row.count) : 0,
            };
        });
        res.json(result);
    }
    catch (error) {
        logger_1.logger.error('Error fetching hourly stats:', error);
        next(error);
    }
}
// 日本語のストップワード（助詞、助動詞、接続詞など）
const STOP_WORDS = new Set([
    'の', 'に', 'は', 'を', 'た', 'が', 'で', 'て', 'と', 'し', 'れ', 'さ', 'ある', 'いる', 'も', 'する', 'から', 'な',
    'こと', 'として', 'い', 'や', 'れる', 'など', 'なっ', 'ない', 'この', 'ため', 'その', 'あっ', 'よう', 'また',
    'もの', 'という', 'あり', 'まで', 'られ', 'なる', 'へ', 'か', 'だ', 'これ', 'によって', 'により', 'おり',
    'より', 'による', 'ず', 'なり', 'られる', 'において', 'ば', 'なかっ', 'なく', 'しかし', 'について', 'せ',
    'だっ', 'その後', 'できる', 'それ', 'う', 'ので', 'なお', 'のみ', 'でき', 'き', 'つ', 'における', 'および',
    'いう', 'さらに', 'でも', 'ら', 'たり', 'その他', 'に関する', 'たち', 'ます', 'ん', 'なら', 'に対して', '特に',
    'せる', 'およびその', 'ところ', 'です', 'ください', 'よ', 'ね', 'わ', 'かな', 'けど', 'けれど', 'でしょう',
    'ました', 'ません', 'ますか', 'ですか', 'ありがとう', 'すみません', 'お願い', 'こんにちは', 'はい', 'いいえ'
]);
// 頻出ワードを抽出する関数
function extractFrequentWords(messages, limit = 30) {
    const wordCounts = new Map();
    messages.forEach(message => {
        // 記号を削除し、スペースや句読点で分割
        const words = message
            .replace(/[「」『』【】（）()[\]{}・、。！？!?,.\n\r]/g, ' ')
            .split(/\s+/)
            .filter(word => {
            // 2文字以上で、ストップワードでないものを抽出
            return word.length >= 2 && !STOP_WORDS.has(word);
        });
        words.forEach(word => {
            const count = wordCounts.get(word) || 0;
            wordCounts.set(word, count + 1);
        });
    });
    // 頻度順にソートして上位を返す
    return Array.from(wordCounts.entries())
        .map(([word, count]) => ({ word, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);
}
async function getConversationStats(req, res, next) {
    try {
        const { terminalId, startDate, endDate } = req.query;
        const start = startDate ? new Date(String(startDate)) : new Date(new Date().setHours(0, 0, 0, 0));
        const end = endDate ? new Date(String(endDate)) : new Date();
        // 期間内の全会話を取得
        const conversations = await prisma_1.prisma.conversation.findMany({
            where: {
                terminalId: terminalId ? String(terminalId) : undefined,
                createdAt: {
                    gte: start,
                    lte: end,
                },
            },
            include: {
                terminal: true,
            },
        });
        // ユニークな会話人数（messageIdでグループ化）
        const uniqueMessageIds = new Set(conversations.map(c => c.messageId));
        const totalConversations = uniqueMessageIds.size; // ユニークな会話人数
        const totalMessages = conversations.length; // 総メッセージ数
        // 頻出ワードを抽出（ユーザーの発言のみ）
        const userMessages = conversations
            .filter(c => c.speaker === 'USER')
            .map(c => c.message);
        const frequentWords = extractFrequentWords(userMessages, 30);
        // 日数の計算
        const daysDiff = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
        const averagePerDay = totalConversations / daysDiff;
        // 時間帯別の集計（ピーク時間の特定用）
        const hourlyStats = conversations.reduce((acc, conv) => {
            const hour = new Date(conv.createdAt).getHours();
            acc[hour] = (acc[hour] || 0) + 1;
            return acc;
        }, {});
        let peakHour = '00:00';
        let maxCount = 0;
        Object.entries(hourlyStats).forEach(([hour, count]) => {
            if (count > maxCount) {
                maxCount = count;
                peakHour = `${String(hour).padStart(2, '0')}:00`;
            }
        });
        // デモ用の年齢別データ（実際のデータがないため）
        const ageData = [
            { name: '10代', value: Math.floor(totalConversations * 0.15) },
            { name: '20代', value: Math.floor(totalConversations * 0.35) },
            { name: '30代', value: Math.floor(totalConversations * 0.25) },
            { name: '40代', value: Math.floor(totalConversations * 0.15) },
            { name: '50代以上', value: Math.floor(totalConversations * 0.10) },
        ].filter(item => item.value > 0);
        // デモ用の性別データ（実際のデータがないため）
        const genderData = [
            { name: '男性', value: Math.floor(totalConversations * 0.48) },
            { name: '女性', value: Math.floor(totalConversations * 0.45) },
            { name: 'その他', value: Math.floor(totalConversations * 0.07) },
        ].filter(item => item.value > 0);
        // デモ用の国籍別データ（実際のデータがないため）
        const nationalityData = [
            { name: '日本', value: Math.floor(totalConversations * 0.70) },
            { name: '中国', value: Math.floor(totalConversations * 0.10) },
            { name: 'アメリカ', value: Math.floor(totalConversations * 0.08) },
            { name: '韓国', value: Math.floor(totalConversations * 0.05) },
            { name: 'その他', value: Math.floor(totalConversations * 0.07) },
        ].filter(item => item.value > 0);
        res.json({
            overview: {
                totalConversations,
                totalMessages,
                averagePerDay,
                peakHour,
            },
            ageData: totalConversations > 0 ? ageData : [],
            genderData: totalConversations > 0 ? genderData : [],
            nationalityData: totalConversations > 0 ? nationalityData : [],
            frequentWords,
        });
    }
    catch (error) {
        logger_1.logger.error('Error fetching conversation stats:', error);
        next(error);
    }
}
//# sourceMappingURL=conversationController.js.map