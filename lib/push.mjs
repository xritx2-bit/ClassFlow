export function supported(endpoint) {
  try {
    const u = new URL(endpoint);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      u.href === endpoint &&
      u.pathname.length > 1 &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)?push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/.test(
        u.hostname,
      )
    );
  } catch {
    return false;
  }
}
export async function dispatch(item, send) {
  if (!supported(item.address)) return "invalid";
  try {
    await send(
      { endpoint: item.address, keys: item.config },
      JSON.stringify({ tag: String(item.notification) }),
    );
    return "sent";
  } catch (err) {
    return [404, 410].includes(err?.statusCode) ? "gone" : "retry";
  }
}
