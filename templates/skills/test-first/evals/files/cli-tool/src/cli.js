#!/usr/bin/env node
const [arg] = process.argv.slice(2);
const seconds = Number(arg);
if (!Number.isFinite(seconds)) {
  console.error("usage: timer <seconds>");
  process.exit(1);
}
setTimeout(() => console.log("done"), seconds * 1000);
