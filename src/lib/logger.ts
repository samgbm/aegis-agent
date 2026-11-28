export type LogLevel = "info" | "warn" | "error";

export type LogContext = Record<string, unknown>;

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: LogContext;
}

/** Makes values JSON-safe: Errors keep their details, bigints become strings. */
function replacer(_key: string, value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  return value;
}

export function formatLogEntry(
  level: LogLevel,
  message: string,
  context?: LogContext,
  now: Date = new Date(),
): string {
  const entry: LogEntry = {
    timestamp: now.toISOString(),
    level,
    message,
    ...(context && Object.keys(context).length > 0 ? { context } : {}),
  };

  try {
    return JSON.stringify(entry, replacer);
  } catch {
    // Circular or otherwise unserializable context: keep the log line, drop the context.
    return JSON.stringify({
      timestamp: entry.timestamp,
      level,
      message,
      context: { unserializable: true },
    });
  }
}

function write(level: LogLevel, message: string, context?: LogContext): void {
  console[level](formatLogEntry(level, message, context));
}

export const logger = {
  info: (message: string, context?: LogContext) => write("info", message, context),
  warn: (message: string, context?: LogContext) => write("warn", message, context),
  error: (message: string, context?: LogContext) => write("error", message, context),
};
