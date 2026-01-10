import { z } from "zod";

export const UserTriggerEventSchema = z.object({
    id: z.number(),
    userId: z.string(),
    triggerType: z.string(),
    status: z.string().nullable(),

    postId: z.string().nullable(),
    commentId: z.number().nullable(),
    channelId: z.number().nullable(),
    earningTxId: z.number().nullable(),

    payload: z.any().nullable(),
    wave: z.number().nullable(),

    nextWaveAt: z.date().nullable(),
    updatedAt: z.date(),
    createdAt: z.date(),
});

export type UserTriggerEvent = z.infer<typeof UserTriggerEventSchema>;
