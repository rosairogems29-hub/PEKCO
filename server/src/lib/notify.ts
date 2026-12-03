import { prisma } from "./prisma";

export const notify = (userId: string, title: string, body: string) =>
  prisma.notification.create({ data: { userId, title, body } });

export const notifyMany = (userIds: string[], title: string, body: string) =>
  prisma.notification.createMany({ data: [...new Set(userIds)].map((userId) => ({ userId, title, body })) });
