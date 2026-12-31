"use strict";

const { scryptSync } = require("node:crypto");

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  input += chunk;
  if (input.length > 4096) {
    process.stderr.write("Input too large.");
    process.exit(1);
  }
});

process.stdin.on("end", () => {
  try {
    const request = JSON.parse(input);
    if (
      typeof request.password !== "string" ||
      typeof request.salt !== "string" ||
      !/^[a-f0-9]{32}$/i.test(request.salt)
    ) {
      throw new Error("Invalid input.");
    }

    const derived = scryptSync(
      request.password.normalize("NFKC"),
      request.salt,
      64,
      { N: 16384, r: 16, p: 1, maxmem: 64 * 1024 * 1024 },
    );
    process.stdout.write(derived.toString("hex"));
  } catch {
    process.stderr.write("Scrypt derivation failed.");
    process.exitCode = 1;
  }
});
