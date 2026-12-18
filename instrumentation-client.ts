// Next runs this entry before hydrateRoot. Keep the extension's bookkeeping
// intact across hydration without changing React's attribute comparisons.
const processed = /^__processed_[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}__$/;
const saved = new Map<Element, Map<string, string>>();

// Some extensions rescan divs after each DOM change. Limit retries within
// one event-loop turn so opposing mutation observers cannot starve React.
const retries = new WeakMap<Element, number>();
function park(element: Element) {
  const previous = saved.get(element);
  const marked =
    element.hasAttribute("bis_register") ||
    element.hasAttribute("bis_skin_checked") ||
    previous;
  if (!marked) return;

  for (const name of element.getAttributeNames()) {
    const value = element.getAttribute(name);
    if (
      value === null ||
      !(
        name === "bis_register" ||
        (name === "bis_skin_checked" && value === "1") ||
        (processed.test(name) && value === "true")
      )
    )
      continue;

    if (previous?.has(name)) {
      if (name !== "bis_skin_checked") continue;
      const count = retries.get(element) ?? 0;
      if (count >= 4) continue;
      if (count === 0) window.setTimeout(() => retries.delete(element), 0);
      retries.set(element, count + 1);
    }
    const attributes = saved.get(element) ?? new Map<string, string>();
    attributes.set(name, value);
    saved.set(element, attributes);
    element.removeAttribute(name);
  }
}

function scan(root: Document | Element) {
  root.querySelectorAll("[bis_skin_checked],[bis_register]").forEach(park);
}

// Cover both existing HTML and nodes streamed while hydration starts.
const observer = new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === "attributes") {
      const name = record.attributeName;
      if (
        record.target instanceof Element &&
        name &&
        (name === "bis_register" ||
          name === "bis_skin_checked" ||
          processed.test(name))
      )
        park(record.target);
    } else {
      for (const node of record.addedNodes) {
        if (node instanceof Element) {
          park(node);
          scan(node);
        }
      }
    }
  }
});
scan(document);
observer.observe(document, {
  childList: true,
  attributes: true,
  subtree: true,
});

function restore() {
  clearTimeout(timeout);
  window.removeEventListener("classflow:hydrated", restore);
  observer.disconnect();
  for (const [element, attributes] of saved) {
    if (!element.isConnected) continue;
    for (const [name, value] of attributes) {
      if (!element.hasAttribute(name)) element.setAttribute(name, value);
    }
  }
  saved.clear();
}

// Always release observers, even if boot is interrupted.
const timeout = window.setTimeout(restore, 15000);
window.addEventListener("classflow:hydrated", restore, { once: true });
