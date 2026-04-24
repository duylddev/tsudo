export type DangerLevel = "safe" | "suspicious" | "dangerous";

export interface DangerFinding {
  level: DangerLevel;
  reason: string;
}

interface Rule {
  level: Exclude<DangerLevel, "safe">;
  reason: string;
  matches: (argv: string[], command: string) => boolean;
}

const sensitivePaths = ["/", "/etc", "/bin", "/sbin", "/usr", "/var", "/home", "/root", "/boot", "/dev", "/proc", "/sys"];

const rules: Rule[] = [
  {
    level: "dangerous",
    reason: "recursive deletion against a broad or sensitive path",
    matches: (argv) => argv[0] === "rm" && argv.some((arg) => /^-.*r/.test(arg)) && argv.some(isSensitivePath),
  },
  {
    level: "dangerous",
    reason: "disk overwrite or raw block device write",
    matches: (argv, command) => argv[0] === "dd" || /\bof=\/dev\//.test(command) || />\s*\/dev\//.test(command),
  },
  {
    level: "dangerous",
    reason: "permission or ownership change on a broad or sensitive path",
    matches: (argv) => ["chmod", "chown", "chgrp"].includes(argv[0] ?? "") && argv.some((arg) => arg === "-R" || /^-.*R/.test(arg)) && argv.some(isSensitivePath),
  },
  {
    level: "suspicious",
    reason: "download piped directly into a shell",
    matches: (_argv, command) => /\b(curl|wget)\b.+\|\s*(sh|bash|zsh|sudo)\b/.test(command),
  },
  {
    level: "suspicious",
    reason: "system service management command",
    matches: (argv) => ["systemctl", "service", "launchctl"].includes(argv[0] ?? ""),
  },
  {
    level: "suspicious",
    reason: "user or group management command",
    matches: (argv) => ["useradd", "userdel", "usermod", "groupadd", "groupdel", "passwd"].includes(argv[0] ?? ""),
  },
  {
    level: "suspicious",
    reason: "firewall or packet filter command",
    matches: (argv) => ["iptables", "nft", "ufw", "firewall-cmd", "pfctl"].includes(argv[0] ?? ""),
  },
  {
    level: "suspicious",
    reason: "package removal command",
    matches: (argv) => ["apt", "apt-get", "dnf", "yum", "pacman", "brew"].includes(argv[0] ?? "") && argv.some((arg) => ["remove", "purge", "autoremove", "erase", "uninstall"].includes(arg)),
  },
  {
    level: "suspicious",
    reason: "write to a sensitive system location",
    matches: (_argv, command) => />+\s*\/(etc|bin|sbin|usr|var|root|boot)\b/.test(command),
  },
];

export function classifyCommand(argv: string[]): DangerFinding {
  const command = argv.join(" ");
  for (const rule of rules) {
    if (rule.matches(argv, command)) {
      return { level: rule.level, reason: rule.reason };
    }
  }

  return { level: "safe", reason: "no known dangerous pattern matched" };
}

function isSensitivePath(arg: string): boolean {
  const normalized = arg.replace(/\/+$/, "") || "/";
  return sensitivePaths.includes(normalized);
}
