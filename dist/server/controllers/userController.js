"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUsers = getUsers;
exports.createUser = createUser;
exports.updateUser = updateUser;
exports.deleteUser = deleteUser;
exports.getSystemUser = getSystemUser;
exports.updateSystemUser = updateSystemUser;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma_1 = require("../utils/prisma");
const AppError_1 = require("../utils/AppError");
async function getUsers(_req, res, next) {
    try {
        const users = await prisma_1.prisma.user.findMany({
            orderBy: {
                createdAt: 'desc',
            },
        });
        res.json(users);
    }
    catch (error) {
        next(error);
    }
}
async function createUser(req, res, next) {
    try {
        const { username, password, firstName, lastName, email, chatworkId, } = req.body;
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        const user = await prisma_1.prisma.user.create({
            data: {
                username,
                password: hashedPassword,
                firstName,
                lastName,
                email,
                chatworkId,
            },
        });
        const { password: _, ...userWithoutPassword } = user;
        res.json(userWithoutPassword);
    }
    catch (error) {
        next(error);
    }
}
async function updateUser(req, res, next) {
    try {
        const { id } = req.params;
        const { password, ...data } = req.body;
        const updateData = password
            ? { ...data, password: await bcryptjs_1.default.hash(password, 10) }
            : data;
        const user = await prisma_1.prisma.user.update({
            where: { id },
            data: updateData,
        });
        const { password: _, ...userWithoutPassword } = user;
        res.json(userWithoutPassword);
    }
    catch (error) {
        next(error);
    }
}
async function deleteUser(req, res, next) {
    try {
        const { id } = req.params;
        await prisma_1.prisma.user.delete({ where: { id } });
        res.json({ success: true });
    }
    catch (error) {
        next(error);
    }
}
async function getSystemUser(_req, res, next) {
    try {
        const user = await prisma_1.prisma.systemUser.findFirst();
        if (!user) {
            throw new AppError_1.AppError('System user not found', 404);
        }
        const { password: _, ...userWithoutPassword } = user;
        res.json(userWithoutPassword);
    }
    catch (error) {
        next(error);
    }
}
async function updateSystemUser(req, res, next) {
    try {
        const { id } = req.user;
        const { password, ...data } = req.body;
        const updateData = password
            ? { ...data, password: await bcryptjs_1.default.hash(password, 10) }
            : data;
        const user = await prisma_1.prisma.systemUser.update({
            where: { id },
            data: updateData,
        });
        const { password: _, ...userWithoutPassword } = user;
        res.json(userWithoutPassword);
    }
    catch (error) {
        next(error);
    }
}
//# sourceMappingURL=userController.js.map