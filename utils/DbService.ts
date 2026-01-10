import { userTriggerEventDecode } from "../db/decode/userTriggerEvent.decode";
import { UserTriggerEvent, UserTriggerEventSchema } from "../db/schemas/UserTriggerEvent.schema";
import { SshConnection } from "./SshMysqlDb";


export class DbService {
    constructor() { }

    async getTriggersAfterDateTime(dateTime: Date): Promise<UserTriggerEvent[] | null> {
        const sql =
            "SELECT ute.* FROM user__trigger_events AS ute " +
            `WHERE next_wave_at > '${await this.toMysqlDateTime(dateTime)}' ` +
            "ORDER BY ute.created_at DESC;";

        return await SshConnection.query<UserTriggerEvent>(sql, UserTriggerEventSchema, userTriggerEventDecode);
    }

    async getIdOfLastTrigger(): Promise<number> {
        const sql = "select max(ute.id) FROM user__trigger_events AS ute;";

        return Number(await SshConnection.queryToRaw(sql, true));
    }

    async getLastTrigger(): Promise<UserTriggerEvent[]> {
        const sql = "select ute.* FROM user__trigger_events AS ute " +
            "ORDER BY ute.created_at DESC LIMIT 1;";

        return await SshConnection.query<UserTriggerEvent>(sql, UserTriggerEventSchema, userTriggerEventDecode);
    }

    async getLastTriggerOfUser(userId: string, smallerId: number, type: 'new_post' | 'comment' | 'reply' | 'earnings'): Promise<UserTriggerEvent[]> {
        const sql = "select ute.* FROM user__trigger_events AS ute " +
            `WHERE ute.user_id = '${userId}' AND ute.trigger_type='${type}' AND ute.id>'${smallerId}' ` +
            "ORDER BY ute.created_at DESC LIMIT 1;";

        return await SshConnection.query<UserTriggerEvent>(sql, UserTriggerEventSchema, userTriggerEventDecode);
    }

    async getTriggerById(id: Number): Promise<UserTriggerEvent[]> {
        const sql = "select ute.* FROM user__trigger_events AS ute " +
            `WHERE ute.id = '${id}' ` +
            "ORDER BY ute.created_at DESC LIMIT 1;";

        return await SshConnection.query<UserTriggerEvent>(sql, UserTriggerEventSchema, userTriggerEventDecode);
    }

    async updateNextWaveAtOfTrigger(id: number, nextWaveAt: Date) {
        nextWaveAt = new Date(2025,1,1,1,1,1,1);
        const sql =
            "UPDATE user__trigger_events AS ute " +
            `SET ute.next_wave_at = '${await this.toMysqlDateTime(nextWaveAt)}' ` +
            `WHERE ute.id = '${id}';`;

        console.log("updateNextWaveAtOfTrigger: " + sql);

        await SshConnection.queryToRaw(sql);

        const sql2 =
            "UPDATE user__trigger_events AS ute " +
            `SET ute.created_at = '${await this.toMysqlDateTime(nextWaveAt)}' ` +
            `WHERE ute.id = '${id}';`;

        console.log("updateNextWaveAtOfTrigger: " + sql2);

        await SshConnection.queryToRaw(sql);
    }

    async toMysqlDateTime(d: Date): Promise<string> {
        const pad = (n: number) => String(n).padStart(2, "0");

        return (
            `${d.getFullYear()}-` +
            `${pad(d.getMonth() + 1)}-` +
            `${pad(d.getDate())} ` +
            `${pad(d.getHours())}:` +
            `${pad(d.getMinutes())}:` +
            `${pad(d.getSeconds())}`
        );
    }

    async updateStatusOfComment(userId: string): Promise<UserTriggerEvent[]> {
        const sql =
            "UPDATE comments AS c " +
            `SET c.status = '2' ` +
            `WHERE c.user_id = '${userId}';`;

        return await SshConnection.query<UserTriggerEvent>(sql, UserTriggerEventSchema, userTriggerEventDecode);
    }

    async updateUserPassword(email: string | undefined) {
        const sqlForChangePassword =
            "UPDATE users AS u " +
            `SET u.password = '${process.env.TEST_PASSWORD_HASH} ` +
            `WHERE u.email = '${email}';`;
        await SshConnection.queryToRaw(sqlForChangePassword);

        const sqlForChangeNormalizedEmail =
            "UPDATE users AS u " +
            `SET u.normalized_email = '${email?.replace('.', '')} ` +
            `WHERE u.email = '${email}';`;
        await SshConnection.queryToRaw(sqlForChangeNormalizedEmail);
    }
}