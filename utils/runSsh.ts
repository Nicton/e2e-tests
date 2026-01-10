import { spawn } from "child_process";

type RunSshResult = {
    stdout: string;
    stderr: string;
    exitCode: number | null;
    signal?: NodeJS.Signals;
};

type RunSshParams = {
    command: string;

    /** Стримить вывод сразу в текущий процесс */
    streamToConsole?: boolean;

    /** Коллбэки на чанки вывода (если нужно дополнительно обрабатывать) */
    onStdoutChunk?: (chunk: string) => void;
    onStderrChunk?: (chunk: string) => void;

    /** Печатать ли саму ssh-команду/аргументы в лог */
    debug?: boolean;

    /** Если true — reject при exitCode != 0 */
    rejectOnNonZeroExitCode?: boolean;
};

export async function runSsh({
    command,
    streamToConsole = true,
    onStdoutChunk,
    onStderrChunk,
    rejectOnNonZeroExitCode = false,
}: RunSshParams): Promise<RunSshResult> {
    const sshKeyPath = process.env.SSH_PRIVATE_KEY_PATH;
    const sshUser = process.env.SSH_USERNAME;
    const sshHost = process.env.SSH_HOST;

    if (!sshKeyPath) throw new Error("SSH_PRIVATE_KEY_PATH is not set");
    if (!sshUser) throw new Error("SSH_USERNAME is not set");
    if (!sshHost) throw new Error("SSH_HOST is not set");

    return await new Promise<RunSshResult>((resolve, reject) => {
        const args = ["-i", sshKeyPath, `${sshUser}@${sshHost}`, command];

        console.log("[runSsh] command:", command);

        const p = spawn("ssh", args, { shell: false });

        let stdout = "";
        let stderr = "";

        // Чтобы получать строки корректно
        p.stdout.setEncoding("utf8");
        p.stderr.setEncoding("utf8");

        p.stdout.on("data", (chunk: string) => {
            stdout += chunk;

            if (streamToConsole) process.stdout.write(chunk);
            onStdoutChunk?.(chunk);
        });

        p.stderr.on("data", (chunk: string) => {
            stderr += chunk;

            if (streamToConsole) process.stderr.write(chunk);
            onStderrChunk?.(chunk);
        });

        p.on("error", (err) => console.log(err)
            //  reject(err)
        );

        p.on("close", (exitCode, signal) => {
            const result: RunSshResult = {
                stdout,
                stderr,
                exitCode,
                signal: signal ?? undefined,
            };

            if (rejectOnNonZeroExitCode && exitCode && exitCode !== 0) {
                const e = new Error(
                    `[runSsh] Non-zero exit code: ${exitCode}${signal ? ` (signal: ${signal})` : ""}`
                ) as Error & { result?: RunSshResult };
                e.result = result;
                console.log(result)
                return reject(e);
            }

            resolve(result);
        });
    });
}
