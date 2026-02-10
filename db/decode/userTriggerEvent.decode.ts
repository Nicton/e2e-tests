import { SshMysqlDb } from "../../utils/SshMysqlDb";

export const userTriggerEventDecode = {
    keyTransform: SshMysqlDb.snakeToCamel,
    decoders: {
        id: SshMysqlDb.dec.int,
        commentId: SshMysqlDb.dec.int,
        channelId: SshMysqlDb.dec.int,
        earningTxId: SshMysqlDb.dec.json,
        wave: SshMysqlDb.dec.int,
        payload: SshMysqlDb.dec.json,
        nextWaveAt: SshMysqlDb.dec.mysqlDateLocal,
        updatedAt: SshMysqlDb.dec.mysqlDateLocal,
        createdAt: SshMysqlDb.dec.mysqlDateLocal,
    },
} as const;
