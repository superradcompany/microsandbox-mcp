import { resolveTransportOptions, startTransport } from "./transport.js";

const options = resolveTransportOptions(process.argv.slice(2), process.env);
const shutdown = await startTransport(options);

let closing = false;
const onSignal = () => {
  if (closing) return;
  closing = true;
  shutdown().finally(() => process.exit(0));
};
process.once("SIGINT", onSignal);
process.once("SIGTERM", onSignal);
