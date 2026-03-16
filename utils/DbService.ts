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

    async pickAnyDevSourceEmail(excludeEmail?: string): Promise<string> {
    const exclude = excludeEmail ? `AND u.email <> '${excludeEmail}'` : "";
    const sql = `
    SELECT u.email
    FROM users u
    WHERE u.email LIKE 'dev+z%@sociala.com'
    ${exclude}
    LIMIT 1;
  `;
    const raw = await SshConnection.queryToRaw(sql, true);
    const email = String(raw).trim();
    if (!email) throw new Error("[pickAnyDevSourceEmail] No dev+z source email found");
    return email;
    }

    async userExists(email: string): Promise<boolean> {
  const count = Number(
    String(
      await SshConnection.queryToRaw(
        `SELECT COUNT(1) FROM users u WHERE u.email='${email}' LIMIT 1;`,
        true
      )
    ).trim()
  );
  return Number.isFinite(count) && count > 0;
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

    async updateUserPassword(
  targetUsername: string,
  sourceEmail: string,
  targetEmail: string
): Promise<void> {
  const passwordHash = process.env.TEST_PASSWORD_HASH;
  if (!passwordHash) throw new Error("TEST_PASSWORD_HASH is not set");

  const sourceCount = Number(String(
    await SshConnection.queryToRaw(
      `SELECT COUNT(1) FROM users u WHERE u.email='${sourceEmail}' LIMIT 1;`,
      true
    )
  ).trim());

  if (sourceCount < 1) {
    throw new Error(`[updateUserPassword] Source user not found: ${sourceEmail}`);
  }

  const targetCountBefore = Number(String(
    await SshConnection.queryToRaw(
      `SELECT COUNT(1) FROM users u WHERE u.email='${targetEmail}' LIMIT 1;`,
      true
    )
  ).trim());

  if (targetCountBefore > 0) {
    throw new Error(`[updateUserPassword] Target email already exists: ${targetEmail}`);
  }

  await SshConnection.queryToRaw(`
    UPDATE users u
    SET
      u.username='${targetUsername}',
      u.normalized_email='${targetEmail}',
      u.email='${targetEmail}',
      u.password='${passwordHash}'
    WHERE u.email='${sourceEmail}'
    LIMIT 1;
  `);

  const sourceAfter = Number(String(
    await SshConnection.queryToRaw(
      `SELECT COUNT(1) FROM users u WHERE u.email='${sourceEmail}' LIMIT 1;`,
      true
    )
  ).trim());

  const targetAfter = Number(String(
    await SshConnection.queryToRaw(
      `SELECT COUNT(1) FROM users u WHERE u.email='${targetEmail}' LIMIT 1;`,
      true
    )
  ).trim());

  const usernameAfter = Number(String(
    await SshConnection.queryToRaw(
      `SELECT COUNT(1) FROM users u WHERE u.username='${targetUsername}' LIMIT 1;`,
      true
    )
  ).trim());

  if (sourceAfter !== 0 || targetAfter !== 1 || usernameAfter !== 1) {
    throw new Error(
      `[updateUserPassword] Post-check failed: sourceAfter=${sourceAfter}, targetAfter=${targetAfter}, usernameAfter=${usernameAfter}, source=${sourceEmail}, target=${targetEmail}, username=${targetUsername}`
    );
  }
}
}