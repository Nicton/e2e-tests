import { type ZodTypeAny } from "zod";
import { runSsh } from "./runSsh";

export type SshMysqlDbConfig = {
    host: string;
    username: string;
    privateKeyPath: string;
    containerId: string;
    dbName: string;
    mysqlUser: string;
    mysqlPasswordEnvVar?: string;
    sshPort?: number;
    sshExtraArgs?: string[];
};

export type DecodeOptions = {
    delimiter?: string;
    nullValues?: string[];
    keyTransform?: (k: string) => string;
    decoders?: Record<string, (v: string | null) => unknown>;
};

export class SshMysqlDb {
    private readonly cfg: Required<Omit<SshMysqlDbConfig, "sshExtraArgs">> & { sshExtraArgs: string[] };

    constructor(cfg: SshMysqlDbConfig) {
        this.cfg = {
            ...cfg,
            mysqlPasswordEnvVar: cfg.mysqlPasswordEnvVar ?? "MYSQL_ROOT_PASSWORD",
            sshPort: cfg.sshPort ?? 22,
            sshExtraArgs: cfg.sshExtraArgs ?? [],
        };
    }

    async runProcessTriggerEvents(): Promise<string> {
        const cmd = `docker exec -i ${process.env.ENVIRONMENT}-${process.env.ENVIRONMENT}_application-1 doppler run -- php bin/console app:process-trigger-events`;
        const res = await runSsh({ command: cmd });

        return res.stdout;
    }

    async getCommandForActualDbName(): Promise<string> {
        return `docker exec -i ${process.env.DB_CONTAINER_ID!} mysql -u${process.env.DB_MYSQL_USER!} -p${process.env.DB_MYSQL_PASSWORD!} --batch --raw --skip-column-names -e "SELECT schema_name FROM information_schema.schemata WHERE schema_name REGEXP '^${process.env.ENVIRONMENT}[0-9]+$' ORDER BY CAST(SUBSTRING(schema_name, 6) AS UNSIGNED) DESC LIMIT 1;"`;
    }

    async queryToRaw(sql: string, skipColumnNames?: boolean): Promise<string> {
        if (process.env.DB_NAME == undefined || process.env.DB_NAME == '') {
            const resToFindDb = await runSsh({ command: await this.getCommandForActualDbName() });

            process.env.DB_NAME = resToFindDb.stdout.trim();
            console.log('\t[ActualDbName]: ' + process.env.DB_NAME);
        }

        const command = this.buildDockerMysqlCommand({ sql, skipColumnNames: skipColumnNames ?? false });
        console.log('\t[SQL before run]: ' + sql);

        const res = await runSsh({ command });
        if (res.exitCode !== 0) {
            console.log('\t[Start of SQL result. stdout]: ' + res.stdout +
                '\n\t[SQL result. stderr]: ' + res.stderr +
                '\n\t[SQL result. exitCode]: ' + res.exitCode +
                '\n\t[End of SQL result]');
        }
        else {
            console.log('\t[SQL result]: Success. ' + res.stdout);
        }

        return res.stdout;
    }

    /**
     * Выполняет SELECT и возвращает массив типизированных моделей (через Zod schema).
     */
    async query<T>(sql: string, schema: ZodTypeAny, decode?: DecodeOptions): Promise<T[]> {
        const stdout = await this.queryToRaw(sql, false);

        const objects = this.parseMysqlCli(stdout, decode);
        return objects.map((o, idx) => {
            try {
                return schema.parse(o) as T;
            } catch (e: any) {
                throw new Error(
                    `Zod decode failed at row #${idx}. ` +
                    `Row=${JSON.stringify(o)}. ` +
                    `Error=${e?.message ?? String(e)}`
                );
            }
        });
    }

    private escapeForDoubleQuotes(s: string): string {
        return s
            .replace(/\\/g, "\\\\")
            .replace(/"/g, '\\"')
            .replace(/[$`]/g, "\\$&")
            .replace(/\r?\n/g, " ");
    }

    private parseMysqlCli(stdout: string, decode: DecodeOptions = {}): Array<Record<string, unknown>> {
        const delimiter = decode.delimiter ?? "\t";
        const nullSet = new Set((decode.nullValues ?? ["NULL", ""]).map((x) => x.toUpperCase()));
        const keyTransform = decode.keyTransform ?? ((k: string) => k);
        const decoders = decode.decoders ?? {};

        const lines = stdout
            .replace(/\r\n/g, "\n")
            .split("\n")
            .map((l) => l.trimEnd())
            .filter((l) => l.trim().length > 0);

        if (!lines.length) return [];

        const header = lines[0].split(delimiter);
        if (header.length <= 1) {
            throw new Error(
                `Unexpected mysql stdout format. Expected TSV (mysql --batch). Header: ${JSON.stringify(lines[0])}`
            );
        }

        const keys = header.map(keyTransform);

        const out: Array<Record<string, unknown>> = [];
        for (const line of lines.slice(1)) {
            const cells = line.split(delimiter);
            while (cells.length < keys.length) cells.push("");

            const obj: Record<string, unknown> = {};
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                const raw = (cells[i] ?? "").trim();
                const v: string | null = nullSet.has(raw.toUpperCase()) ? null : raw;

                const decoder = decoders[key];
                obj[key] = decoder ? decoder(v) : v;
            }
            out.push(obj);
        }

        return out;
    }

    // -------------------- helpers to reuse in specs --------------------

    static snakeToCamel(s: string): string {
        return s.replace(/_([a-z])/g, (_, c) => String(c).toUpperCase());
    }

    static dec = {
        int: (v: string | null) => (v === null ? null : Number(v)),
        json: (v: string | null) => {
            if (v === null) return null;
            try {
                return JSON.parse(v);
            } catch {
                return { raw: v };
            }
        },
        mysqlDateLocal: (v: string | null) => {
            if (v === null) return null;
            const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(v);
            if (!m) return null;
            const [_, y, mo, d, h, mi, se] = m;
            return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(se));
        },
    };

    private buildDockerMysqlCommand(params: { sql: string; skipColumnNames?: boolean; }): string {
        const { sql, skipColumnNames } = params;

        const safeSql = this.escapeForDoubleQuotes(sql);

        let skipCommand = '--skip-column-names';
        if (skipColumnNames == null || skipColumnNames === false) {
            skipCommand = '';
        }

        return `docker exec -i ${process.env.DB_CONTAINER_ID!} mysql -u${process.env.DB_MYSQL_USER!} -p${process.env.DB_MYSQL_PASSWORD!} -D ${process.env.DB_NAME!} --batch --raw ${skipCommand} -e "${safeSql}"`;
    }
}

export const SshConnection = new SshMysqlDb({
    host: process.env.SSH_HOST!,
    username: process.env.SSH_USERNAME!,
    privateKeyPath: process.env.SSH_PRIVATE_KEY_PATH!,
    containerId: process.env.DB_CONTAINER_ID!,
    dbName: process.env.DB_NAME!,
    mysqlUser: process.env.DB_MYSQL_USER!,
    mysqlPasswordEnvVar: process.env.DB_MYSQL_PASSWORD!,
});
