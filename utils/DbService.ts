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

    async getLastTriggerByUserAndType(userId: string, smallerId: number, type: 'new_post' | 'comment' | 'reply' | 'earnings'): Promise<UserTriggerEvent[]> {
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
        nextWaveAt = new Date(2025, 1, 1, 1, 1, 1, 1);
        const sql =
            "UPDATE user__trigger_events AS ute " +
            `SET ute.next_wave_at = '${await this.toMysqlDateTime(nextWaveAt)}', ` +
            `ute.created_at = '${await this.toMysqlDateTime(nextWaveAt)}' ` +
            `WHERE ute.id = '${id}';`;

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

    async updateUserPassword(type: string): Promise<void> {
        const sqlForChangeNormalizedEmail =
            "UPDATE users AS u " +
            `SET u.username = '${type}', ` +
            `u.normalized_email = '${type}@sociala.com', ` +
            `u.email = '${type}@sociala.com', ` +
            `u.password = '${process.env.TEST_PASSWORD_HASH}' ` +
            `WHERE (u.email = '${type}@sociala.com' OR (u.email LIKE '%dev+z%' AND u.email LIKE '%@sociala.com%')) ` +
            `ORDER BY (u.email = '${type}@sociala.com') DESC ` +
            `LIMIT 1;`;

        await SshConnection.queryToRaw(sqlForChangeNormalizedEmail);
    }

    async userExist(email: string): Promise<string> {
        const sqlForChangePassword =
            "SELECT * FROM users AS u " +
            `WHERE u.email = '${email}';`;
        return await SshConnection.queryToRaw(sqlForChangePassword, true);
    }

    async updateTriggerEventStates(userId: string, type: 'new_post' | 'comment' | 'reply' | 'earnings'): Promise<string> {
        const sql = `UPDATE user__trigger_event_states AS utes SET utes.next_wave=1 WHERE utes.user_id='${userId}' AND utes.trigger_type='${type}';`;
        return await SshConnection.queryToRaw(sql, true);
    }
}