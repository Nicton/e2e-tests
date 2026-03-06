// utils/runSsh.ts
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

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

  /**
   * Переопределения (если хочешь дергать ssh не через env)
   */
  sshUser?: string;
  sshHost?: string;

  /**
   * Поддержка CI: ключ может быть:
   * - SSH_PRIVATE_KEY (предпочтительно)
   * - SSH_KEY (алиас, как в твоем GitHub Actions)
   * - SSH_PRIVATE_KEY_PATH (путь к файлу)
   *
   * Можно также передать ключ напрямую параметром.
   */
  sshPrivateKey?: string;
  sshPrivateKeyPath?: string;

  /**
   * Опции ssh: по умолчанию отключаем интерактивные проверки host key (чтобы CI не вис)
   * Можно отключить при необходимости.
   */
  strictHostKeyChecking?: boolean;

  /**
   * Таймаут процесса ssh (мс). Если указан — убьём процесс по истечению.
   */
  timeoutMs?: number;
};

function isLikelyPrivateKeyText(value: string): boolean {
  const v = value.trim();
  return (
    v.includes("BEGIN OPENSSH PRIVATE KEY") ||
    v.includes("BEGIN RSA PRIVATE KEY") ||
    v.includes("BEGIN EC PRIVATE KEY") ||
    v.includes("BEGIN PRIVATE KEY")
  );
}

function ensureDir(p: string) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function writeKeyToFile(keyText: string): string {
  const secretsDir = path.join(process.cwd(), ".secrets");
  ensureDir(secretsDir);

  const keyPath = path.join(secretsDir, "id_rsa");

  // нормализуем CRLF (часто из секретов)
  const normalized = keyText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim() + "\n";
  fs.writeFileSync(keyPath, normalized, { mode: 0o600 });

  try {
    fs.chmodSync(keyPath, 0o600);
  } catch {
    // может быть не поддержано на некоторых FS — не критично
  }

  return keyPath;
}

function resolveKeyPath(paramsKey?: string, paramsPath?: string): string {
  // 1) явный путь параметром
  if (paramsPath && paramsPath.trim()) {
    const p = paramsPath.trim();
    if (!fs.existsSync(p)) throw new Error(`SSH_PRIVATE_KEY_PATH points to missing file: ${p}`);
    return p;
  }

  // 2) явный ключ параметром
  if (paramsKey && paramsKey.trim()) return writeKeyToFile(paramsKey);

  // 3) ключ из env: SSH_PRIVATE_KEY или SSH_KEY (алиас)
  const envKey = process.env.SSH_PRIVATE_KEY ?? process.env.SSH_KEY;
  if (envKey && envKey.trim()) return writeKeyToFile(envKey);

  // 4) путь из env
  const envPath = process.env.SSH_PRIVATE_KEY_PATH;
  if (envPath && envPath.trim()) {
    const p = envPath.trim();
    if (fs.existsSync(p)) return p;

    // частая ошибка: в SSH_PRIVATE_KEY_PATH кладут сам ключ, а не путь
    if (isLikelyPrivateKeyText(envPath)) return writeKeyToFile(envPath);

    throw new Error(`SSH_PRIVATE_KEY_PATH points to missing file: ${p}`);
  }

  throw new Error(
    "SSH key is not configured. Set SSH_PRIVATE_KEY (preferred) or SSH_KEY (alias) or SSH_PRIVATE_KEY_PATH (path to key file)."
  );
}

export async function runSsh({
  command,
  streamToConsole = true,
  onStdoutChunk,
  onStderrChunk,
  debug = false,
  rejectOnNonZeroExitCode = false,
  sshUser,
  sshHost,
  sshPrivateKey,
  sshPrivateKeyPath,
  strictHostKeyChecking = false,
  timeoutMs,
}: RunSshParams): Promise<RunSshResult> {
  const resolvedUser = (sshUser ?? process.env.SSH_USERNAME ?? "").trim();
  const resolvedHost = (sshHost ?? process.env.SSH_HOST ?? "").trim();

  if (!resolvedUser) throw new Error("SSH_USERNAME is not set");
  if (!resolvedHost) throw new Error("SSH_HOST is not set");

  const keyPath = resolveKeyPath(sshPrivateKey, sshPrivateKeyPath);

  return await new Promise<RunSshResult>((resolve, reject) => {
    const target = `${resolvedUser}@${resolvedHost}`;

    const args: string[] = ["-i", keyPath];

    if (!strictHostKeyChecking) {
      args.push("-o", "StrictHostKeyChecking=accept-new", "-o", "UserKnownHostsFile=/dev/null", "-o", "LogLevel=ERROR");
    }

    args.push(target, command);

    if (debug) {
      console.log("\t[runSsh] target:", target);
      console.log("\t[runSsh] args:", args.map((a) => (a === keyPath ? "<SSH_KEY_PATH>" : a)).join(" "));
    }
    console.log("\t[runSsh] command:", command);
    
    const p = spawn("ssh", args, { shell: false });

    let stdout = "";
    let stderr = "";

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

    let killedByTimeout = false;
    let t: NodeJS.Timeout | undefined;

    if (timeoutMs && timeoutMs > 0) {
      t = setTimeout(() => {
        killedByTimeout = true;
        try {
          p.kill("SIGTERM");
        } catch { }
      }, timeoutMs);
    }

    p.on("error", (err) => {
      if (t) clearTimeout(t);
      reject(err);
    });

    p.on("close", (exitCode, signal) => {
      if (t) clearTimeout(t);

      const result: RunSshResult = {
        stdout,
        stderr,
        exitCode,
        signal: signal ?? undefined,
      };

      if (killedByTimeout) {
        const e = new Error(`[runSsh] Timeout after ${timeoutMs}ms`) as Error & { result?: RunSshResult };
        e.result = result;
        return reject(e);
      }

      if (rejectOnNonZeroExitCode && exitCode !== 0) {
        const e = new Error(
          `[runSsh] Non-zero exit code: ${exitCode}${signal ? ` (signal: ${signal})` : ""}`
        ) as Error & { result?: RunSshResult };
        e.result = result;
        return reject(e);
      }

      resolve(result);
    });
  });
}
