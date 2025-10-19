"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTemplates = getTemplates;
exports.createTemplate = createTemplate;
exports.updateTemplate = updateTemplate;
exports.deleteTemplate = deleteTemplate;
const prisma_1 = require("../utils/prisma");
const AppError_1 = require("../utils/AppError");
const logger_1 = require("../utils/logger");
async function getTemplates(_req, res, next) {
    try {
        const templates = await prisma_1.prisma.template.findMany({
            orderBy: {
                updatedAt: 'desc',
            },
        });
        res.json(templates);
    }
    catch (error) {
        logger_1.logger.error('Failed to fetch templates:', error);
        next(error);
    }
}
async function createTemplate(req, res, next) {
    try {
        const { name, content } = req.body;
        if (!name || !content) {
            throw new AppError_1.AppError('名前と内容は必須です', 400);
        }
        const template = await prisma_1.prisma.template.create({
            data: {
                name,
                content,
            },
        });
        logger_1.logger.info('Template created:', { id: template.id, name: template.name });
        res.status(201).json(template);
    }
    catch (error) {
        logger_1.logger.error('Failed to create template:', error);
        next(error);
    }
}
async function updateTemplate(req, res, next) {
    try {
        const { id } = req.params;
        const { name, content } = req.body;
        if (!name || !content) {
            throw new AppError_1.AppError('名前と内容は必須です', 400);
        }
        const template = await prisma_1.prisma.template.update({
            where: { id },
            data: {
                name,
                content,
                updatedAt: new Date(),
            },
        });
        logger_1.logger.info('Template updated:', { id: template.id, name: template.name });
        res.json(template);
    }
    catch (error) {
        logger_1.logger.error('Failed to update template:', error);
        next(error);
    }
}
async function deleteTemplate(req, res, next) {
    try {
        const { id } = req.params;
        await prisma_1.prisma.template.delete({
            where: { id },
        });
        logger_1.logger.info('Template deleted:', { id });
        res.json({ success: true });
    }
    catch (error) {
        logger_1.logger.error('Failed to delete template:', error);
        next(error);
    }
}
//# sourceMappingURL=templateController.js.map